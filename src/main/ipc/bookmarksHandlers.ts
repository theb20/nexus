import { ipcMain } from 'electron'
import { bookmarksStore } from '../storage/bookmarksStore'

export function registerBookmarksHandlers(): void {
  ipcMain.handle('bookmarks:get', () => bookmarksStore.get())
  ipcMain.handle('bookmarks:add', (_e, url: string, title: string, folderId: string | null) =>
    bookmarksStore.add(url, title, folderId)
  )
  ipcMain.handle('bookmarks:remove', (_e, id: string) => bookmarksStore.remove(id))
  ipcMain.handle('bookmarks:rename', (_e, id: string, title: string) => bookmarksStore.rename(id, title))
  ipcMain.handle('bookmarks:createFolder', (_e, name: string) => bookmarksStore.createFolder(name))
  ipcMain.handle('bookmarks:renameFolder', (_e, id: string, name: string) =>
    bookmarksStore.renameFolder(id, name)
  )
  ipcMain.handle('bookmarks:removeFolder', (_e, id: string) => bookmarksStore.removeFolder(id))
}
