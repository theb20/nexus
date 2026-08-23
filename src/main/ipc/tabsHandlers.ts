import { ipcMain } from 'electron'
import { getActiveViewManager } from '../browser-view/activeViewManager'
import type { ContentBounds } from '@shared/types/tabs'

export function registerTabsHandlers(): void {
  ipcMain.handle('tabs:create', (_e, url?: string) => getActiveViewManager().createTab(url))
  ipcMain.handle('tabs:close', (_e, id: string) => getActiveViewManager().closeTab(id))
  ipcMain.handle('tabs:switchTo', (_e, id: string) => getActiveViewManager().switchTo(id))
  ipcMain.handle('tabs:navigate', (_e, id: string, url: string) =>
    getActiveViewManager().navigate(id, url)
  )
  ipcMain.handle('tabs:goBack', (_e, id: string) => getActiveViewManager().goBack(id))
  ipcMain.handle('tabs:goForward', (_e, id: string) => getActiveViewManager().goForward(id))
  ipcMain.handle('tabs:reload', (_e, id: string) => getActiveViewManager().reload(id))
  ipcMain.handle('tabs:duplicate', (_e, id: string) => getActiveViewManager().duplicateTab(id))
  ipcMain.handle('tabs:reopenLastClosed', () => getActiveViewManager().reopenLastClosed())
  ipcMain.handle('tabs:pin', (_e, id: string, pinned: boolean) =>
    getActiveViewManager().pinTab(id, pinned)
  )
  ipcMain.on('tabs:reportContentBounds', (_e, bounds: ContentBounds) => {
    getActiveViewManager().setContentBounds(bounds)
  })

  ipcMain.handle('page:findInPage', (_e, text: string) => getActiveViewManager().findInPage(text))
  ipcMain.handle('page:stopFindInPage', () => getActiveViewManager().stopFindInPage())
  ipcMain.handle('page:zoomIn', () => getActiveViewManager().setZoom(0.5))
  ipcMain.handle('page:zoomOut', () => getActiveViewManager().setZoom(-0.5))
  ipcMain.handle('page:zoomReset', () => getActiveViewManager().resetZoom())
}
