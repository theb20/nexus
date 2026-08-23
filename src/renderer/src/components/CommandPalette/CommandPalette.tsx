import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useCommandPaletteStore } from '../../state/commandPaletteStore'
import { overlayVariants, modalVariants } from '../../motion/variants'

export interface Command {
  id: string
  label: string
  run: () => void
}

interface Props {
  commands: Command[]
}

export function CommandPalette({ commands }: Props) {
  const isOpen = useCommandPaletteStore((s) => s.isOpen)
  const close = useCommandPaletteStore((s) => s.close)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setActiveIndex(0)
    }
  }, [isOpen])

  const filtered = useMemo(
    () => commands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase())),
    [commands, query]
  )

  const runActive = (): void => {
    const command = filtered[activeIndex]
    if (command) {
      command.run()
      close()
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Escape') {
      close()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      runActive()
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          {...overlayVariants}
          className="commandpalette__overlay"
          onClick={close}
        >
          <motion.div
            {...modalVariants}
            className="commandpalette"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              autoFocus
              className="commandpalette__input"
              placeholder="Tapez une commande…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={onKeyDown}
            />
            <div className="commandpalette__list">
              {filtered.map((command, i) => (
                <div
                  key={command.id}
                  className={`commandpalette__item${i === activeIndex ? ' commandpalette__item--active' : ''}`}
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={runActive}
                >
                  {command.label}
                </div>
              ))}
              {filtered.length === 0 && (
                <div className="commandpalette__empty">Aucune commande trouvée.</div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
