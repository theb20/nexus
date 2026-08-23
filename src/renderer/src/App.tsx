import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TabBar } from './components/BrowserChrome/TabBar'
import { AddressBar } from './components/BrowserChrome/AddressBar'
import { NavControls } from './components/BrowserChrome/NavControls'
import { FindBar } from './components/BrowserChrome/FindBar'
import { ChatPanel } from './components/SidePanel/ChatPanel'
import { FieldsPanel } from './components/SidePanel/FieldsPanel'
import { HistoryPanel } from './components/SidePanel/HistoryPanel'
import { BookmarksPanel } from './components/SidePanel/BookmarksPanel'
import { DownloadsPanel } from './components/SidePanel/DownloadsPanel'
import { ProfileScreen } from './components/Settings/ProfileScreen'
import { SettingsScreen } from './components/Settings/SettingsScreen'
import { SubmitConfirmDialog } from './components/SidePanel/SubmitConfirmDialog'
import { ToastStack } from './components/Toast/ToastStack'
import { ContextMenu } from './components/ContextMenu/ContextMenu'
import { CommandPalette, type Command } from './components/CommandPalette/CommandPalette'
import { useTabsStore } from './state/tabsStore'
import { useCommandPaletteStore } from './state/commandPaletteStore'
import { useToastStore } from './state/toastStore'
import { fadeVariants } from './motion/variants'
import type { SubmitAttempt } from '@shared/types/submit'

type PanelView = 'chat' | 'fields' | 'profile' | 'settings' | 'history' | 'bookmarks' | 'downloads'

const PANEL_TABS: { id: PanelView; label: string }[] = [
  { id: 'chat', label: 'Chat' },
  { id: 'fields', label: 'Champs' },
  { id: 'profile', label: 'Profil' },
  { id: 'history', label: 'Historique' },
  { id: 'bookmarks', label: 'Favoris' },
  { id: 'downloads', label: 'Téléchargements' },
  { id: 'settings', label: 'Paramètres' }
]

