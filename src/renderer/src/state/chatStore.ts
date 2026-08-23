import { create } from 'zustand'
import type { ChatMessage } from '@shared/types/llm'

// Renderer-only display model: interleaves normal chat bubbles with
// lightweight "the assistant just did X" action markers. Only the
// 'message' entries are sent back to the LLM as conversation history -
// action markers are a UI affordance, not part of the API-facing turn.
export type DisplayEntry =
  | { kind: 'message'; role: 'user' | 'assistant'; content: string }
  | { kind: 'action'; label: string }

interface ChatStoreState {
  entries: DisplayEntry[]
  isStreaming: boolean
  error: string | null
  send: (text: string) => Promise<void>
}

function toApiHistory(entries: DisplayEntry[]): ChatMessage[] {
  return entries
    .filter((e): e is Extract<DisplayEntry, { kind: 'message' }> => e.kind === 'message')
    .map((e) => ({ role: e.role, content: e.content }))
}

export const useChatStore = create<ChatStoreState>((set, get) => ({
  entries: [],
  isStreaming: false,
  error: null,

  send: async (text: string) => {
    const userEntry: DisplayEntry = { kind: 'message', role: 'user', content: text }
    set((s) => ({
      entries: [...s.entries, userEntry, { kind: 'message', role: 'assistant', content: '' }],
      isStreaming: true,
      error: null
    }))

    // History to send excludes the empty assistant placeholder we just added.
    const history = toApiHistory(get().entries.slice(0, -1))

    try {
      await window.nexus.llm.chat(
        history,
        (chunk) => {
          set((s) => {
            const entries = [...s.entries]
            const last = entries[entries.length - 1]
            if (last?.kind === 'message') {
              entries[entries.length - 1] = { ...last, content: last.content + chunk }
            }
            return { entries }
          })
        },
        (label) => {
          set((s) => ({
            entries: [...s.entries, { kind: 'action', label }, { kind: 'message', role: 'assistant', content: '' }]
          }))
        }
      )
    } catch (err) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isStreaming: false })
    }
  }
}))
