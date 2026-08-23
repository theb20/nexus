import type { ChatMessage, AgentEvent } from '@shared/types/llm'
import type { LlmProviderId } from '@shared/types/settings'
import type { ExtractedPage, FieldSuggestion } from '@shared/types/pageModel'
import type { ExtractedCvProfile, ProfileContext } from '@shared/types/profile'
import type { ToolExecutionResult } from './tools'

export interface FieldSuggestionRequest {
  page: ExtractedPage
  profile: ProfileContext
}

export type ToolExecutor = (
  name: string,
  input: Record<string, unknown>
) => Promise<ToolExecutionResult>

export interface LlmProvider {
  readonly id: LlmProviderId
  /**
   * Runs one conversational turn. The assistant may call tools (navigate,
   * read the page, fill fields, click...) any number of times via
   * `executeTool` before producing its final text reply - each call yields
   * an 'action' event, each piece of visible reply yields a 'text' event.
   */
  runAgentTurn(
    messages: ChatMessage[],
    systemPrompt: string,
    executeTool: ToolExecutor
  ): AsyncIterable<AgentEvent>
  generateFieldSuggestions(req: FieldSuggestionRequest): Promise<FieldSuggestion[]>
  /**
   * Extracts structured profile data (contact, experience, education,
   * skills) from a CV's raw text, so uploading a CV can auto-populate the
   * user's profile instead of just storing the raw text.
   */
  extractCvProfile(cvText: string): Promise<ExtractedCvProfile>
}
