import { session, shell, type DownloadItem, type BrowserWindow } from 'electron'
import { randomUUID } from 'node:crypto'
import type { DownloadItemInfo, DownloadState } from '@shared/types/downloads'

interface TrackedDownload {
  info: DownloadItemInfo
  item: DownloadItem
}

const downloads = new Map<string, TrackedDownload>()
let notify: (() => void) | null = null

function toState(item: DownloadItem): DownloadState {
  if (item.isPaused()) return 'paused'
  const state = item.getState()
  if (state === 'completed') return 'completed'
  if (state === 'cancelled') return 'cancelled'
  if (state === 'interrupted') return 'interrupted'
  return 'progressing'
}

function snapshotOf(tracked: TrackedDownload): DownloadItemInfo {
  return {
    ...tracked.info,
    receivedBytes: tracked.item.getReceivedBytes(),
    totalBytes: tracked.item.getTotalBytes(),
    state: toState(tracked.item)
  }
}

export function initDownloadManager(win: BrowserWindow): void {
  notify = () => {
    if (!win.isDestroyed()) win.webContents.send('downloads:updated', listDownloads())
  }

  session.defaultSession.on('will-download', (_event, item) => {
    const id = randomUUID()
    const tracked: TrackedDownload = {
      item,
      info: {
        id,
        filename: item.getFilename(),
        url: item.getURL(),
        savePath: item.getSavePath(),
        totalBytes: item.getTotalBytes(),
        receivedBytes: 0,
        state: 'progressing',
        startedAt: new Date().toISOString()
      }
    }
    downloads.set(id, tracked)
    notify?.()

    item.on('updated', () => notify?.())
    item.once('done', () => {
      tracked.info = { ...tracked.info, savePath: item.getSavePath() }
      notify?.()
    })
  })
}

export function listDownloads(): DownloadItemInfo[] {
  return Array.from(downloads.values())
    .map(snapshotOf)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}

export function pauseDownload(id: string): void {
  downloads.get(id)?.item.pause()
  notify?.()
}

export function resumeDownload(id: string): void {
  const tracked = downloads.get(id)
  if (tracked?.item.isPaused() && tracked.item.canResume()) tracked.item.resume()
  notify?.()
}

export function cancelDownload(id: string): void {
  downloads.get(id)?.item.cancel()
  notify?.()
}

export function removeDownload(id: string): void {
  downloads.delete(id)
  notify?.()
}

export function openDownloadedFile(id: string): void {
  const tracked = downloads.get(id)
  if (tracked) shell.openPath(tracked.item.getSavePath())
}

export function showDownloadInFolder(id: string): void {
  const tracked = downloads.get(id)
  if (tracked) shell.showItemInFolder(tracked.item.getSavePath())
}
