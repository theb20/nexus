import type { TabsSnapshot, ContentBounds } from './tabs'
import type { ChatMessage } from './llm'
import type { LlmProviderId, SettingsSnapshot, TestConnectionResult } from './settings'
import type { ElementStatus, ExtractedPage, FieldApplyResult, FieldSuggestion } from './pageModel'
import type { ProfileContext, ContactInfo, ExperienceEntry, EducationEntry } from './profile'
import type { SubmitAttempt } from './submit'
import type { HistoryEntry } from './history'
import type { BookmarksSnapshot } from './bookmarks'
import type { DownloadItemInfo } from './downloads'
import type { UpdaterStatus } from './updater'

// Shared contract for the API exposed on window.nexus by preload/chrome.ts.
// Imported by both the main process (to keep handlers honest) and the
// renderer (for typing window.nexus). No runtime dependency on
// electron/node - types only.
export interface NexusApi {
  ping: () => Promise<string>
  tabs: {
    create: (url?: string) => Promise<string>
    close: (id: string) => Promise<void>
    switchTo: (id: string) => Promise<void>
    navigate: (id: string, url: string) => Promise<void>
    goBack: (id: string) => Promise<void>
    goForward: (id: string) => Promise<void>
    reload: (id: string) => Promise<void>
    duplicate: (id: string) => Promise<string | null>
    reopenLastClosed: () => Promise<string | null>
    pin: (id: string, pinned: boolean) => Promise<void>
    reportContentBounds: (bounds: ContentBounds) => void
    onUpdated: (cb: (snapshot: TabsSnapshot) => void) => () => void
  }
  llm: {
    chat: (
      messages: ChatMessage[],
      onChunk: (text: string) => void,
      onAction: (label: string) => void
    ) => Promise<void>
    suggestFields: (page: ExtractedPage) => Promise<FieldSuggestion[]>
  }
  settings: {
    getSnapshot: () => Promise<SettingsSnapshot>
    setApiKey: (provider: LlmProviderId, key: string) => Promise<SettingsSnapshot>
    setActiveProvider: (provider: LlmProviderId) => Promise<SettingsSnapshot>
    testConnection: (provider: LlmProviderId) => Promise<TestConnectionResult>
  }
  page: {
    extractActiveTab: () => Promise<ExtractedPage>
    fillActiveTab: (suggestions: FieldSuggestion[]) => Promise<FieldApplyResult[]>
    clickActiveTab: (elementId: string) => Promise<{ ok: boolean; sensitive: boolean }>
    waitForLoad: (timeoutMs?: number) => Promise<void>
    interactWithElement: (elementId: string, action: 'dblclick' | 'hover' | 'scroll') => Promise<boolean>
    getElementStatus: (elementId: string) => Promise<ElementStatus>
    findInPage: (text: string) => Promise<void>
    stopFindInPage: () => Promise<void>
    onFindResult: (cb: (result: { activeMatchOrdinal: number; matches: number }) => void) => () => void
    zoomIn: () => Promise<number>
    zoomOut: () => Promise<number>
    zoomReset: () => Promise<number>
  }
  profile: {
    get: () => Promise<ProfileContext>
    setContact: (contact: ContactInfo) => Promise<ProfileContext>
    setExperience: (experience: ExperienceEntry[]) => Promise<ProfileContext>
    setEducation: (education: EducationEntry[]) => Promise<ProfileContext>
    setSkills: (skills: string[]) => Promise<ProfileContext>
    setFreeTextNotes: (notes: string) => Promise<ProfileContext>
    setCvText: (rawText: string) => Promise<ProfileContext>
    clearCv: () => Promise<ProfileContext>
    uploadCv: () => Promise<{ profile: ProfileContext; autoFillError: string | null }>
  }
  submit: {
    onAttempt: (cb: (attempt: SubmitAttempt) => void) => () => void
    confirm: (tabId: string, requestId: string) => void
    cancel: (tabId: string, requestId: string) => void
  }
  history: {
    list: () => Promise<HistoryEntry[]>
    removeEntry: (id: string) => Promise<HistoryEntry[]>
    removeRange: (fromIso: string, toIso: string) => Promise<HistoryEntry[]>
    clear: () => Promise<HistoryEntry[]>
  }
  bookmarks: {
    get: () => Promise<BookmarksSnapshot>
    add: (url: string, title: string, folderId: string | null) => Promise<BookmarksSnapshot>
    remove: (id: string) => Promise<BookmarksSnapshot>
    rename: (id: string, title: string) => Promise<BookmarksSnapshot>
    createFolder: (name: string) => Promise<BookmarksSnapshot>
    renameFolder: (id: string, name: string) => Promise<BookmarksSnapshot>
    removeFolder: (id: string) => Promise<BookmarksSnapshot>
  }
  downloads: {
    list: () => Promise<DownloadItemInfo[]>
    pause: (id: string) => Promise<void>
    resume: (id: string) => Promise<void>
    cancel: (id: string) => Promise<void>
    remove: (id: string) => Promise<void>
    openFile: (id: string) => Promise<void>
    showInFolder: (id: string) => Promise<void>
    onUpdated: (cb: (items: DownloadItemInfo[]) => void) => () => void
  }
  shortcuts: {
    onTrigger: (cb: (action: string) => void) => () => void
  }
  updater: {
    check: () => Promise<void>
    quitAndInstall: () => Promise<void>
    onStatus: (cb: (status: UpdaterStatus) => void) => () => void
  }
}
