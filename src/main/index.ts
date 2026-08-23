import { app, BrowserWindow } from 'electron'
import { createMainWindow } from './windows/createMainWindow'
import { registerIpc } from './ipc/registerIpc'
import { warnIfDuplicateInstall } from './security/duplicateInstallGuard'

app.whenReady().then(() => {
  warnIfDuplicateInstall()
  registerIpc()
  createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
