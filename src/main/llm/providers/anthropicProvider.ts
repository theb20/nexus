import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import type { LlmProvider, FieldSuggestionRequest, ToolExecutor } from '../provider'
import type { ChatMessage, AgentEvent } from '@shared/types/llm'
import type { FieldSuggestion } from '@shared/types/pageModel'
import type { ExtractedCvProfile } from '@shared/types/profile'
import { buildProfileSummary } from '../promptUtils'
import { TOOL_CATALOG } from '../tools'
import { CV_PROFILE_JSON_SCHEMA, CV_EXTRACTION_PROMPT, cvProfileSchema, withIds } from '../cvExtraction'

const MODEL = 'claude-sonnet-5'
const MAX_AGENT_ITERATIONS = 8

const suggestionsSchema = z.object({
  suggestions: z.array(z.object({ fieldId: z.string(), value: z.string() }))
})

const SUGGEST_FIELDS_TOOL: Anthropic.Tool = {
  name: 'submit_field_suggestions',
  description: 'Renvoie les valeurs suggérées pour chaque champ de formulaire de candidature.',
  input_schema: {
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

export class AnthropicProvider implements LlmProvider {
  readonly id = 'anthropic' as const
  private readonly client: Anthropic

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey })
  }

  async *runAgentTurn(
    messages: ChatMessage[],
    systemPrompt: string,
    executeTool: ToolExecutor
  ): AsyncIterable<AgentEvent> {
    const tools: Anthropic.Tool[] = TOOL_CATALOG.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.parameters
    }))

    let conversation: Anthropic.MessageParam[] = messages.map((m) => ({
      role: m.role,
      content: m.content
    }))

    for (let i = 0; i < MAX_AGENT_ITERATIONS; i++) {
      const stream = this.client.messages.stream({
        model: MODEL,
        max_tokens: 1536,
        system: systemPrompt,
        tools,
        messages: conversation
      })

      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          yield { type: 'text', text: event.delta.text }
        }
      }

      const finalMessage = await stream.finalMessage()
      conversation = [
        ...conversation,
        { role: 'assistant', content: finalMessage.content as unknown as Anthropic.ContentBlockParam[] }
      ]

      const toolUses = finalMessage.content.filter(
        (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
      )
      if (toolUses.length === 0) return

      const toolResults: Anthropic.ToolResultBlockParam[] = []
      for (const toolUse of toolUses) {
        const { resultText, actionLabel } = await executeTool(
          toolUse.name,
          (toolUse.input ?? {}) as Record<string, unknown>
        )
        yield { type: 'action', actionLabel }
        toolResults.push({ type: 'tool_result', tool_use_id: toolUse.id, content: resultText })
      }
      conversation = [...conversation, { role: 'user', content: toolResults }]
    }
  }

  async generateFieldSuggestions(req: FieldSuggestionRequest): Promise<FieldSuggestion[]> {
    const { page, profile } = req

    const fieldsDescription = page.fields
      .map((f) => `- id="${f.id}" label="${f.label}" type="${f.type}" valeurActuelle="${f.value}"`)
      .join('\n')

    const prompt = `Voici un formulaire de candidature (URL: ${page.url}, titre: "${page.title}") avec les champs suivants :\n${fieldsDescription}\n\nInformations sur le candidat :\n${buildProfileSummary(profile)}\n\nPropose une valeur pour chaque champ pertinent en utilisant l'outil submit_field_suggestions. Laisse value vide ("") si tu n'as pas assez d'information pour ce champ précis - n'invente rien.`

    const message = await this.client.messages.create({
      model: MODEL,
      max_tokens: 2048,
      tools: [SUGGEST_FIELDS_TOOL],
      tool_choice: { type: 'tool', name: SUGGEST_FIELDS_TOOL.name },
      messages: [{ role: 'user', content: prompt }]
    })

    const toolUse = message.content.find((block) => block.type === 'tool_use')
    if (!toolUse || toolUse.type !== 'tool_use') return []

    const parsed = suggestionsSchema.safeParse(toolUse.input)
    if (!parsed.success) return []

    return parsed.data.suggestions
  }

  async extractCvProfile(cvText: string): Promise<ExtractedCvProfile> {
    const tool: Anthropic.Tool = {
      name: 'submit_cv_profile',
      description: "Renvoie les informations structurées extraites d'un CV.",
      input_schema: CV_PROFILE_JSON_SCHEMA
    }

    const message = await this.client.messages.create({
      model: MODEL,
      max_tokens: 4096,
      tools: [tool],
      tool_choice: { type: 'tool', name: tool.name },
      messages: [{ role: 'user', content: CV_EXTRACTION_PROMPT(cvText) }]
    })

    const toolUse = message.content.find((block) => block.type === 'tool_use')
    if (!toolUse || toolUse.type !== 'tool_use') {
      throw new Error("L'IA n'a pas retourné de profil structuré.")
    }

    const parsed = cvProfileSchema.safeParse(toolUse.input)
    if (!parsed.success) throw new Error("Le profil extrait par l'IA est invalide.")

    return withIds(parsed.data)
  }
}
