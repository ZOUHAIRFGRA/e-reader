import { API_URL } from './config'
import { getDb, getSyncCursor, setSyncCursor, type WebBookRow, type WebBookmarkRow, type WebAnnotationRow } from './db'
import { libraryChangedBus, coverNeededBus } from './eventBuses'
import { readBookFile } from './opfs'
import type { ReadingProgress } from '@shared/types/progress'
import type {
  SyncBookRow,
  SyncProgressRow,
  SyncBookmarkRow,
  SyncAnnotationRow,
  SyncPullResponse,
  SyncPushRequest,
  SyncPushResponse
} from '@shared/types/sync'

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init?.headers }
  })
  if (!res.ok) throw new Error(`Sync request failed: ${res.status}`)
  return res.json() as Promise<T>
}

function bookToWire(b: WebBookRow): SyncBookRow {
  return {
    id: b.id,
    title: b.title,
    author: b.author,
    publisher: b.publisher,
    language: b.language,
    isbn: b.isbn,
    description: b.description,
    format: b.format,
    fileName: b.fileName,
    fileSize: b.fileSize,
    fileHash: b.fileHash,
    pageCount: b.pageCount,
    hasCover: b.hasCover,
    isFavorite: b.isFavorite,
    isArchived: b.isArchived,
    rating: b.rating,
    metadataJson: b.metadataJson,
    addedAt: b.addedAt,
    updatedAt: b.updatedAt,
    lastOpenedAt: b.lastOpenedAt,
    deletedAt: b.deletedAt
  }
}

function wireToBook(w: SyncBookRow, downloadedLocally: boolean): WebBookRow {
  return {
    id: w.id,
    title: w.title,
    author: w.author,
    publisher: w.publisher,
    language: w.language,
    isbn: w.isbn,
    description: w.description,
    format: w.format,
    fileName: w.fileName,
    fileSize: w.fileSize,
    fileHash: w.fileHash,
    pageCount: w.pageCount,
    coverUrl: null,
    hasCover: w.hasCover,
    isFavorite: w.isFavorite,
    isArchived: w.isArchived,
    isMissing: !downloadedLocally,
    rating: w.rating,
    metadataJson: w.metadataJson,
    addedAt: w.addedAt,
    updatedAt: w.updatedAt,
    lastOpenedAt: w.lastOpenedAt,
    downloadedLocally,
    deletedAt: w.deletedAt
  }
}

function progressToWire(p: ReadingProgress): SyncProgressRow {
  return {
    bookId: p.bookId,
    percent: p.percent,
    pageIndex: p.pageIndex,
    pageOffset: p.pageOffset,
    epubCfi: p.epubCfi,
    epubHref: p.epubHref,
    locationJson: p.location ? JSON.stringify(p.location) : null,
    isFinished: p.isFinished,
    totalReadingMs: 0,
    updatedAt: p.updatedAt
  }
}

function wireToProgress(w: SyncProgressRow): ReadingProgress {
  return {
    bookId: w.bookId,
    percent: w.percent,
    pageIndex: w.pageIndex,
    pageOffset: w.pageOffset,
    epubCfi: w.epubCfi,
    epubHref: w.epubHref,
    location: w.locationJson ? (JSON.parse(w.locationJson) as Record<string, unknown>) : null,
    isFinished: w.isFinished,
    updatedAt: w.updatedAt
  }
}

function bookmarkToWire(b: WebBookmarkRow): SyncBookmarkRow {
  return {
    id: b.id,
    bookId: b.bookId,
    label: b.label,
    pageIndex: b.pageIndex,
    epubCfi: b.epubCfi,
    percent: b.percent,
    previewText: null,
    color: null,
    // Bookmarks are create/delete only, never edited in place client-side —
    // there's no separate updatedAt on the shared Bookmark type, so
    // createdAt doubles as the LWW timestamp.
    createdAt: b.createdAt,
    updatedAt: b.createdAt,
    deletedAt: b.deletedAt
  }
}

function wireToBookmark(w: SyncBookmarkRow): WebBookmarkRow {
  return {
    id: w.id,
    bookId: w.bookId,
    label: w.label,
    pageIndex: w.pageIndex,
    epubCfi: w.epubCfi,
    percent: w.percent,
    createdAt: w.createdAt,
    deletedAt: w.deletedAt
  }
}

function annotationToWire(a: WebAnnotationRow): SyncAnnotationRow {
  return {
    id: a.id,
    bookId: a.bookId,
    type: a.type,
    color: a.color,
    selectedText: a.selectedText,
    note: a.note,
    pageIndex: a.pageIndex,
    epubCfiStart: a.epubCfiStart,
    epubCfiEnd: a.epubCfiEnd,
    pdfRectsJson: a.pdfRects ? JSON.stringify(a.pdfRects) : null,
    percent: a.percent,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    deletedAt: a.deletedAt
  }
}

function wireToAnnotation(w: SyncAnnotationRow): WebAnnotationRow {
  return {
    id: w.id,
    bookId: w.bookId,
    type: w.type,
    color: w.color,
    selectedText: w.selectedText,
    note: w.note,
    pageIndex: w.pageIndex,
    epubCfiStart: w.epubCfiStart,
    epubCfiEnd: w.epubCfiEnd,
    pdfRects: w.pdfRectsJson ? JSON.parse(w.pdfRectsJson) : null,
    percent: w.percent,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
    deletedAt: w.deletedAt
  }
}

