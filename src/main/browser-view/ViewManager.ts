import { BrowserWindow, WebContentsView, clipboard, ipcMain, type IpcMainEvent } from 'electron'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { TabState, TabsSnapshot, ContentBounds } from '@shared/types/tabs'
import type {
  ElementStatus,
  ExtractedPage,
  FieldApplyResult,
  FieldSuggestion
} from '@shared/types/pageModel'
import type { SubmitAttempt } from '@shared/types/submit'
import { historyStore } from '../storage/historyStore'

const DEFAULT_URL = 'https://www.google.com'
const ACTION_TIMEOUT_MS = 5000
const MAX_CLOSED_STACK = 20

interface Tab {
  id: string
  view: WebContentsView
  pinned: boolean
}

interface ClickResult {
  ok: boolean
  sensitive: boolean
}

type InteractionAction = 'dblclick' | 'hover' | 'scroll'

export class ViewManager {
  private tabs: Tab[] = []
  private activeTabId: string | null = null
  private bounds: ContentBounds = { x: 0, y: 0, width: 0, height: 0 }
  private nextId = 1
  private closedStack: string[] = []

  private readonly pendingExtractions = new Map<string, (page: ExtractedPage) => void>()
  private readonly pendingFills = new Map<string, (results: FieldApplyResult[]) => void>()
  private readonly pendingClicks = new Map<string, (result: ClickResult) => void>()
  private readonly pendingInteractions = new Map<string, (ok: boolean) => void>()
  private readonly pendingElementStatuses = new Map<string, (status: ElementStatus) => void>()

  private readonly onPageExtracted = (
    _event: IpcMainEvent,
    payload: { requestId: string; page: ExtractedPage }
  ): void => this.resolvePending(this.pendingExtractions, payload.requestId, payload.page)

  private readonly onPageFilled = (
    _event: IpcMainEvent,
    payload: { requestId: string; results: FieldApplyResult[] }
  ): void => this.resolvePending(this.pendingFills, payload.requestId, payload.results)

  private readonly onPageClicked = (
    _event: IpcMainEvent,
    payload: { requestId: string; ok: boolean; sensitive: boolean }
  ): void =>
    this.resolvePending(this.pendingClicks, payload.requestId, {
      ok: payload.ok,
      sensitive: payload.sensitive
    })

  private readonly onPageInteracted = (
    _event: IpcMainEvent,
    payload: { requestId: string; ok: boolean }
  ): void => this.resolvePending(this.pendingInteractions, payload.requestId, payload.ok)

  private readonly onElementStatusResult = (
    _event: IpcMainEvent,
    payload: { requestId: string; status: ElementStatus }
  ): void => this.resolvePending(this.pendingElementStatuses, payload.requestId, payload.status)

  private readonly onSubmitAttempt = (
    event: IpcMainEvent,
    payload: { requestId: string; label: string; url: string }
  ): void => {
    const tab = this.tabs.find((t) => t.view.webContents === event.sender)
    if (!tab) return
    const attempt: SubmitAttempt = { tabId: tab.id, ...payload }
    this.win.webContents.send('submit:attemptDetected', attempt)
  }

  constructor(
    private readonly win: BrowserWindow,
    private readonly onChange: (snapshot: TabsSnapshot) => void
  ) {
    ipcMain.on('page:extracted', this.onPageExtracted)
    ipcMain.on('page:filled', this.onPageFilled)
    ipcMain.on('page:clicked', this.onPageClicked)
    ipcMain.on('page:interacted', this.onPageInteracted)
    ipcMain.on('page:elementStatusResult', this.onElementStatusResult)
    ipcMain.on('submit:attemptDetected', this.onSubmitAttempt)
  }

