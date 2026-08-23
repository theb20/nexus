import OpenAI from 'openai'
import { z } from 'zod'
import type { LlmProvider, FieldSuggestionRequest, ToolExecutor } from '../provider'
import type { ChatMessage, AgentEvent } from '@shared/types/llm'
import type { FieldSuggestion } from '@shared/types/pageModel'
import type { ExtractedCvProfile } from '@shared/types/profile'
import { buildProfileSummary } from '../promptUtils'
import { TOOL_CATALOG } from '../tools'
import { CV_PROFILE_JSON_SCHEMA, CV_EXTRACTION_PROMPT, cvProfileSchema, withIds } from '../cvExtraction'

// Model naming for OpenAI isn't pinned by the same convention as Anthropic's
// - adjust here if the account uses a different available model.
const MODEL = 'gpt-5'
const MAX_AGENT_ITERATIONS = 8

const suggestionsSchema = z.object({
  suggestions: z.array(z.object({ fieldId: z.string(), value: z.string() }))
})

const SUGGEST_FIELDS_TOOL = {
  type: 'function',
  function: {
    name: 'submit_field_suggestions',
    description: 'Renvoie les valeurs suggérées pour chaque champ de formulaire de candidature.',
    parameters: {
      type: 'object',
      properties: {
        suggestions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              fieldId: { type: 'string', description: "L'id du champ (attribut data-nexus-id)." },
              value: {
                type: 'string',
                description:
                  "La valeur suggérée pour ce champ. Chaîne vide si aucune information pertinente n'est disponible."
              }
            },
            required: ['fieldId', 'value']
          }
        }
      },
      required: ['suggestions']
    }
  }
} as const

export class OpenAiProvider implements LlmProvider {
  readonly id = 'openai' as const
  private readonly client: OpenAI

  constructor(apiKey: string) {
    this.client = new OpenAI({ apiKey })
  }

  async *runAgentTurn(
    messages: ChatMessage[],
    systemPrompt: string,
    executeTool: ToolExecutor
  ): AsyncIterable<AgentEvent> {
    const tools: OpenAI.Chat.ChatCompletionTool[] = TOOL_CATALOG.map((t) => ({
      type: 'function',
      function: { name: t.name, description: t.description, parameters: t.parameters }
    }))

    let conversation: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({ role: m.role, content: m.content }) as OpenAI.Chat.ChatCompletionMessageParam)
    ]

    for (let i = 0; i < MAX_AGENT_ITERATIONS; i++) {
      const stream = await this.client.chat.completions.create({
        model: MODEL,
        messages: conversation,
        tools,
        stream: true
      })

      let textAcc = ''
      const toolCallsAcc: Record<number, { id: string; name: string; args: string }> = {}

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta
        if (delta?.content) {
          yield { type: 'text', text: delta.content }
          textAcc += delta.content
        }
        for (const tc of delta?.tool_calls ?? []) {
          const acc = (toolCallsAcc[tc.index] ??= { id: '', name: '', args: '' })
          if (tc.id) acc.id = tc.id
          if (tc.function?.name) acc.name += tc.function.name
          if (tc.function?.arguments) acc.args += tc.function.arguments
        }
      }

      const toolCalls = Object.values(toolCallsAcc)
      if (toolCalls.length === 0) {
        conversation = [...conversation, { role: 'assistant', content: textAcc }]
        return
      }

      conversation = [
        ...conversation,
        {
          role: 'assistant',
          content: textAcc || null,
          tool_calls: toolCalls.map((tc) => ({
            id: tc.id,
            type: 'function',
            function: { name: tc.name, arguments: tc.args }
          }))
        }
      ]

      for (const tc of toolCalls) {
        let input: Record<string, unknown> = {}
        try {
          input = JSON.parse(tc.args)
        } catch {
          // model produced malformed JSON args - fall through with empty input
        }
        const { resultText, actionLabel } = await executeTool(tc.name, input)
        yield { type: 'action', actionLabel }
        conversation = [...conversation, { role: 'tool', tool_call_id: tc.id, content: resultText }]
      }
    }
  }

  async generateFieldSuggestions(req: FieldSuggestionRequest): Promise<FieldSuggestion[]> {
    const { page, profile } = req

    const fieldsDescription = page.fields
      .map((f) => `- id="${f.id}" label="${f.label}" type="${f.type}" valeurActuelle="${f.value}"`)
      .join('\n')

    const prompt = `Voici un formulaire de candidature (URL: ${page.url}, titre: "${page.title}") avec les champs suivants :\n${fieldsDescription}\n\nInformations sur le candidat :\n${buildProfileSummary(profile)}\n\nPropose une valeur pour chaque champ pertinent en utilisant l'outil submit_field_suggestions. Laisse value vide ("") si tu n'as pas assez d'information pour ce champ précis - n'invente rien.`

    const completion = await this.client.chat.completions.create({
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      tools: [SUGGEST_FIELDS_TOOL],
      tool_choice: { type: 'function', function: { name: 'submit_field_suggestions' } }
    })

    const toolCall = completion.choices[0]?.message.tool_calls?.[0]
    if (!toolCall || toolCall.type !== 'function') return []

    let parsed: unknown
    try {
      parsed = JSON.parse(toolCall.function.arguments)
    } catch {
      return []
    }

    const result = suggestionsSchema.safeParse(parsed)
    return result.success ? result.data.suggestions : []
  }

  async extractCvProfile(cvText: string): Promise<ExtractedCvProfile> {
    const tool = {
      type: 'function',
      function: {
        name: 'submit_cv_profile',
        description: "Renvoie les informations structurées extraites d'un CV.",
        parameters: CV_PROFILE_JSON_SCHEMA
      }
    } as const

    const completion = await this.client.chat.completions.create({
      model: MODEL,
      messages: [{ role: 'user', content: CV_EXTRACTION_PROMPT(cvText) }],
      tools: [tool],
      tool_choice: { type: 'function', function: { name: tool.function.name } }
    })

    const toolCall = completion.choices[0]?.message.tool_calls?.[0]
    if (!toolCall || toolCall.type !== 'function') {
      throw new Error("L'IA n'a pas retourné de profil structuré.")
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(toolCall.function.arguments)
    } catch {
      throw new Error("Le profil extrait par l'IA n'est pas un JSON valide.")
    }

    const result = cvProfileSchema.safeParse(parsed)
    if (!result.success) throw new Error("Le profil extrait par l'IA est invalide.")

    return withIds(result.data)
  }
}
