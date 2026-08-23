import { ipcMain } from 'electron'
import { historyStore } from '../storage/historyStore'

export function registerHistoryHandlers(): void {
  ipcMain.handle('history:list', () => historyStore.list())
  ipcMain.handle('history:removeEntry', (_e, id: string) => {
    historyStore.removeEntry(id)
    return historyStore.list()
  })
  ipcMain.handle('history:removeRange', (_e, fromIso: string, toIso: string) => {
    historyStore.removeRange(fromIso, toIso)
    return historyStore.list()
  })
  ipcMain.handle('history:clear', () => {
    historyStore.clear()
    return historyStore.list()
  })
}
