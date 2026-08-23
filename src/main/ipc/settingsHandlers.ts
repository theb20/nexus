import { ipcMain } from 'electron'
import Anthropic from '@anthropic-ai/sdk'
import OpenAI from 'openai'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { settingsStore } from '../storage/settingsStore'
import type { LlmProviderId, TestConnectionResult } from '@shared/types/settings'

async function testProvider(provider: LlmProviderId, key: string): Promise<void> {
  switch (provider) {
    case 'anthropic': {
      const client = new Anthropic({ apiKey: key })
      await client.messages.create({
        model: 'claude-sonnet-5',
        max_tokens: 8,
        messages: [{ role: 'user', content: 'ping' }]
      })
      return
    }
    case 'openai': {
      const client = new OpenAI({ apiKey: key })
      await client.chat.completions.create({
        model: 'gpt-5',
        max_completion_tokens: 8,
        messages: [{ role: 'user', content: 'ping' }]
      })
      return
    }
    case 'gemini': {
      const client = new GoogleGenerativeAI(key)
      const model = client.getGenerativeModel({ model: 'gemini-2.5-pro' })
      await model.generateContent('ping')
      return
    }
  }
}

export function registerSettingsHandlers(): void {
  ipcMain.handle('settings:getSnapshot', () => settingsStore.getSnapshot())

  ipcMain.handle('settings:setApiKey', (_e, provider: LlmProviderId, key: string) => {
    settingsStore.setApiKey(provider, key)
    return settingsStore.getSnapshot()
  })

  ipcMain.handle('settings:setActiveProvider', (_e, provider: LlmProviderId) => {
    settingsStore.setActiveProvider(provider)
    return settingsStore.getSnapshot()
  })

  ipcMain.handle(
    'settings:testConnection',
    async (_e, provider: LlmProviderId): Promise<TestConnectionResult> => {
      const key = settingsStore.getApiKey(provider)
      if (!key) return { ok: false, error: 'Aucune clé enregistrée pour ce fournisseur.' }

      try {
        await testProvider(provider, key)
        return { ok: true }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
    }
  )
}