function App() {
  const [panelView, setPanelView] = useState<PanelView>('chat')
  const [pendingSubmit, setPendingSubmit] = useState<SubmitAttempt | null>(null)
  const [findBarOpen, setFindBarOpen] = useState(false)
  const tabs = useTabsStore((s) => s.tabs)
  const activeTabId = useTabsStore((s) => s.activeTabId)
  const setSnapshot = useTabsStore((s) => s.setSnapshot)
  const openCommandPalette = useCommandPaletteStore((s) => s.open)
  const pushToast = useToastStore((s) => s.push)
  const gutterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    return window.nexus.tabs.onUpdated(setSnapshot)
  }, [setSnapshot])

  useEffect(() => {
    return window.nexus.submit.onAttempt(setPendingSubmit)
  }, [])

  useEffect(() => {
    return window.nexus.updater.onStatus((status) => {
      switch (status.state) {
        case 'available':
          pushToast(`Mise à jour ${status.version} disponible, téléchargement…`)
          break
        case 'not-available':
          pushToast('Nexus est déjà à jour', 'success')
          break
        case 'downloaded':
          pushToast(`Mise à jour ${status.version} prête`, 'success', {
            action: { label: 'Redémarrer', onClick: () => window.nexus.updater.quitAndInstall() }
          })
          break
        case 'error':
          pushToast(`Échec de la mise à jour : ${status.message}`, 'error')
          break
        case 'unsupported':
          pushToast(
            'La mise à jour automatique n\'est pas disponible sur macOS pour le moment : téléchargez la nouvelle version manuellement.'
          )
          break
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Centralized so both the OS-level keyboard shortcuts (menu.ts, via
  // 'shortcut:trigger') and the command palette drive the exact same
  // actions instead of duplicating this logic in two places.
  const runAction = (action: string): void => {
    switch (action) {
      case 'newTab':
        window.nexus.tabs.create()
        break
      case 'closeTab':
        if (activeTabId) window.nexus.tabs.close(activeTabId)
        break
      case 'reopenTab':
        window.nexus.tabs.reopenLastClosed()
        break
      case 'focusAddressBar':
        document.getElementById('nexus-address-input')?.focus()
        break
      case 'bookmarkPage': {
        const tab = tabs.find((t) => t.id === activeTabId)
        if (tab) {
          window.nexus.bookmarks.add(tab.url, tab.title, null)
          pushToast('Ajouté aux favoris', 'success')
        }
        setPanelView('bookmarks')
        break
      }
      case 'openHistory':
        setPanelView('history')
        break
      case 'openDownloads':
        setPanelView('downloads')
        break
      case 'findInPage':
        setFindBarOpen(true)
        break
      case 'reload':
        if (activeTabId) window.nexus.tabs.reload(activeTabId)
        break
      case 'openCommandPalette':
        openCommandPalette()
        break
      case 'openSettings':
        setPanelView('settings')
        break
      case 'openProfile':
        setPanelView('profile')
        break
      case 'openChat':
        setPanelView('chat')
        break
      case 'checkForUpdates':
        window.nexus.updater.check()
        break
    }
  }

  useEffect(() => {
    return window.nexus.shortcuts.onTrigger(runAction)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTabId, tabs])

  useEffect(() => {
    const el = gutterRef.current
    if (!el) return

    const report = (): void => {
      const rect = el.getBoundingClientRect()
      window.nexus.tabs.reportContentBounds({
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      })
    }

    report()
    const observer = new ResizeObserver(report)
    observer.observe(el)
    window.addEventListener('resize', report)

    return () => {
      observer.disconnect()
      window.removeEventListener('resize', report)
    }
  }, [])

  const commands: Command[] = useMemo(
    () => [
      { id: 'newTab', label: 'Nouvel onglet', run: () => runAction('newTab') },
      { id: 'closeTab', label: "Fermer l'onglet", run: () => runAction('closeTab') },
      { id: 'reopenTab', label: "Rouvrir l'onglet fermé", run: () => runAction('reopenTab') },
      { id: 'focusAddressBar', label: "Aller à la barre d'adresse", run: () => runAction('focusAddressBar') },
      { id: 'bookmarkPage', label: 'Ajouter la page aux favoris', run: () => runAction('bookmarkPage') },
      { id: 'openHistory', label: "Ouvrir l'historique", run: () => runAction('openHistory') },
      { id: 'openDownloads', label: 'Ouvrir les téléchargements', run: () => runAction('openDownloads') },
      { id: 'findInPage', label: 'Rechercher dans la page', run: () => runAction('findInPage') },
      { id: 'reload', label: 'Actualiser la page', run: () => runAction('reload') },
      { id: 'openSettings', label: 'Ouvrir les paramètres', run: () => runAction('openSettings') },
      { id: 'openProfile', label: 'Ouvrir le profil', run: () => runAction('openProfile') },
      { id: 'openChat', label: 'Ouvrir le chat', run: () => runAction('openChat') },
      {
        id: 'checkForUpdates',
        label: 'Vérifier les mises à jour',
        run: () => runAction('checkForUpdates')
      }
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTabId, tabs]
  )

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? null

  return (
    <div className="app-shell">
      <TabBar tabs={tabs} activeTabId={activeTabId} />
      <div className="app-shell__toolbar">
        <NavControls activeTab={activeTab} />
        <AddressBar activeTab={activeTab} />
      </div>
      <div className="app-shell__body">
        <div className="app-shell__gutter-wrap">
          <div ref={gutterRef} className="app-shell__gutter" />
          <AnimatePresence>
            {findBarOpen && <FindBar onClose={() => setFindBarOpen(false)} />}
          </AnimatePresence>
        </div>
        <aside className="app-shell__sidepanel">
          <div className="sidepanel__header">
            {PANEL_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={panelView === t.id ? 'sidepanel__tab--active' : ''}
                onClick={() => setPanelView(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="sidepanel__body">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={panelView} {...fadeVariants} className="sidepanel__pane">
                {panelView === 'chat' && <ChatPanel />}
                {panelView === 'fields' && <FieldsPanel />}
                {panelView === 'profile' && <ProfileScreen />}
                {panelView === 'history' && <HistoryPanel />}
                {panelView === 'bookmarks' && <BookmarksPanel />}
                {panelView === 'downloads' && <DownloadsPanel />}
                {panelView === 'settings' && <SettingsScreen />}
              </motion.div>
            </AnimatePresence>
          </div>
        </aside>
      </div>
      <AnimatePresence>
        {pendingSubmit && (
          <SubmitConfirmDialog
            attempt={pendingSubmit}
            onConfirm={() => {
              window.nexus.submit.confirm(pendingSubmit.tabId, pendingSubmit.requestId)
              setPendingSubmit(null)
            }}
            onCancel={() => {
              window.nexus.submit.cancel(pendingSubmit.tabId, pendingSubmit.requestId)
              setPendingSubmit(null)
            }}
          />
        )}
      </AnimatePresence>
      <CommandPalette commands={commands} />
      <ContextMenu />
      <ToastStack />
    </div>
  )
}

export default App
