export type LlmProviderId = 'anthropic' | 'openai' | 'gemini'

export interface SettingsSnapshot {
  activeProvider: LlmProviderId | null
  configuredProviders: Record<LlmProviderId, boolean>
}

export interface TestConnectionResult {
  ok: boolean
  error?: string
}
