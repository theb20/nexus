import { contextBridge, ipcRenderer } from 'electron'
import type { NexusApi } from '@shared/types/ipc'
import type { TabsSnapshot } from '@shared/types/tabs'
import type { SubmitAttempt } from '@shared/types/submit'
import type { DownloadItemInfo } from '@shared/types/downloads'
import type { UpdaterStatus } from '@shared/types/updater'

// Exposed to the main React UI (browser chrome + side panel).
// This is the ONLY surface the renderer sees - it never talks to
// ipcRenderer or Node directly.
const nexusApi: NexusApi = {
  ping: () => ipcRenderer.invoke('app:ping'),
  tabs: {
    create: (url) => ipcRenderer.invoke('tabs:create', url),
    close: (id) => ipcRenderer.invoke('tabs:close', id),
    switchTo: (id) => ipcRenderer.invoke('tabs:switchTo', id),
    navigate: (id, url) => ipcRenderer.invoke('tabs:navigate', id, url),
    goBack: (id) => ipcRenderer.invoke('tabs:goBack', id),
    goForward: (id) => ipcRenderer.invoke('tabs:goForward', id),
    reload: (id) => ipcRenderer.invoke('tabs:reload', id),
    duplicate: (id) => ipcRenderer.invoke('tabs:duplicate', id),
    reopenLastClosed: () => ipcRenderer.invoke('tabs:reopenLastClosed'),
    pin: (id, pinned) => ipcRenderer.invoke('tabs:pin', id, pinned),
    reportContentBounds: (bounds) => ipcRenderer.send('tabs:reportContentBounds', bounds),
    onUpdated: (cb) => {
      const listener = (_: unknown, snapshot: TabsSnapshot): void => cb(snapshot)
      ipcRenderer.on('tabs:updated', listener)
      return () => ipcRenderer.removeListener('tabs:updated', listener)
    }
  },
  llm: {
    chat: (messages, onChunk, onAction) => {
      const requestId = crypto.randomUUID()
      return new Promise<void>((resolve, reject) => {
        const onChunkEvent = (_: unknown, p: { requestId: string; chunk: string }): void => {
          if (p.requestId === requestId) onChunk(p.chunk)
        }
        const onActionEvent = (_: unknown, p: { requestId: string; label: string }): void => {
          if (p.requestId === requestId) onAction(p.label)
        }
        const onDoneEvent = (_: unknown, p: { requestId: string; error?: string }): void => {
          if (p.requestId !== requestId) return
          ipcRenderer.removeListener('llm:chunk', onChunkEvent)
          ipcRenderer.removeListener('llm:action', onActionEvent)
          ipcRenderer.removeListener('llm:done', onDoneEvent)
          if (p.error) reject(new Error(p.error))
          else resolve()
        }
        ipcRenderer.on('llm:chunk', onChunkEvent)
        ipcRenderer.on('llm:action', onActionEvent)
        ipcRenderer.on('llm:done', onDoneEvent)
        ipcRenderer.send('llm:chat', { requestId, messages })
      })
    },
    suggestFields: (page) => ipcRenderer.invoke('llm:suggestFields', page)
  },
  settings: {
    getSnapshot: () => ipcRenderer.invoke('settings:getSnapshot'),
    setApiKey: (provider, key) => ipcRenderer.invoke('settings:setApiKey', provider, key),
    setActiveProvider: (provider) => ipcRenderer.invoke('settings:setActiveProvider', provider),
    testConnection: (provider) => ipcRenderer.invoke('settings:testConnection', provider)
  },
  page: {
    extractActiveTab: () => ipcRenderer.invoke('page:extractActiveTab'),
    fillActiveTab: (suggestions) => ipcRenderer.invoke('page:fillActiveTab', suggestions),
    clickActiveTab: (elementId) => ipcRenderer.invoke('page:clickActiveTab', elementId),
    waitForLoad: (timeoutMs) => ipcRenderer.invoke('page:waitForLoad', timeoutMs),
    interactWithElement: (elementId, action) =>
      ipcRenderer.invoke('page:interactWithElement', elementId, action),
    getElementStatus: (elementId) => ipcRenderer.invoke('page:getElementStatus', elementId),
    findInPage: (text) => ipcRenderer.invoke('page:findInPage', text),
    stopFindInPage: () => ipcRenderer.invoke('page:stopFindInPage'),
    onFindResult: (cb) => {
      const listener = (_: unknown, result: { activeMatchOrdinal: number; matches: number }): void =>
        cb(result)
      ipcRenderer.on('page:findResult', listener)
      return () => ipcRenderer.removeListener('page:findResult', listener)
    },
    zoomIn: () => ipcRenderer.invoke('page:zoomIn'),
    zoomOut: () => ipcRenderer.invoke('page:zoomOut'),
    zoomReset: () => ipcRenderer.invoke('page:zoomReset')
  },
  profile: {
    get: () => ipcRenderer.invoke('profile:get'),
    setContact: (contact) => ipcRenderer.invoke('profile:setContact', contact),
    setExperience: (experience) => ipcRenderer.invoke('profile:setExperience', experience),
    setEducation: (education) => ipcRenderer.invoke('profile:setEducation', education),
    setSkills: (skills) => ipcRenderer.invoke('profile:setSkills', skills),
    setFreeTextNotes: (notes) => ipcRenderer.invoke('profile:setFreeTextNotes', notes),
    setCvText: (rawText) => ipcRenderer.invoke('profile:setCvText', rawText),
    clearCv: () => ipcRenderer.invoke('profile:clearCv'),
    uploadCv: () => ipcRenderer.invoke('profile:uploadCv')
  },
  submit: {
    onAttempt: (cb) => {
      const listener = (_: unknown, attempt: SubmitAttempt): void => cb(attempt)
      ipcRenderer.on('submit:attemptDetected', listener)
      return () => ipcRenderer.removeListener('submit:attemptDetected', listener)
    },
    confirm: (tabId, requestId) => ipcRenderer.send('submit:confirm', { tabId, requestId }),
    cancel: (tabId, requestId) => ipcRenderer.send('submit:cancel', { tabId, requestId })
  },
  history: {
    list: () => ipcRenderer.invoke('history:list'),
    removeEntry: (id) => ipcRenderer.invoke('history:removeEntry', id),
    removeRange: (fromIso, toIso) => ipcRenderer.invoke('history:removeRange', fromIso, toIso),
    clear: () => ipcRenderer.invoke('history:clear')
  },
  bookmarks: {
    get: () => ipcRenderer.invoke('bookmarks:get'),
    add: (url, title, folderId) => ipcRenderer.invoke('bookmarks:add', url, title, folderId),
    remove: (id) => ipcRenderer.invoke('bookmarks:remove', id),
    rename: (id, title) => ipcRenderer.invoke('bookmarks:rename', id, title),
    createFolder: (name) => ipcRenderer.invoke('bookmarks:createFolder', name),
    renameFolder: (id, name) => ipcRenderer.invoke('bookmarks:renameFolder', id, name),
    removeFolder: (id) => ipcRenderer.invoke('bookmarks:removeFolder', id)
  },
  downloads: {
    list: () => ipcRenderer.invoke('downloads:list'),
    pause: (id) => ipcRenderer.invoke('downloads:pause', id),
    resume: (id) => ipcRenderer.invoke('downloads:resume', id),
    cancel: (id) => ipcRenderer.invoke('downloads:cancel', id),
    remove: (id) => ipcRenderer.invoke('downloads:remove', id),
    openFile: (id) => ipcRenderer.invoke('downloads:openFile', id),
    showInFolder: (id) => ipcRenderer.invoke('downloads:showInFolder', id),
    onUpdated: (cb) => {
      const listener = (_: unknown, items: DownloadItemInfo[]): void => cb(items)
      ipcRenderer.on('downloads:updated', listener)
      return () => ipcRenderer.removeListener('downloads:updated', listener)
    }
  },
  shortcuts: {
    onTrigger: (cb) => {
      const listener = (_: unknown, action: string): void => cb(action)
      ipcRenderer.on('shortcut:trigger', listener)
      return () => ipcRenderer.removeListener('shortcut:trigger', listener)
    }
  },
  updater: {
    check: () => ipcRenderer.invoke('updater:check'),
    quitAndInstall: () => ipcRenderer.invoke('updater:quitAndInstall'),
    onStatus: (cb) => {
      const listener = (_: unknown, status: UpdaterStatus): void => cb(status)
      ipcRenderer.on('updater:status', listener)
      return () => ipcRenderer.removeListener('updater:status', listener)
    }
  }
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('nexus', nexusApi)
} else {
  // @ts-expect-error - fallback only relevant if sandbox/contextIsolation is misconfigured
  window.nexus = nexusApi
}
