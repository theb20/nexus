import { create } from 'zustand'

export type ToastVariant = 'info' | 'success' | 'error'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface Toast {
  id: string
  message: string
  variant: ToastVariant
  action?: ToastAction
}

interface PushOptions {
  durationMs?: number
  action?: ToastAction
}

interface ToastStoreState {
  toasts: Toast[]
  push: (message: string, variant?: ToastVariant, options?: PushOptions) => void
  dismiss: (id: string) => void
}

const DEFAULT_DURATION_MS = 4000

export const useToastStore = create<ToastStoreState>((set, get) => ({
  toasts: [],

  push: (message, variant = 'info', options = {}) => {
    const id = crypto.randomUUID()
    set((s) => ({ toasts: [...s.toasts, { id, message, variant, action: options.action }] }))
    // A toast offering an action (e.g. "Redémarrer") stays until the user
    // acts on it or dismisses it manually - auto-clearing it would hide the
    // one thing the user needed to click.
    if (!options.action) {
      const durationMs = options.durationMs ?? DEFAULT_DURATION_MS
      setTimeout(() => get().dismiss(id), durationMs)
    }
  },

  dismiss: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
  }
}))
