import {
  GoogleGenerativeAI,
  SchemaType,
  type Content,
  type Part,
  type FunctionDeclaration,
  type FunctionDeclarationSchema,
  type Schema
} from '@google/generative-ai'
import { z } from 'zod'
import type { LlmProvider, FieldSuggestionRequest, ToolExecutor } from '../provider'
import type { ChatMessage, AgentEvent } from '@shared/types/llm'
import type { FieldSuggestion } from '@shared/types/pageModel'
import type { ExtractedCvProfile } from '@shared/types/profile'
import { buildProfileSummary } from '../promptUtils'
import { TOOL_CATALOG, type ToolParamSpec } from '../tools'
import { CV_PROFILE_JSON_SCHEMA, CV_EXTRACTION_PROMPT, cvProfileSchema, withIds } from '../cvExtraction'

const MODEL = 'gemini-2.5-pro'
const MAX_AGENT_ITERATIONS = 8

function toGeminiSchemaType(type: ToolParamSpec['type']): SchemaType {
  switch (type) {
    case 'string':
      return SchemaType.STRING
    case 'number':
      return SchemaType.NUMBER
    case 'boolean':
      return SchemaType.BOOLEAN
    case 'array':
      return SchemaType.ARRAY
    case 'object':
      return SchemaType.OBJECT
  }
}

function toGeminiSchema(spec: ToolParamSpec): FunctionDeclarationSchema {
  return {
    type: toGeminiSchemaType(spec.type),
    description: spec.description,
    properties: spec.properties
      ? Object.fromEntries(Object.entries(spec.properties).map(([k, v]) => [k, toGeminiSchema(v)]))
      : {},
    items: spec.items ? toGeminiSchema(spec.items) : undefined,
    required: spec.required
  } as FunctionDeclarationSchema
}

function buildFunctionDeclarations(): FunctionDeclaration[] {
  return TOOL_CATALOG.map((t) => ({
    name: t.name,
    description: t.description,
    parameters: toGeminiSchema(t.parameters as ToolParamSpec)
  }))
}

const suggestionsSchema = z.object({
  suggestions: z.array(z.object({ fieldId: z.string(), value: z.string() }))
})

export class GeminiProvider implements LlmProvider {
  readonly id = 'gemini' as const
  private readonly client: GoogleGenerativeAI

  constructor(apiKey: string) {
    this.client = new GoogleGenerativeAI(apiKey)
  }

  async *runAgentTurn(
    messages: ChatMessage[],
    systemPrompt: string,
    executeTool: ToolExecutor
  ): AsyncIterable<AgentEvent> {
    const model = this.client.getGenerativeModel({
      model: MODEL,
      systemInstruction: systemPrompt,
      tools: [{ functionDeclarations: buildFunctionDeclarations() }]
    })

    let contents: Content[] = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }))

    for (let i = 0; i < MAX_AGENT_ITERATIONS; i++) {
      const result = await model.generateContentStream({ contents })
      let textAcc = ''

      for await (const chunk of result.stream) {
        const text = chunk.text()
        if (text) {
          yield { type: 'text', text }
          textAcc += text
        }
      }

      const response = await result.response
      const functionCalls = response.functionCalls() ?? []
      if (functionCalls.length === 0) {
        contents = [...contents, { role: 'model', parts: [{ text: textAcc }] }]
        return
      }

      contents = [
        ...contents,
        { role: 'model', parts: functionCalls.map((fc): Part => ({ functionCall: fc })) }
      ]

      const responseParts: Part[] = []
      for (const fc of functionCalls) {
        const { resultText, actionLabel } = await executeTool(
          fc.name,
          (fc.args ?? {}) as Record<string, unknown>
        )
        yield { type: 'action', actionLabel }
        responseParts.push({ functionResponse: { name: fc.name, response: { result: resultText } } })
      }
      contents = [...contents, { role: 'user', parts: responseParts }]
    }
  }

  async generateFieldSuggestions(req: FieldSuggestionRequest): Promise<FieldSuggestion[]> {
    const { page, profile } = req

    const fieldsDescription = page.fields
      .map((f) => `- id="${f.id}" label="${f.label}" type="${f.type}" valeurActuelle="${f.value}"`)
      .join('\n')

    const prompt = `Voici un formulaire de candidature (URL: ${page.url}, titre: "${page.title}") avec les champs suivants :\n${fieldsDescription}\n\nInformations sur le candidat :\n${buildProfileSummary(profile)}\n\nPropose une valeur pour chaque champ pertinent au format JSON demandé. Laisse value vide ("") si tu n'as pas assez d'information pour ce champ précis - n'invente rien.`

    const model = this.client.getGenerativeModel({
      model: MODEL,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            suggestions: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  fieldId: { type: SchemaType.STRING },
                  value: { type: SchemaType.STRING }
                },
                required: ['fieldId', 'value']
              }
            }
          },
          required: ['suggestions']
        }
      }
    })

    const result = await model.generateContent(prompt)
    const text = result.response.text()

    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      return []
    }

    const validated = suggestionsSchema.safeParse(parsed)
    return validated.success ? validated.data.suggestions : []
  }

  async extractCvProfile(cvText: string): Promise<ExtractedCvProfile> {
    const model = this.client.getGenerativeModel({
      model: MODEL,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: toGeminiSchema(CV_PROFILE_JSON_SCHEMA as unknown as ToolParamSpec) as unknown as Schema
      }
    })

    const result = await model.generateContent(CV_EXTRACTION_PROMPT(cvText))
    const text = result.response.text()

    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      throw new Error("L'IA n'a pas retourné un JSON valide.")
    }

    const validated = cvProfileSchema.safeParse(parsed)
    if (!validated.success) throw new Error("Le profil extrait par l'IA est invalide.")

    return withIds(validated.data)
  }
}
