import { ipcMain } from 'electron'
import { registerTabsHandlers } from './tabsHandlers'
import { registerLlmHandlers } from './llmHandlers'
import { registerSettingsHandlers } from './settingsHandlers'
import { registerPageHandlers } from './pageHandlers'
import { registerProfileHandlers } from './profileHandlers'
import { registerSubmitHandlers } from './submitHandlers'
import { registerHistoryHandlers } from './historyHandlers'
import { registerBookmarksHandlers } from './bookmarksHandlers'
import { registerDownloadsHandlers } from './downloadsHandlers'
import { registerUpdaterHandlers } from './updaterHandlers'

// Single place where all ipcMain.handle registrations happen.
export function registerIpc(): void {
  ipcMain.handle('app:ping', () => 'pong')
  registerTabsHandlers()
  registerLlmHandlers()
  registerSettingsHandlers()
  registerPageHandlers()
  registerProfileHandlers()
  registerSubmitHandlers()
  registerHistoryHandlers()
  registerBookmarksHandlers()
  registerDownloadsHandlers()
  registerUpdaterHandlers()
}