  createTab(url = DEFAULT_URL): string {
    const id = String(this.nextId++)
    const view = new WebContentsView({
      webPreferences: {
        preload: join(__dirname, '../preload/webview.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })

    this.win.contentView.addChildView(view)
    view.setVisible(false)

    const wc = view.webContents
    const emit = (): void => this.emitSnapshot()
    wc.on('did-start-loading', emit)
    wc.on('did-stop-loading', emit)
    wc.on('did-navigate-in-page', emit)
    wc.on('did-navigate', () => {
      historyStore.record(wc.getURL(), wc.getTitle())
      emit()
    })
    wc.on('page-title-updated', (_e, title) => {
      historyStore.updateLatestTitle(wc.getURL(), title)
      emit()
    })
    wc.on('found-in-page', (_e, result) => {
      this.win.webContents.send('page:findResult', {
        activeMatchOrdinal: result.activeMatchOrdinal,
        matches: result.matches
      })
    })

    wc.loadURL(normalizeUrl(url))

    this.tabs.push({ id, view, pinned: false })
    this.switchTo(id)
    return id
  }

  duplicateTab(id: string): string | null {
    const tab = this.findTab(id)
    if (!tab) return null
    return this.createTab(tab.view.webContents.getURL())
  }

  reopenLastClosed(): string | null {
    const url = this.closedStack.pop()
    return url ? this.createTab(url) : null
  }

  pinTab(id: string, pinned: boolean): void {
    const tab = this.findTab(id)
    if (!tab) return
    tab.pinned = pinned
    this.emitSnapshot()
  }

  closeTab(id: string): void {
    const idx = this.tabs.findIndex((t) => t.id === id)
    if (idx === -1) return

    const [tab] = this.tabs.splice(idx, 1)
    const url = tab.view.webContents.getURL()
    if (url) {
      this.closedStack.push(url)
      if (this.closedStack.length > MAX_CLOSED_STACK) this.closedStack.shift()
    }
    this.win.contentView.removeChildView(tab.view)
    tab.view.webContents.close()

    if (this.activeTabId === id) {
      const next = this.tabs[idx] ?? this.tabs[idx - 1]
      this.activeTabId = next ? next.id : null
      this.applyVisibility()
    }

    this.emitSnapshot()
  }

  switchTo(id: string): void {
    if (!this.tabs.some((t) => t.id === id)) return
    this.activeTabId = id
    this.applyVisibility()
    this.emitSnapshot()
  }

  navigate(id: string, url: string): void {
    this.findTab(id)?.view.webContents.loadURL(normalizeUrl(url))
  }

  goBack(id: string): void {
    const history = this.findTab(id)?.view.webContents.navigationHistory
    if (history?.canGoBack()) history.goBack()
  }

  goForward(id: string): void {
    const history = this.findTab(id)?.view.webContents.navigationHistory
    if (history?.canGoForward()) history.goForward()
  }

  reload(id: string): void {
    this.findTab(id)?.view.webContents.reload()
  }

  setContentBounds(bounds: ContentBounds): void {
    this.bounds = bounds
    this.applyVisibility()
  }

  // Not every fillable-looking surface is a real DOM form element - e.g.
  // Google Sheets renders its grid as custom-positioned divs with no
  // per-cell <input>, so our data-nexus-id tagging in webview.ts never
  // sees a "field" there. Whatever currently has focus/selection in the
  // page can still receive a genuine OS-level paste, though, so this
  // works regardless of the target's DOM shape - the caller is
  // responsible for having already selected the right spot (click it, or
  // navigate to it, e.g. via a sheet's cell reference box).
  pasteIntoActiveTab(text: string): void {
    const wc = this.requireActiveTab().view.webContents
    clipboard.writeText(text)
    // sendInputEvent is documented to require the containing BrowserWindow
    // to be focused - defensive, since a real user's window normally
    // already has focus while they're interacting with the app. The
    // specific child WebContentsView also needs to be the focused view
    // within the window (separate from window-level OS focus), otherwise
    // input events don't reach the tab's own document.
    this.win.focus()
    wc.focus()
    const modifier = process.platform === 'darwin' ? 'meta' : 'control'
    const modifierKeyCode = process.platform === 'darwin' ? 'Meta' : 'Control'
    wc.sendInputEvent({ type: 'rawKeyDown', keyCode: modifierKeyCode, modifiers: [modifier] })
    wc.sendInputEvent({ type: 'rawKeyDown', keyCode: 'v', modifiers: [modifier] })
    wc.sendInputEvent({ type: 'keyUp', keyCode: 'v', modifiers: [modifier] })
    wc.sendInputEvent({ type: 'keyUp', keyCode: modifierKeyCode })
  }

  findInPage(text: string): void {
    this.requireActiveTab().view.webContents.findInPage(text)
  }

  stopFindInPage(): void {
    this.requireActiveTab().view.webContents.stopFindInPage('clearSelection')
  }

  setZoom(delta: number): number {
    const wc = this.requireActiveTab().view.webContents
    const level = Math.max(-4, Math.min(6, wc.zoomLevel + delta))
    wc.zoomLevel = level
    return level
  }

  resetZoom(): number {
    const wc = this.requireActiveTab().view.webContents
    wc.zoomLevel = 0
    return 0
  }

  async waitForLoad(timeoutMs = ACTION_TIMEOUT_MS): Promise<void> {
    const tab = this.requireActiveTab()
    const wc = tab.view.webContents
    const start = Date.now()
    while (wc.isLoading() && Date.now() - start < timeoutMs) {
      await sleep(100)
    }
    // Brief grace period for SPA hydration after the network-level load
    // finishes - `isLoading()` alone often returns before React/Angular
    // apps have finished their first render pass.
    await sleep(300)
  }

  async extractActiveTab(): Promise<ExtractedPage> {
    const tab = this.requireActiveTab()
    return this.awaitResponse(this.pendingExtractions, (requestId) => {
      tab.view.webContents.send('page:extract', { requestId })
    }, "Délai dépassé lors de l'extraction de la page.")
  }

  async fillActiveTab(suggestions: FieldSuggestion[]): Promise<FieldApplyResult[]> {
    const tab = this.requireActiveTab()
    return this.awaitResponse(this.pendingFills, (requestId) => {
      tab.view.webContents.send('page:fill', { requestId, suggestions })
    }, 'Délai dépassé lors du remplissage des champs.')
  }

  async clickInActiveTab(elementId: string): Promise<ClickResult> {
    const tab = this.requireActiveTab()
    return this.awaitResponse(this.pendingClicks, (requestId) => {
      tab.view.webContents.send('page:click', { requestId, elementId })
    }, 'Délai dépassé lors du clic.')
  }

  async interactWithElement(elementId: string, action: InteractionAction): Promise<boolean> {
    const tab = this.requireActiveTab()
    return this.awaitResponse(this.pendingInteractions, (requestId) => {
      tab.view.webContents.send('page:interact', { requestId, elementId, action })
    }, "Délai dépassé lors de l'interaction.")
  }

  async getElementStatus(elementId: string): Promise<ElementStatus> {
    const tab = this.requireActiveTab()
    return this.awaitResponse(this.pendingElementStatuses, (requestId) => {
      tab.view.webContents.send('page:elementStatus', { requestId, elementId })
    }, "Délai dépassé lors de la vérification de l'élément.")
  }

  getActiveTabId(): string | null {
    return this.activeTabId
  }

  getSnapshot(): TabsSnapshot {
    return this.buildSnapshot()
  }

  confirmSubmit(tabId: string, requestId: string): void {
    this.findTab(tabId)?.view.webContents.send('submit:confirmed', { requestId })
  }

  cancelSubmit(tabId: string, requestId: string): void {
    this.findTab(tabId)?.view.webContents.send('submit:cancelled', { requestId })
  }

  dispose(): void {
    ipcMain.removeListener('page:extracted', this.onPageExtracted)
    ipcMain.removeListener('page:filled', this.onPageFilled)
    ipcMain.removeListener('page:clicked', this.onPageClicked)
    ipcMain.removeListener('page:interacted', this.onPageInteracted)
    ipcMain.removeListener('page:elementStatusResult', this.onElementStatusResult)
    ipcMain.removeListener('submit:attemptDetected', this.onSubmitAttempt)

    // Called from the window's 'closed' event, which fires AFTER the
    // window and its child views are already torn down by Electron - at
    // that point there is nothing left to detach/close, and touching
    // `this.win` throws "Object has been destroyed". Only attempt manual
    // cleanup when the window is still alive (e.g. dispose() called for
    // some other reason before close).
    if (!this.win.isDestroyed()) {
      for (const tab of this.tabs) {
        if (!tab.view.webContents.isDestroyed()) {
          this.win.contentView.removeChildView(tab.view)
          tab.view.webContents.close()
        }
      }
    }
    this.tabs = []
  }

  private requireActiveTab(): Tab {
    const tab = this.activeTabId ? this.findTab(this.activeTabId) : undefined
    if (!tab) throw new Error('Aucun onglet actif.')
    return tab
  }

  private resolvePending<T>(pending: Map<string, (value: T) => void>, requestId: string, value: T): void {
    const resolve = pending.get(requestId)
    if (resolve) {
      resolve(value)
      pending.delete(requestId)
    }
  }

  private awaitResponse<T>(
    pending: Map<string, (value: T) => void>,
    send: (requestId: string) => void,
    timeoutMessage: string
  ): Promise<T> {
    const requestId = randomUUID()
    return new Promise<T>((resolve, reject) => {
      const timeout = setTimeout(() => {
        pending.delete(requestId)
        reject(new Error(timeoutMessage))
      }, ACTION_TIMEOUT_MS)
      pending.set(requestId, (value) => {
        clearTimeout(timeout)
        resolve(value)
      })
      send(requestId)
    })
  }

  private applyVisibility(): void {
    for (const tab of this.tabs) {
      const active = tab.id === this.activeTabId
      tab.view.setVisible(active)
      if (active) tab.view.setBounds(this.bounds)
    }
  }

  private findTab(id: string): Tab | undefined {
    return this.tabs.find((t) => t.id === id)
  }

  private emitSnapshot(): void {
    this.onChange(this.buildSnapshot())
  }

  private buildSnapshot(): TabsSnapshot {
    const tabs: TabState[] = this.tabs.map((t) => {
      const wc = t.view.webContents
      return {
        id: t.id,
        url: wc.getURL(),
        title: wc.getTitle() || 'Nouvel onglet',
        isLoading: wc.isLoading(),
        canGoBack: wc.navigationHistory.canGoBack(),
        canGoForward: wc.navigationHistory.canGoForward(),
        pinned: t.pinned
      }
    })
    return { tabs, activeTabId: this.activeTabId }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function normalizeUrl(input: string): string {
  const trimmed = input.trim()
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return trimmed
  if (/^(data|blob|about|mailto):/i.test(trimmed)) return trimmed
  if (/^localhost(:\d+)?(\/|$)/i.test(trimmed) || /^\d{1,3}(\.\d{1,3}){3}/.test(trimmed)) {
    return `http://${trimmed}`
  }
  if (/^[^\s]+\.[^\s]{2,}$/.test(trimmed)) {
    return `https://${trimmed}`
  }
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`
}
