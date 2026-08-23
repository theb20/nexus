import { create } from 'zustand'
import type { TabsSnapshot } from '@shared/types/tabs'

interface TabsStoreState extends TabsSnapshot {
  setSnapshot: (snapshot: TabsSnapshot) => void
}

export const useTabsStore = create<TabsStoreState>((set) => ({
  tabs: [],
  activeTabId: null,
  setSnapshot: (snapshot) => set(snapshot)
}))
