import { ipcMain, type IpcMainEvent } from 'electron'
import { getActiveLlmProvider } from '../llm/providerFactory'
import { getActiveViewManager } from '../browser-view/activeViewManager'
import { profileStore } from '../storage/profileStore'
import { createToolExecutor } from '../llm/tools'
import { buildProfileSummary } from '../llm/promptUtils'
import type { ChatMessage } from '@shared/types/llm'
import type { ExtractedPage, FieldSuggestion } from '@shared/types/pageModel'

interface ChatRequestPayload {
  requestId: string
  messages: ChatMessage[]
}

const SYSTEM_PROMPT_TEMPLATE = (profileSummary: string): string =>
  `Tu es Nexus, un assistant qui aide l'utilisateur à naviguer et à postuler à des offres d'emploi directement depuis son navigateur. Tu peux naviguer, lire des pages, remplir des champs de formulaire et cliquer sur des éléments via les outils fournis.

Règle impérative : ne clique JAMAIS sur un bouton d'envoi/soumission de candidature de ta propre initiative sans que l'utilisateur te l'ait explicitement demandé dans son dernier message. Même dans ce cas, le clic ne prend effet qu'après confirmation manuelle de l'utilisateur dans une fenêtre dédiée - informe-le simplement qu'une confirmation est nécessaire.

Informations sur le profil de l'utilisateur, à utiliser pour remplir les formulaires :
${profileSummary}`

export function registerLlmHandlers(): void {
  ipcMain.handle('llm:suggestFields', async (_e, page: ExtractedPage): Promise<FieldSuggestion[]> => {
    const provider = getActiveLlmProvider()
    return provider.generateFieldSuggestions({ page, profile: profileStore.get() })
  })

  ipcMain.on('llm:chat', async (event: IpcMainEvent, payload: ChatRequestPayload) => {
    const { requestId, messages } = payload
    const sender = event.sender

    try {
      const provider = getActiveLlmProvider()
      const executeTool = createToolExecutor(getActiveViewManager())
      const systemPrompt = SYSTEM_PROMPT_TEMPLATE(buildProfileSummary(profileStore.get()))

      for await (const agentEvent of provider.runAgentTurn(messages, systemPrompt, executeTool)) {
        if (sender.isDestroyed()) return
        if (agentEvent.type === 'text' && agentEvent.text) {
          sender.send('llm:chunk', { requestId, chunk: agentEvent.text })
        } else if (agentEvent.type === 'action' && agentEvent.actionLabel) {
          sender.send('llm:action', { requestId, label: agentEvent.actionLabel })
        }
      }
      if (!sender.isDestroyed()) sender.send('llm:done', { requestId })
    } catch (err) {
      if (!sender.isDestroyed()) {
        sender.send('llm:done', {
          requestId,
          error: err instanceof Error ? err.message : String(err)
        })
      }
    }
  })
}
