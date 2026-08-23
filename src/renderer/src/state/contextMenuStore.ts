import { create } from 'zustand'

export interface ContextMenuItem {
  label: string
  onClick: () => void
  disabled?: boolean
}

interface ContextMenuState {
  x: number
  y: number
  items: ContextMenuItem[]
}

interface ContextMenuStoreState {
  state: ContextMenuState | null
  open: (x: number, y: number, items: ContextMenuItem[]) => void
  close: () => void
}

export const useContextMenuStore = create<ContextMenuStoreState>((set) => ({
  state: null,
  open: (x, y, items) => set({ state: { x, y, items } }),
  close: () => set({ state: null })
}))
