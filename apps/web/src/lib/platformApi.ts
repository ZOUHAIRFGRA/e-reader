import { nanoid } from 'nanoid'
import { getDb, getStoredSettings, putStoredSettings, type WebBookRow } from './db'
import { readBookFile, writeBookFile, deleteBookFile } from './opfs'
import { API_URL } from './config'
import { push, syncNow } from './sync'
import { createEventBus } from './eventBus'
import { coverNeededBus } from './eventBuses'
import * as importer from './importBook'
import type { IpcResult, EReaderApi, AppInfo } from '@shared/types/api'
import type { Book, BookWithProgress, LibraryQuery, LibraryListResult } from '@shared/types/book'
import type { Settings } from '@shared/types/settings'
import { DEFAULT_SETTINGS } from '@shared/types/settings'
import type { AuthUser, SyncAuthStatus } from '@shared/types/sync'

function ok<T>(data: T): IpcResult<T> {
  return { ok: true, data }
}

function fail<T>(message: string, code = 'error'): IpcResult<T> {
  return { ok: false, error: { code, message } }
}

/** Unwraps an IpcResult, throwing on failure so call sites can just await + use the value. Mirrors the desktop platformApi's helper of the same name — packages/core imports whichever one its bundler resolved. */
export async function unwrap<T>(promise: Promise<IpcResult<T>>): Promise<T> {
  const result = await promise
  if (!result.ok) throw new Error(result.error.message)
  return result.data
}

function stripInternal(row: WebBookRow): Book {
  const { fileHash: _fileHash, rating: _rating, metadataJson: _metadataJson, downloadedLocally: _dl, deletedAt: _deletedAt, ...book } = row
  return book
}

const settingsChangedBus = createEventBus<Settings>()
const fullscreenChangedBus = createEventBus<boolean>()

// coverUrl is never persisted in IndexedDB — object URLs don't survive a
// reload, and synced books have no cover bytes locally until generated/
// downloaded — so it's resolved fresh from the 'covers' blob store on every
// read instead. One object URL is cached per book to avoid leaking a new
// one on every list() call.
const coverUrlCache = new Map<string, string>()

async function resolveCoverUrl(db: Awaited<ReturnType<typeof getDb>>, book: WebBookRow): Promise<string | null> {
  if (!book.hasCover) return null
  const cached = coverUrlCache.get(book.id)
  if (cached) return cached
  const blob = await db.get('covers', book.id)
  if (!blob) return null
  const url = URL.createObjectURL(blob)
  coverUrlCache.set(book.id, url)
  return url
}

if (typeof document !== 'undefined') {
  document.addEventListener('fullscreenchange', () => {
    fullscreenChangedBus.emit(Boolean(document.fullscreenElement))
  })
}

