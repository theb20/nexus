import type { ViewManager } from './ViewManager'

// M1 is single-window: IPC handlers reach the current window's ViewManager
// through this small registry rather than threading it through every call.
let current: ViewManager | null = null

export function setActiveViewManager(vm: ViewManager | null): void {
  current = vm
}

export function getActiveViewManager(): ViewManager {
  if (!current) throw new Error('No active ViewManager - is a window open?')
  return current
}
