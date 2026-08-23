import { app, type BrowserWindow } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { UpdaterStatus } from '@shared/types/updater'

// electron-updater's "Squirrel.Mac" backend refuses to run on an unsigned
// app - we don't have an Apple Developer certificate yet, so auto-update
// stays Windows-only for now. macOS users keep updating by re-downloading
// the DMG (see the duplicate-install guard for the manual-update path).
const SUPPORTED = process.platform === 'win32'

let mainWindow: BrowserWindow | null = null

function send(status: UpdaterStatus): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', status)
  }
}

export function setupAutoUpdater(win: BrowserWindow): void {
  mainWindow = win
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  if (!SUPPORTED || !app.isPackaged) return

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = false

  autoUpdater.on('checking-for-update', () => send({ state: 'checking' }))
  autoUpdater.on('update-available', (info) => send({ state: 'available', version: info.version }))
  autoUpdater.on('update-not-available', () => send({ state: 'not-available' }))
  autoUpdater.on('download-progress', (p) =>
    send({ state: 'downloading', percent: Math.round(p.percent) })
  )
  autoUpdater.on('update-downloaded', (info) => send({ state: 'downloaded', version: info.version }))
  autoUpdater.on('error', (err) => send({ state: 'error', message: err.message }))

  // Check once shortly after launch, then once every few hours - no need
  // to hammer the GitHub Releases API on every single startup.
  setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 5_000)
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 4 * 60 * 60 * 1000)
}

export function checkForUpdates(): void {
  if (!SUPPORTED || !app.isPackaged) {
    send({ state: 'unsupported' })
    return
  }
  autoUpdater.checkForUpdates().catch((err) => send({ state: 'error', message: err.message }))
}

export function quitAndInstall(): void {
  if (!SUPPORTED) return
  autoUpdater.quitAndInstall()
}
