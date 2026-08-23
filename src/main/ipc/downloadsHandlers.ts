import { ipcMain } from 'electron'
import {
  cancelDownload,
  listDownloads,
  openDownloadedFile,
  pauseDownload,
  removeDownload,
  resumeDownload,
  showDownloadInFolder
} from '../downloads/downloadManager'

export function registerDownloadsHandlers(): void {
  ipcMain.handle('downloads:list', () => listDownloads())
  ipcMain.handle('downloads:pause', (_e, id: string) => pauseDownload(id))
  ipcMain.handle('downloads:resume', (_e, id: string) => resumeDownload(id))
  ipcMain.handle('downloads:cancel', (_e, id: string) => cancelDownload(id))
  ipcMain.handle('downloads:remove', (_e, id: string) => removeDownload(id))
  ipcMain.handle('downloads:openFile', (_e, id: string) => openDownloadedFile(id))
  ipcMain.handle('downloads:showInFolder', (_e, id: string) => showDownloadInFolder(id))
}
