export type ActionStatus = 'success' | 'error' | 'partial'

export interface ActionLogEntry {
  timestamp: string
  tool: string
  input: Record<string, unknown>
  status: ActionStatus
  summary: string
}

const MAX_ENTRIES = 200
let entries: ActionLogEntry[] = []

export const actionLog = {
  record(tool: string, input: Record<string, unknown>, status: ActionStatus, summary: string): void {
    entries.push({ timestamp: new Date().toISOString(), tool, input, status, summary })
    if (entries.length > MAX_ENTRIES) entries = entries.slice(-MAX_ENTRIES)
  },

  recent(limit = 20): ActionLogEntry[] {
    return entries.slice(-limit)
  }
}
