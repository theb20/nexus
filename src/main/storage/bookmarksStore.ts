import { randomUUID } from 'node:crypto'
import { getDb } from '../db/db'
import type { BookmarkEntry, BookmarkFolder, BookmarksSnapshot } from '@shared/types/bookmarks'

function readSnapshot(): BookmarksSnapshot {
  const db = getDb()
  const folders = db.prepare('SELECT id, name FROM bookmark_folders').all() as BookmarkFolder[]
  const entries = db
    .prepare(
      'SELECT id, url, title, folder_id as folderId, created_at as createdAt FROM bookmarks ORDER BY created_at ASC'
    )
    .all() as BookmarkEntry[]
  return { folders, entries }
}

export const bookmarksStore = {
  get(): BookmarksSnapshot {
    return readSnapshot()
  },

  add(url: string, title: string, folderId: string | null): BookmarksSnapshot {
    const db = getDb()
    const exists = db
      .prepare('SELECT 1 FROM bookmarks WHERE url = ? AND folder_id IS ?')
      .get(url, folderId)
    if (!exists) {
      db.prepare(
        'INSERT INTO bookmarks (id, url, title, folder_id, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(randomUUID(), url, title, folderId, new Date().toISOString())
    }
    return readSnapshot()
  },

  remove(id: string): BookmarksSnapshot {
    getDb().prepare('DELETE FROM bookmarks WHERE id = ?').run(id)
    return readSnapshot()
  },

  rename(id: string, title: string): BookmarksSnapshot {
    getDb().prepare('UPDATE bookmarks SET title = ? WHERE id = ?').run(title, id)
    return readSnapshot()
  },

  createFolder(name: string): BookmarksSnapshot {
    getDb().prepare('INSERT INTO bookmark_folders (id, name) VALUES (?, ?)').run(randomUUID(), name)
    return readSnapshot()
  },

  renameFolder(id: string, name: string): BookmarksSnapshot {
    getDb().prepare('UPDATE bookmark_folders SET name = ? WHERE id = ?').run(name, id)
    return readSnapshot()
  },

  removeFolder(id: string): BookmarksSnapshot {
    // ON DELETE SET NULL (schema) unassigns bookmarks in this folder rather
    // than deleting them.
    getDb().prepare('DELETE FROM bookmark_folders WHERE id = ?').run(id)
    return readSnapshot()
  }
}
