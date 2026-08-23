import { kvGet, kvSet } from '../db/db'
import type { LlmProviderId, SettingsSnapshot } from '@shared/types/settings'

interface SettingsData {
  activeProvider: LlmProviderId | null
  apiKeys: Partial<Record<LlmProviderId, string>>
}

const KV_KEY = 'settings'
const PROVIDERS: LlmProviderId[] = ['anthropic', 'openai', 'gemini']

// Lazily hydrated on first real use (never at module import time) - the
// database relies on safeStorage, which is only reliable once the Electron
// app is 'ready'. Modules can be imported (and their top-level code run)
// before that point, so eager initialization here would race app startup.
let data: SettingsData | null = null

function load(): SettingsData {
  if (!data) data = kvGet<SettingsData>(KV_KEY, { activeProvider: null, apiKeys: {} })
  return data
}

function persist(): void {
  kvSet(KV_KEY, load())
}

export const settingsStore = {
  getActiveProvider(): LlmProviderId | null {
    return load().activeProvider
  },

  getApiKey(provider: LlmProviderId): string | undefined {
    return load().apiKeys[provider]
  },

  setActiveProvider(provider: LlmProviderId): void {
    load().activeProvider = provider
    persist()
  },

  setApiKey(provider: LlmProviderId, key: string): void {
    load().apiKeys[provider] = key
    persist()
  },

  getSnapshot(): SettingsSnapshot {
    const apiKeys = load().apiKeys
    const configuredProviders = Object.fromEntries(
      PROVIDERS.map((p) => [p, Boolean(apiKeys[p])])
    ) as Record<LlmProviderId, boolean>
    return { activeProvider: load().activeProvider, configuredProviders }
  }
}
