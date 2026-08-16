import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Book } from '@shared/types/book'
import type { ReadingProgress } from '@shared/types/progress'
import type { Bookmark, Annotation } from '@shared/types/annotation'
import type { Settings } from '@shared/types/settings'

// Extends the renderer-facing `Book` shape with fields the sync wire format
// needs but the shared UI type doesn't expose (fileHash, rating,
// metadataJson exist server-side but nothing in packages/core reads them),
// plus `downloadedLocally` — whether this device has actually fetched the
// file bytes into OPFS yet. A book row arrives via sync pull before its
// bytes do; `Book.isMissing` (unused anywhere in packages/core today, so
// safe to repurpose) reports `!downloadedLocally` so the concept is at
// least visible if a future UI wants to surface "not downloaded yet".
export interface WebBookRow extends Book {
  fileHash: string
  rating: number | null
  metadataJson: string | null
  downloadedLocally: boolean
  deletedAt: number | null
}

export interface WebBookmarkRow extends Bookmark {
  deletedAt: number | null
}

export interface WebAnnotationRow extends Annotation {
  deletedAt: number | null
}

interface WebDbSchema extends DBSchema {
  books: { key: string; value: WebBookRow }
  progress: { key: string; value: ReadingProgress }
  bookmarks: { key: string; value: WebBookmarkRow; indexes: { bookId: string } }
  annotations: { key: string; value: WebAnnotationRow; indexes: { bookId: string } }
  covers: { key: string; value: Blob }
  settings: { key: string; value: Settings }
  meta: { key: string; value: unknown }
}

let dbPromise: Promise<IDBPDatabase<WebDbSchema>> | null = null

export function getDb(): Promise<IDBPDatabase<WebDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<WebDbSchema>('e-reader', 1, {
      upgrade(db) {
        db.createObjectStore('books', { keyPath: 'id' })
        db.createObjectStore('progress', { keyPath: 'bookId' })
        const bookmarks = db.createObjectStore('bookmarks', { keyPath: 'id' })
        bookmarks.createIndex('bookId', 'bookId')
        const annotations = db.createObjectStore('annotations', { keyPath: 'id' })
        annotations.createIndex('bookId', 'bookId')
        db.createObjectStore('covers')
        db.createObjectStore('settings')
        db.createObjectStore('meta')
      }
    })
  }
  return dbPromise
}

const SETTINGS_KEY = 'settings'
const SYNC_CURSOR_KEY = 'syncCursor'

export async function getStoredSettings(): Promise<Settings | undefined> {
  const db = await getDb()
  return db.get('settings', SETTINGS_KEY)
}

export async function putStoredSettings(settings: Settings): Promise<void> {
  const db = await getDb()
  await db.put('settings', settings, SETTINGS_KEY)
}

export async function getSyncCursor(): Promise<number> {
  const db = await getDb()
  const value = await db.get('meta', SYNC_CURSOR_KEY)
  return typeof value === 'number' ? value : 0
}

export async function setSyncCursor(cursor: number): Promise<void> {
  const db = await getDb()
  await db.put('meta', cursor, SYNC_CURSOR_KEY)
}
