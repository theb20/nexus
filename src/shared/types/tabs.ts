export interface TabState {
  id: string
  url: string
  title: string
  isLoading: boolean
  canGoBack: boolean
  canGoForward: boolean
  pinned: boolean
}

export interface TabsSnapshot {
  tabs: TabState[]
  activeTabId: string | null
}

export interface ContentBounds {
  x: number
  y: number
  width: number
  height: number
}
