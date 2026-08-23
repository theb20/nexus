import { ipcMain } from 'electron'
import { getActiveViewManager } from '../browser-view/activeViewManager'

interface SubmitDecisionPayload {
  tabId: string
  requestId: string
}

export function registerSubmitHandlers(): void {
  ipcMain.on('submit:confirm', (_e, payload: SubmitDecisionPayload) => {
    getActiveViewManager().confirmSubmit(payload.tabId, payload.requestId)
  })
  ipcMain.on('submit:cancel', (_e, payload: SubmitDecisionPayload) => {
    getActiveViewManager().cancelSubmit(payload.tabId, payload.requestId)
  })
}
