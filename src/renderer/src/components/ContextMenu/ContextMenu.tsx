import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useContextMenuStore } from '../../state/contextMenuStore'
import { popoverVariants } from '../../motion/variants'

const MENU_WIDTH = 200

export function ContextMenu() {
  const state = useContextMenuStore((s) => s.state)
  const close = useContextMenuStore((s) => s.close)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!state) return
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close()
    }
    const onClickOutside = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onClickOutside)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onClickOutside)
    }
  }, [state, close])

  if (!state) return null

  // Keep the menu within the window instead of overflowing past the edge.
  const left = Math.min(state.x, window.innerWidth - MENU_WIDTH - 8)
  const top = Math.min(state.y, window.innerHeight - state.items.length * 32 - 16)

  return (
    <AnimatePresence>
      <motion.div
        ref={ref}
        {...popoverVariants}
        className="contextmenu"
        style={{ left, top, width: MENU_WIDTH }}
      >
        {state.items.map((item, i) => (
          <button
            key={i}
            type="button"
            className="contextmenu__item"
            disabled={item.disabled}
            onClick={() => {
              item.onClick()
              close()
            }}
          >
            {item.label}
          </button>
        ))}
      </motion.div>
    </AnimatePresence>
  )
}
