import { randomUUID } from 'node:crypto'
import { getDb } from '../db/db'
import type { HistoryEntry } from '@shared/types/history'

const MAX_ENTRIES = 5000
const IGNORED_SCHEMES = /^(data|about|chrome|devtools):/i

export const historyStore = {
  record(url: string, title: string): void {
    if (IGNORED_SCHEMES.test(url)) return
    const db = getDb()
    db.prepare('INSERT INTO history (id, url, title, visited_at) VALUES (?, ?, ?, ?)').run(
      randomUUID(),
      url,
      title || url,
      new Date().toISOString()
    )
    db.prepare(
      `DELETE FROM history WHERE id IN (
         SELECT id FROM history ORDER BY visited_at DESC LIMIT -1 OFFSET ?
       )`
    ).run(MAX_ENTRIES)
  },

  updateLatestTitle(url: string, title: string): void {
    const db = getDb()
    const row = db
      .prepare('SELECT id FROM history WHERE url = ? ORDER BY visited_at DESC LIMIT 1')
      .get(url) as { id: string } | undefined
    if (row) db.prepare('UPDATE history SET title = ? WHERE id = ?').run(title, row.id)
  },

  list(): HistoryEntry[] {
    return getDb()
      .prepare('SELECT id, url, title, visited_at as visitedAt FROM history ORDER BY visited_at ASC')
      .all() as HistoryEntry[]
  },

  removeEntry(id: string): void {
    getDb().prepare('DELETE FROM history WHERE id = ?').run(id)
  },

  removeRange(fromIso: string, toIso: string): void {
    getDb()
      .prepare('DELETE FROM history WHERE visited_at >= ? AND visited_at <= ?')
      .run(fromIso, toIso)
  },

  clear(): void {
    getDb().exec('DELETE FROM history')
  }
}
