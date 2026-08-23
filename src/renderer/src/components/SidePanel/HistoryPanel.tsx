import { useEffect, useMemo, useState } from 'react'
import type { HistoryEntry } from '@shared/types/history'

function groupLabel(visitedAt: string): string {
  const date = new Date(visitedAt)
  const now = new Date()
  const startOfDay = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / 86400000)
  if (diffDays === 0) return "Aujourd'hui"
  if (diffDays === 1) return 'Hier'
  if (diffDays <= 7) return '7 derniers jours'
  if (diffDays <= 30) return '30 derniers jours'
  return 'Plus ancien'
}

export function HistoryPanel() {
  const [entries, setEntries] = useState<HistoryEntry[]>([])
  const [query, setQuery] = useState('')

  useEffect(() => {
    window.nexus.history.list().then((list) => setEntries([...list].reverse()))
  }, [])

  const filtered = useMemo(
    () =>
      entries.filter(
        (e) =>
          e.title.toLowerCase().includes(query.toLowerCase()) ||
          e.url.toLowerCase().includes(query.toLowerCase())
      ),
    [entries, query]
  )

  const groups = useMemo(() => {
    const map = new Map<string, HistoryEntry[]>()
    for (const entry of filtered) {
      const label = groupLabel(entry.visitedAt)
      if (!map.has(label)) map.set(label, [])
      map.get(label)!.push(entry)
    }
    return map
  }, [filtered])

  return (
    <div className="fieldspanel">
      <div className="fieldspanel__actions">
        <input
          className="profile__input"
          placeholder="Rechercher dans l'historique"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          onClick={async () => setEntries([...(await window.nexus.history.clear())].reverse())}
        >
          Tout effacer
        </button>
      </div>
      {Array.from(groups.entries()).map(([label, items]) => (
        <div key={label} className="profile__section">
          <h3>{label}</h3>
          {items.map((entry) => (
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
                  onClick={async () =>
                    setEntries([...(await window.nexus.history.removeEntry(entry.id))].reverse())
                  }
                >
                  Supprimer
                </button>
              </div>
              <span className="fieldspanel__value">{entry.url}</span>
            </div>
          ))}
        </div>
      ))}
      {filtered.length === 0 && <p className="chatpanel__empty">Aucun historique.</p>}
    </div>
  )
}
