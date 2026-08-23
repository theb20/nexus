import { useEffect, useState } from 'react'
import type { BookmarksSnapshot } from '@shared/types/bookmarks'
import { useTabsStore } from '../../state/tabsStore'

export function BookmarksPanel() {
  const [snapshot, setSnapshot] = useState<BookmarksSnapshot | null>(null)
  const [newFolderName, setNewFolderName] = useState('')
  const tabs = useTabsStore((s) => s.tabs)
  const activeTabId = useTabsStore((s) => s.activeTabId)
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? null

  useEffect(() => {
    window.nexus.bookmarks.get().then(setSnapshot)
  }, [])

  if (!snapshot) return <div className="settings">Chargement…</div>

  const entriesByFolder = (folderId: string | null) => snapshot.entries.filter((e) => e.folderId === folderId)

  return (
    <div className="fieldspanel">
      <div className="fieldspanel__actions">
        <button
          type="button"
          disabled={!activeTab}
          onClick={async () => {
            if (!activeTab) return
            setSnapshot(await window.nexus.bookmarks.add(activeTab.url, activeTab.title, null))
          }}
        >
          + Ajouter la page actuelle
        </button>
        <div className="settings__key-row">
          <input
            className="profile__input"
            placeholder="Nouveau dossier"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
          />
          <button
            type="button"
            onClick={async () => {
              if (!newFolderName.trim()) return
              setSnapshot(await window.nexus.bookmarks.createFolder(newFolderName.trim()))
              setNewFolderName('')
            }}
          >
            Créer
          </button>
        </div>
      </div>

      <div className="profile__section">
        <h3>Sans dossier</h3>
        {entriesByFolder(null).map((entry) => (
          <div key={entry.id} className="fieldspanel__field">
            <div className="fieldspanel__field-header">
              <span
                className="fieldspanel__label"
                style={{ cursor: 'pointer' }}
                onClick={() => window.nexus.tabs.create(entry.url)}
              >
                {entry.title}
              </span>
              <button
                type="button"
                onClick={async () => setSnapshot(await window.nexus.bookmarks.remove(entry.id))}
              >
                Supprimer
              </button>
            </div>
            <span className="fieldspanel__value">{entry.url}</span>
          </div>
        ))}
      </div>

      {snapshot.folders.map((folder) => (
        <div key={folder.id} className="profile__section">
          <div className="fieldspanel__field-header">
            <h3>{folder.name}</h3>
            <button
              type="button"
              onClick={async () => setSnapshot(await window.nexus.bookmarks.removeFolder(folder.id))}
            >
              Supprimer le dossier
            </button>
          </div>
          {entriesByFolder(folder.id).map((entry) => (
            <div key={entry.id} className="fieldspanel__field">
              <div className="fieldspanel__field-header">
                <span
                  className="fieldspanel__label"
                  style={{ cursor: 'pointer' }}
                  onClick={() => window.nexus.tabs.create(entry.url)}
                >
                  {entry.title}
                </span>
                <button
                  type="button"
                  onClick={async () => setSnapshot(await window.nexus.bookmarks.remove(entry.id))}
                >
                  Supprimer
                </button>
              </div>
              <span className="fieldspanel__value">{entry.url}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
