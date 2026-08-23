import { ipcMain } from 'electron'
import { getActiveViewManager } from '../browser-view/activeViewManager'
import type { ElementStatus, ExtractedPage, FieldApplyResult, FieldSuggestion } from '@shared/types/pageModel'

export function registerPageHandlers(): void {
  ipcMain.handle('page:extractActiveTab', (): Promise<ExtractedPage> => {
    return getActiveViewManager().extractActiveTab()
  })

  ipcMain.handle('page:fillActiveTab', (_e, suggestions: FieldSuggestion[]): Promise<FieldApplyResult[]> => {
    return getActiveViewManager().fillActiveTab(suggestions)
  })

  ipcMain.handle('page:clickActiveTab', (_e, elementId: string) => {
    return getActiveViewManager().clickInActiveTab(elementId)
  })

  ipcMain.handle('page:waitForLoad', (_e, timeoutMs?: number): Promise<void> => {
    return getActiveViewManager().waitForLoad(timeoutMs)
  })

  ipcMain.handle(
    'page:interactWithElement',
    (_e, elementId: string, action: 'dblclick' | 'hover' | 'scroll'): Promise<boolean> => {
      return getActiveViewManager().interactWithElement(elementId, action)
    }
  )

  ipcMain.handle('page:getElementStatus', (_e, elementId: string): Promise<ElementStatus> => {
    return getActiveViewManager().getElementStatus(elementId)
  })
}