export const api: EReaderApi = {
  library: {
    async list(query: LibraryQuery): Promise<IpcResult<LibraryListResult>> {
      const db = await getDb()
      const [bookRows, progressRows] = await Promise.all([db.getAll('books'), db.getAll('progress')])
      const progressByBook = new Map(progressRows.map((p) => [p.bookId, p]))

      let items: BookWithProgress[] = await Promise.all(
        bookRows
          .filter((b) => !b.deletedAt && !b.isArchived)
          .map(async (b) => {
            const p = progressByBook.get(b.id)
            const coverUrl = await resolveCoverUrl(db, b)
            return { ...stripInternal(b), coverUrl, progressPercent: p?.percent ?? 0, isFinished: p?.isFinished ?? false }
          })
      )

      if (query.search) {
        const q = query.search.toLowerCase()
        items = items.filter(
          (b) => b.title.toLowerCase().includes(q) || (b.author?.toLowerCase().includes(q) ?? false)
        )
      }
      if (query.filter?.format) items = items.filter((b) => b.format === query.filter!.format)
      if (query.filter?.finished !== undefined) items = items.filter((b) => b.isFinished === query.filter!.finished)
      if (query.filter?.favorite) items = items.filter((b) => b.isFavorite)

      const dir = query.dir === 'asc' ? 1 : -1
      items.sort((a, b) => {
        switch (query.sort) {
          case 'title':
            return dir * a.title.localeCompare(b.title)
          case 'author':
            return dir * (a.author ?? '').localeCompare(b.author ?? '')
          case 'lastRead':
            return dir * ((a.lastOpenedAt ?? 0) - (b.lastOpenedAt ?? 0))
          case 'progress':
            return dir * (a.progressPercent - b.progressPercent)
          case 'added':
          default:
            return dir * (a.addedAt - b.addedAt)
        }
      })

      const total = items.length
      const offset = query.offset ?? 0
      items = query.limit ? items.slice(offset, offset + query.limit) : items.slice(offset)
      return ok({ items, total })
    },

    async pickFiles() {
      return ok(await importer.pickFiles())
    },

    async importPaths(paths: string[]) {
      return ok(importer.importPaths(paths))
    },

    async deleteBook(bookId: string, opts: { deleteFile: boolean }) {
      const db = await getDb()
      const book = await db.get('books', bookId)
      if (!book) return fail('Book not found')
      await db.put('books', { ...book, deletedAt: Date.now(), updatedAt: Date.now() })
      if (opts.deleteFile) await deleteBookFile(bookId)
      importer.libraryChangedBus.emit()
      void push().catch(() => {})
      return ok(null)
    },

    async updateBook(bookId: string, patch: Partial<Book>) {
      const db = await getDb()
      const book = await db.get('books', bookId)
      if (!book) return fail('Book not found')
      const updated: WebBookRow = { ...book, ...patch, updatedAt: Date.now() }
      await db.put('books', updated)
      void push().catch(() => {})
      return ok(stripInternal(updated))
    },

    async saveCover(bookId: string, bytes: ArrayBuffer, ext: string) {
      const db = await getDb()
      const mime = ext.toLowerCase() === 'png' ? 'image/png' : 'image/webp'
      await db.put('covers', new Blob([bytes], { type: mime }), bookId)
      const book = await db.get('books', bookId)
      if (book) await db.put('books', { ...book, hasCover: true })
      coverUrlCache.delete(bookId)
      importer.libraryChangedBus.emit()
      return ok(null)
    },

    async stats() {
      const db = await getDb()
      const [books, progress] = await Promise.all([db.getAll('books'), db.getAll('progress')])
      const live = books.filter((b) => !b.deletedAt)
      const finishedIds = new Set(progress.filter((p) => p.isFinished).map((p) => p.bookId))
      return ok({
        total: live.length,
        finished: live.filter((b) => finishedIds.has(b.id)).length,
        favorites: live.filter((b) => b.isFavorite).length
      })
    }
  },

  book: {
    async get(bookId: string) {
      const db = await getDb()
      const [book, progress] = await Promise.all([db.get('books', bookId), db.get('progress', bookId)])
      if (!book || book.deletedAt) return fail('Book not found')
      const coverUrl = await resolveCoverUrl(db, book)
      return ok({ ...stripInternal(book), coverUrl, progressPercent: progress?.percent ?? 0, isFinished: progress?.isFinished ?? false })
    },

    async getUrl() {
      return fail('book.getUrl is not implemented on web — use book.getBytes')
    },

    async getBytes(bookId: string) {
      const db = await getDb()
      const book = await db.get('books', bookId)
      if (!book) return fail('Book not found')

      let bytes = await readBookFile(bookId)
      if (!bytes) {
        const res = await fetch(`${API_URL}/blobs/${book.fileHash}`, { credentials: 'include' })
        if (!res.ok) return fail(`Failed to download book: ${res.status}`)
        bytes = await res.arrayBuffer()
        await writeBookFile(bookId, bytes)
        await db.put('books', { ...book, downloadedLocally: true, isMissing: false })
      }
      return ok(bytes)
    },

    async markOpened(bookId: string) {
      const db = await getDb()
      const book = await db.get('books', bookId)
      if (!book) return fail('Book not found')
      await db.put('books', { ...book, lastOpenedAt: Date.now() })
      return ok(null)
    },

    async reveal() {
      // No filesystem to reveal a file in from a browser tab — no-op.
      return ok(null)
    }
  },

  progress: {
    async save(bookId: string, payload) {
      const db = await getDb()
      const existing = await db.get('progress', bookId)
      const now = Date.now()
      await db.put('progress', {
        bookId,
        percent: payload.percent,
        pageIndex: payload.pageIndex ?? existing?.pageIndex ?? null,
        pageOffset: payload.pageOffset ?? existing?.pageOffset ?? null,
        epubCfi: payload.epubCfi ?? existing?.epubCfi ?? null,
        epubHref: payload.epubHref ?? existing?.epubHref ?? null,
        location: payload.location ?? existing?.location ?? null,
        isFinished: payload.isFinished ?? existing?.isFinished ?? false,
        updatedAt: now
      })
      void push().catch(() => {})
      return ok(null)
    },

    async get(bookId: string) {
      const db = await getDb()
      const progress = await db.get('progress', bookId)
      return ok(progress ?? null)
    },

    async recent(limit: number) {
      const db = await getDb()
      const [books, progress] = await Promise.all([db.getAll('books'), db.getAll('progress')])
      const progressByBook = new Map(progress.map((p) => [p.bookId, p]))
      const items: BookWithProgress[] = await Promise.all(
        books
          .filter((b) => !b.deletedAt && b.lastOpenedAt != null)
          .sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))
          .slice(0, limit)
          .map(async (b) => {
            const p = progressByBook.get(b.id)
            const coverUrl = await resolveCoverUrl(db, b)
            return { ...stripInternal(b), coverUrl, progressPercent: p?.percent ?? 0, isFinished: p?.isFinished ?? false }
          })
      )
      return ok(items)
    },

    async reset(bookId: string) {
      const db = await getDb()
      await db.put('progress', {
        bookId,
        percent: 0,
        pageIndex: null,
        pageOffset: null,
        epubCfi: null,
        epubHref: null,
        location: null,
        isFinished: false,
        updatedAt: Date.now()
      })
      return ok(null)
    }
  },

  bookmarks: {
    async list(bookId: string) {
      const db = await getDb()
      const rows = await db.getAllFromIndex('bookmarks', 'bookId', bookId)
      return ok(rows.filter((r) => !r.deletedAt))
    },

    async add(bookmark) {
      const db = await getDb()
      const row = { ...bookmark, id: nanoid(), createdAt: Date.now(), deletedAt: null }
      await db.put('bookmarks', row)
      void push().catch(() => {})
      return ok(row)
    },

    async remove(id: string) {
      const db = await getDb()
      const row = await db.get('bookmarks', id)
      if (row) await db.put('bookmarks', { ...row, deletedAt: Date.now() })
      void push().catch(() => {})
      return ok(null)
    }
  },

  annotations: {
    async list(bookId: string) {
      const db = await getDb()
      const rows = await db.getAllFromIndex('annotations', 'bookId', bookId)
      return ok(rows.filter((r) => !r.deletedAt))
    },

    async add(annotation) {
      const db = await getDb()
      const now = Date.now()
      const row = { ...annotation, id: nanoid(), createdAt: now, updatedAt: now, deletedAt: null }
      await db.put('annotations', row)
      void push().catch(() => {})
      return ok(row)
    },

    async update(id: string, patch) {
      const db = await getDb()
      const row = await db.get('annotations', id)
      if (!row) return fail('Annotation not found')
      const updated = { ...row, ...patch, updatedAt: Date.now() }
      await db.put('annotations', updated)
      void push().catch(() => {})
      return ok(updated)
    },

    async remove(id: string) {
      const db = await getDb()
      const row = await db.get('annotations', id)
      if (row) await db.put('annotations', { ...row, deletedAt: Date.now(), updatedAt: Date.now() })
      void push().catch(() => {})
      return ok(null)
    }
  },

  // Nothing in packages/core calls these yet — no shelves UI exists on
  // either client. Kept interface-complete but unimplemented rather than
  // building storage for a feature nothing uses.
  shelves: {
    async list() {
      return ok([])
    },
    async create() {
      return fail('Shelves are not implemented yet')
    },
    async delete() {
      return fail('Shelves are not implemented yet')
    },
    async addBook() {
      return fail('Shelves are not implemented yet')
    },
    async removeBook() {
      return fail('Shelves are not implemented yet')
    }
  },

  settings: {
    async get() {
      const stored = await getStoredSettings()
      return ok(stored ?? DEFAULT_SETTINGS)
    },
    async set(patch: Partial<Settings>) {
      const stored = (await getStoredSettings()) ?? DEFAULT_SETTINGS
      const updated = { ...stored, ...patch }
      await putStoredSettings(updated)
      settingsChangedBus.emit(updated)
      return ok(updated)
    }
  },

  app: {
    async getInfo(): Promise<IpcResult<AppInfo>> {
      return ok({ version: '0.1.0', platform: 'web', dataDir: 'indexeddb+opfs', isPortable: false })
    },
    async openExternal(url: string) {
      window.open(url, '_blank', 'noopener,noreferrer')
      return ok(null)
    }
  },

  // TitleBar (minimize/maximize/close) is desktop-only chrome, not part of
  // packages/core — a browser tab has no equivalent, so these are no-ops.
  window: {
    minimize: () => {},
    maximize: () => {},
    close: () => {},
    toggleFullscreen: () => {
      if (document.fullscreenElement) void document.exitFullscreen()
      else void document.documentElement.requestFullscreen()
    }
  },

  auth: {
    // Web ignores the backendUrl parameter — its API origin is fixed at
    // build time via VITE_API_URL (see config.ts), unlike desktop where
    // it's a user-entered setting. Accepted anyway for interface parity.
    async login(_backendUrl: string, email: string, password: string) {
      try {
        const res = await fetch(`${API_URL}/auth/login`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        })
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string }
          return fail(body.error ?? `Login failed: ${res.status}`)
        }
        const user = (await res.json()) as AuthUser
        return ok<SyncAuthStatus>({ backendUrl: API_URL, email: user.email })
      } catch (err) {
        return fail(err instanceof Error ? err.message : 'Login failed')
      }
    },

    async logout() {
      await fetch(`${API_URL}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {})
      return ok<SyncAuthStatus>({ backendUrl: API_URL, email: null })
    },

    async getStatus() {
      try {
        const res = await fetch(`${API_URL}/auth/me`, { credentials: 'include' })
        if (!res.ok) return ok<SyncAuthStatus>({ backendUrl: API_URL, email: null })
        const user = (await res.json()) as AuthUser
        return ok<SyncAuthStatus>({ backendUrl: API_URL, email: user.email })
      } catch {
        return ok<SyncAuthStatus>({ backendUrl: API_URL, email: null })
      }
    }
  },

  sync: {
    async now() {
      try {
        return ok(await syncNow())
      } catch (err) {
        return fail(err instanceof Error ? err.message : 'Sync failed')
      }
    }
  },

  on: {
    importProgress: (cb) => importer.importProgressBus.subscribe(cb),
    importFinished: (cb) => importer.importFinishedBus.subscribe(cb),
    libraryChanged: (cb) => importer.libraryChangedBus.subscribe(cb),
    settingsChanged: (cb) => settingsChangedBus.subscribe(cb),
    fullscreenChanged: (cb) => fullscreenChangedBus.subscribe(cb),
    // No cover auto-generation on web yet (see useCoverGenerator — not
    // mounted in apps/web's App.tsx for this reason), so this never fires;
    // kept as a real subscribe for interface completeness.
    coverNeeded: (cb) => coverNeededBus.subscribe(cb)
  }
}

/** Registers dropped Files under synthetic path-like keys for importPaths to consume — see useDropImport.ts. */
export function resolveDroppedFiles(files: File[]): string[] {
  return importer.registerDroppedFiles(files)
}
