import { AnimatePresence, motion } from 'framer-motion'
import type { TabState } from '@shared/types/tabs'
import { useContextMenuStore } from '../../state/contextMenuStore'
import { tabVariants } from '../../motion/variants'
import { transitionFast } from '../../motion/transitions'

interface Props {
  tabs: TabState[]
  activeTabId: string | null
}

export function TabBar({ tabs, activeTabId }: Props) {
  const openContextMenu = useContextMenuStore((s) => s.open)
  const sorted = [...tabs].sort((a, b) => Number(b.pinned) - Number(a.pinned))

  return (
    <div className="tabbar">
      <AnimatePresence initial={false}>
        {sorted.map((tab) => (
          <motion.div
            key={tab.id}
            layout
            {...tabVariants}
            className={`tabbar__tab${tab.id === activeTabId ? ' tabbar__tab--active' : ''}${tab.pinned ? ' tabbar__tab--pinned' : ''}`}
            onClick={() => window.nexus.tabs.switchTo(tab.id)}
            onContextMenu={(e) => {
              e.preventDefault()
              openContextMenu(e.clientX, e.clientY, [
                {
                  label: tab.pinned ? 'Désépingler' : 'Épingler',
                  onClick: () => window.nexus.tabs.pin(tab.id, !tab.pinned)
                },
                { label: 'Dupliquer', onClick: () => window.nexus.tabs.duplicate(tab.id) },
                { label: "Rouvrir le dernier onglet fermé", onClick: () => window.nexus.tabs.reopenLastClosed() },
                { label: "Fermer l'onglet", onClick: () => window.nexus.tabs.close(tab.id) }
              ])
            }}
          >
            {!tab.pinned && (
              <span className="tabbar__title">{tab.isLoading ? 'Chargement…' : tab.title}</span>
            )}
            <button
              type="button"
              className="tabbar__icon-btn"
              aria-label={tab.pinned ? 'Désépingler' : 'Épingler'}
              title={tab.pinned ? 'Désépingler' : 'Épingler'}
              onClick={(e) => {
                e.stopPropagation()
                window.nexus.tabs.pin(tab.id, !tab.pinned)
              }}
            >
              📌
            </button>
            {!tab.pinned && (
              <button
                type="button"
                className="tabbar__icon-btn"
                aria-label="Dupliquer l'onglet"
                title="Dupliquer l'onglet"
                onClick={(e) => {
                  e.stopPropagation()
                  window.nexus.tabs.duplicate(tab.id)
                }}
              >
                ⧉
              </button>
            )}
            <button
              type="button"
              className="tabbar__close"
              aria-label="Fermer l'onglet"
              onClick={(e) => {
                e.stopPropagation()
                window.nexus.tabs.close(tab.id)
              }}
            >
              ×
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
      <motion.button
        type="button"
        className="tabbar__new"
        aria-label="Nouvel onglet"
        whileTap={{ scale: 0.9 }}
        transition={transitionFast}
        onClick={() => window.nexus.tabs.create()}
      >
        +
      </motion.button>
    </div>
  )
}
