import { ipcMain } from 'electron'
import { checkForUpdates, quitAndInstall } from '../updater/autoUpdater'

export function registerUpdaterHandlers(): void {
  ipcMain.handle('updater:check', () => checkForUpdates())
  ipcMain.handle('updater:quitAndInstall', () => quitAndInstall())
}
