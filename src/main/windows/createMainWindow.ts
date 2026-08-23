import { BrowserWindow, shell } from 'electron'
import { join } from 'node:path'
import { is } from '@electron-toolkit/utils'
import { ViewManager } from '../browser-view/ViewManager'
import { setActiveViewManager } from '../browser-view/activeViewManager'
import { initDownloadManager } from '../downloads/downloadManager'
import { setupApplicationMenu } from '../menu'
import { setupAutoUpdater } from '../updater/autoUpdater'

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/chrome.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  const viewManager = new ViewManager(win, (snapshot) => {
    win.webContents.send('tabs:updated', snapshot)
  })
  setActiveViewManager(viewManager)
  initDownloadManager(win)
  setupApplicationMenu(win)
  setupAutoUpdater(win)

  win.on('closed', () => {
    viewManager.dispose()
    setActiveViewManager(null)
  })

  win.once('ready-to-show', () => {
    win.show()
    viewManager.createTab()
  })

  win.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev) {
    win.webContents.on('console-message', (event) => {
      console.log(`[renderer] ${event.message}`)
    })
    win.webContents.on('render-process-gone', (_e, details) => {
      console.error('[renderer] process gone:', details.reason)
    })
  }

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}
