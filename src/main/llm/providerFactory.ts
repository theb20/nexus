import { settingsStore } from '../storage/settingsStore'
import type { LlmProvider } from './provider'
import { AnthropicProvider } from './providers/anthropicProvider'
import { OpenAiProvider } from './providers/openaiProvider'
import { GeminiProvider } from './providers/geminiProvider'

export function getActiveLlmProvider(): LlmProvider {
  const active = settingsStore.getActiveProvider()
  if (!active) {
    throw new Error('Aucun fournisseur IA sélectionné. Ouvrez les paramètres pour en configurer un.')
  }

  const apiKey = settingsStore.getApiKey(active)
  if (!apiKey) {
    throw new Error(`Aucune clé API enregistrée pour ${active}. Ouvrez les paramètres.`)
  }

  switch (active) {
    case 'anthropic':
      return new AnthropicProvider(apiKey)
    case 'openai':
      return new OpenAiProvider(apiKey)
    case 'gemini':
      return new GeminiProvider(apiKey)
  }
}
