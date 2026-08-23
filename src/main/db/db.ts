import { app, safeStorage } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import Database from 'better-sqlite3-multiple-ciphers'

const KEY_FILE = 'db.key.enc'

function getOrCreateKey(): string {
  const dir = join(app.getPath('userData'), 'secure')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const keyPath = join(dir, KEY_FILE)

  if (existsSync(keyPath) && safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(readFileSync(keyPath))
    } catch {
      // Fall through and mint a new key if the existing one can't be
      // decrypted (e.g. safeStorage backend changed).
    }
  }

  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("Le chiffrement sécurisé (safeStorage) n'est pas disponible sur ce système.")
  }

  const key = randomBytes(32).toString('hex')
  writeFileSync(keyPath, safeStorage.encryptString(key))
  return key
}

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (db) return db

  const dbPath = join(app.getPath('userData'), 'nexus.db')
  const key = getOrCreateKey()

  db = new Database(dbPath)
  db.pragma(`key='${key}'`)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  db.exec(`
    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS history (
      id TEXT PRIMARY KEY,
      url TEXT NOT NULL,
      title TEXT NOT NULL,
      visited_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_history_visited_at ON history(visited_at);
    CREATE INDEX IF NOT EXISTS idx_history_url ON history(url);

    CREATE TABLE IF NOT EXISTS bookmark_folders (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      url TEXT NOT NULL,
      title TEXT NOT NULL,
      folder_id TEXT REFERENCES bookmark_folders(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );
  `)

  return db
}

export function kvGet<T>(key: string, fallback: T): T {
  const row = getDb().prepare('SELECT value FROM kv WHERE key = ?').get(key) as
    | { value: string }
    | undefined
  if (!row) return fallback
  try {
    return JSON.parse(row.value) as T
  } catch {
    return fallback
  }
}

export function kvSet(key: string, value: unknown): void {
  getDb()
    .prepare(
      'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    .run(key, JSON.stringify(value))
}