/** Pull remote changes since the stored cursor and merge them in, last-write-wins by updatedAt against whatever's already local. Returns how many rows were actually applied. */
export async function pull(): Promise<number> {
  const since = await getSyncCursor()
  const response = await api<SyncPullResponse>(`/sync/pull?since=${since}`)
  const db = await getDb()

  const tx = db.transaction(['books', 'progress', 'bookmarks', 'annotations'], 'readwrite')
  let applied = 0

  for (const w of response.books) {
    const existing = await tx.objectStore('books').get(w.id)
    if (w.deletedAt) {
      if (existing) {
        await tx.objectStore('books').delete(w.id)
        applied++
      }
      continue
    }
    if (!existing || w.updatedAt > existing.updatedAt) {
      await tx.objectStore('books').put(wireToBook(w, existing?.downloadedLocally ?? false))
      applied++
    }
  }

  for (const w of response.progress) {
    const existing = await tx.objectStore('progress').get(w.bookId)
    if (!existing || w.updatedAt > existing.updatedAt) {
      await tx.objectStore('progress').put(wireToProgress(w))
      applied++
    }
  }

  for (const w of response.bookmarks) {
    const existing = await tx.objectStore('bookmarks').get(w.id)
    if (w.deletedAt) {
      if (existing) {
        await tx.objectStore('bookmarks').delete(w.id)
        applied++
      }
      continue
    }
    // Bookmarks are create/delete only, never edited — createdAt doubles as
    // the LWW timestamp since there's no separate updatedAt client-side.
    if (!existing || w.updatedAt > existing.createdAt) {
      await tx.objectStore('bookmarks').put(wireToBookmark(w))
      applied++
    }
  }

  for (const w of response.annotations) {
    const existing = await tx.objectStore('annotations').get(w.id)
    if (w.deletedAt) {
      if (existing) {
        await tx.objectStore('annotations').delete(w.id)
        applied++
      }
      continue
    }
    if (!existing || w.updatedAt > existing.updatedAt) {
      await tx.objectStore('annotations').put(wireToAnnotation(w))
      applied++
    }
  }

  await tx.done
  await setSyncCursor(response.serverTime)
  // Nothing else was listening for "new data landed via sync" — a pull
  // wrote straight to IndexedDB with no signal to the UI, so a book synced
  // from another device stayed invisible until an unrelated action (e.g.
  // an import) happened to trigger useLibraryStore's refresh. libraryChanged
  // is the same event import/delete/update already use to do this.
  if (applied > 0) libraryChangedBus.emit()

  // Cover bytes never sync — only the hasCover flag does. A PDF pulled from
  // another device where cover generation already succeeded there needs its
  // own thumbnail rendered locally once; gated on hasCover so this doesn't
  // hammer books whose cover generation is expected to fail (e.g. encrypted
  // PDFs) on every pull.
  for (const w of response.books) {
    if (w.deletedAt || w.format !== 'pdf' || !w.hasCover) continue
    const existingCover = await db.get('covers', w.id)
    if (!existingCover) coverNeededBus.emit({ bookId: w.id })
  }

  return applied
}

/** Push every local row unconditionally — simple and correct, if not maximally efficient (no dirty-tracking yet); the server's own LWW check makes over-pushing harmless. Returns how many rows the server actually applied (inserted or updated, not skipped as stale). */
export async function push(): Promise<number> {
  const db = await getDb()
  const [books, progress, bookmarks, annotations] = await Promise.all([
    db.getAll('books'),
    db.getAll('progress'),
    db.getAll('bookmarks'),
    db.getAll('annotations')
  ])

  const body: SyncPushRequest = {
    books: books.map(bookToWire),
    progress: progress.map(progressToWire),
    bookmarks: bookmarks.map(bookmarkToWire),
    annotations: annotations.map(annotationToWire)
  }
  const result = await api<SyncPushResponse>('/sync/push', { method: 'POST', body: JSON.stringify(body) })
  const notStale = (outcomes: string[]): number => outcomes.filter((o) => o !== 'skipped_stale').length
  return (
    notStale(result.books) + notStale(result.progress) + notStale(result.bookmarks) + notStale(result.annotations)
  )
}

/** Uploads any local (OPFS) book file whose blob the server doesn't have yet, so other devices can download it. Metadata syncs eagerly via push(); the bytes only sync here, lazily and per-device. */
async function uploadMissingBlobs(): Promise<number> {
  const db = await getDb()
  const books = await db.getAll('books')
  let uploaded = 0
  for (const book of books) {
    if (book.deletedAt) continue
    try {
      const head = await fetch(`${API_URL}/blobs/${book.fileHash}`, { method: 'HEAD', credentials: 'include' })
      if (head.ok || head.status !== 404) continue
      const bytes = await readBookFile(book.id)
      if (!bytes) continue
      const put = await fetch(`${API_URL}/blobs/${book.fileHash}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: bytes
      })
      if (put.ok) uploaded++
    } catch {
      // Best-effort: a missing local file or a transient network error
      // shouldn't abort the rest of the sync — it retries next cycle.
    }
  }
  return uploaded
}

export async function syncNow(): Promise<{ pushed: number; pulled: number; blobsUploaded: number }> {
  const pulled = await pull()
  const pushed = await push()
  const blobsUploaded = await uploadMissingBlobs()
  return { pushed, pulled, blobsUploaded }
}
