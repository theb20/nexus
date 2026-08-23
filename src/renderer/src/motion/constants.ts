// Duration tokens (ms → seconds for Framer Motion, which takes seconds).
export const DURATION = {
  instant: 0.08,
  fast: 0.12,
  normal: 0.18,
  medium: 0.24,
  slow: 0.32
} as const

// Standard easing curves. `spring` isn't a cubic-bezier - pass it as its
// own `type: 'spring'` transition (see transitions.ts) rather than an
// ease array.
export const EASE = {
  out: [0.16, 1, 0.3, 1],
  in: [0.7, 0, 0.84, 0],
  inOut: [0.65, 0, 0.35, 1]
} as const

export const SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32
}
