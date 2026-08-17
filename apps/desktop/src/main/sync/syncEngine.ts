import { eq } from 'drizzle-orm'
import { readFile } from 'node:fs/promises'
import { getDb } from '../db/client'
import { books, readingProgress, bookmarks, annotations } from '../db/schema'
import { authFetch } from './httpClient'
import { getSyncState, setSyncState } from './store'
import type {
  SyncBookRow,
  SyncProgressRow,
  SyncBookmarkRow,
  SyncAnnotationRow,
  SyncPullResponse,
  SyncPushRequest,
  SyncPushResponse,
  SyncSummary
} from '@shared/types/sync'

// Desktop's SQLite schema has no soft-delete/tombstone columns and every
// book row requires a local filePath — unlike the web client, desktop
// can't yet materialize a brand-new book row from a pull (that needs a
// local file, which means downloading the blob, which isn't built here).
// So for this pass: push sends everything desktop has (so other devices —
// today, only the web client — can discover and download desktop's
// books); pull only applies updates to books/progress/bookmarks/
// annotations for books desktop *already has locally*, matched by id.
// Cross-device book discovery on desktop is a reasonable follow-up, not
// built in this pass.

function bookToWire(row: typeof books.$inferSelect): SyncBookRow {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    publisher: row.publisher,
    language: row.language,
    isbn: row.isbn,
    description: row.description,
    format: row.format,
    fileName: row.fileName,
    fileSize: row.fileSize,
    fileHash: row.fileHash,
    pageCount: row.pageCount,
    hasCover: row.hasCover,
    isFavorite: row.isFavorite,
    isArchived: row.isArchived,
    rating: row.rating,
    metadataJson: row.metadataJson,
    addedAt: row.addedAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
    lastOpenedAt: row.lastOpenedAt ? row.lastOpenedAt.getTime() : null,
    deletedAt: null
  }
}

function progressToWire(row: typeof readingProgress.$inferSelect): SyncProgressRow {
  return {
    bookId: row.bookId,
    percent: row.percent,
    pageIndex: row.pageIndex,
    pageOffset: row.pageOffset,
    epubCfi: row.epubCfi,
    epubHref: row.epubHref,
    locationJson: row.locationJson,
    isFinished: row.isFinished,
    totalReadingMs: row.totalReadingMs,
    updatedAt: row.updatedAt.getTime()
  }
}

function bookmarkToWire(row: typeof bookmarks.$inferSelect): SyncBookmarkRow {
  return {
    id: row.id,
    bookId: row.bookId,
    label: row.label,
    pageIndex: row.pageIndex,
    epubCfi: row.epubCfi,
    percent: row.percent,
    previewText: row.previewText,
    color: row.color,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.createdAt.getTime(),
    deletedAt: null
  }
}

function annotationToWire(row: typeof annotations.$inferSelect): SyncAnnotationRow {
  return {
    id: row.id,
    bookId: row.bookId,
    type: row.type,
    color: row.color,
    selectedText: row.selectedText,
    note: row.note,
    pageIndex: row.pageIndex,
    epubCfiStart: row.epubCfiStart,
    epubCfiEnd: row.epubCfiEnd,
    pdfRectsJson: row.pdfRectsJson,
    percent: row.percent,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
    deletedAt: null
  }
}

async function push(): Promise<number> {
  const db = getDb()
  const body: SyncPushRequest = {
    books: db.select().from(books).all().map(bookToWire),
    progress: db.select().from(readingProgress).all().map(progressToWire),
    bookmarks: db.select().from(bookmarks).all().map(bookmarkToWire),
    annotations: db.select().from(annotations).all().map(annotationToWire)
  }
  const res = await authFetch('/sync/push', { method: 'POST', body: JSON.stringify(body) })
  if (!res.ok) throw new Error(`Push failed: ${res.status}`)
  const result = (await res.json()) as SyncPushResponse
  return result.books.length + result.progress.length + result.bookmarks.length + result.annotations.length
}

async function pull(): Promise<number> {
  const state = getSyncState()
  const res = await authFetch(`/sync/pull?since=${state.cursor}`)
  if (!res.ok) throw new Error(`Pull failed: ${res.status}`)
  const data = (await res.json()) as SyncPullResponse
  const db = getDb()
  let applied = 0

  for (const w of data.books) {
    const existing = db.select().from(books).where(eq(books.id, w.id)).get()
    if (!existing) continue // no local file to attach this book to yet — see module note
    if (w.deletedAt) continue // desktop can't produce deletedAt itself, so this shouldn't happen for a row it has; skip defensively
    if (w.updatedAt > existing.updatedAt.getTime()) {
      db.update(books)
        .set({
          title: w.title,
          author: w.author,
          publisher: w.publisher,
          language: w.language,
          isbn: w.isbn,
          description: w.description,
          isFavorite: w.isFavorite,
          isArchived: w.isArchived,
          rating: w.rating,
          metadataJson: w.metadataJson,
          lastOpenedAt: w.lastOpenedAt ? new Date(w.lastOpenedAt) : null,
          updatedAt: new Date(w.updatedAt)
        })
        .where(eq(books.id, w.id))
        .run()
      applied++
    }
  }

  const localBookIds = new Set(db.select({ id: books.id }).from(books).all().map((r) => r.id))

  for (const w of data.progress) {
    if (!localBookIds.has(w.bookId)) continue
    const existing = db.select().from(readingProgress).where(eq(readingProgress.bookId, w.bookId)).get()
    if (existing && w.updatedAt <= existing.updatedAt.getTime()) continue
    db.insert(readingProgress)
      .values({
        bookId: w.bookId,
        percent: w.percent,
        pageIndex: w.pageIndex,
        pageOffset: w.pageOffset,
        epubCfi: w.epubCfi,
        epubHref: w.epubHref,
        locationJson: w.locationJson,
        isFinished: w.isFinished,
        totalReadingMs: w.totalReadingMs,
        updatedAt: new Date(w.updatedAt)
      })
      .onConflictDoUpdate({
        target: readingProgress.bookId,
        set: {
          percent: w.percent,
          pageIndex: w.pageIndex,
          pageOffset: w.pageOffset,
          epubCfi: w.epubCfi,
          epubHref: w.epubHref,
          locationJson: w.locationJson,
          isFinished: w.isFinished,
          totalReadingMs: w.totalReadingMs,
          updatedAt: new Date(w.updatedAt)
        }
      })
      .run()
    applied++
  }

  for (const w of data.bookmarks) {
    if (!localBookIds.has(w.bookId)) continue
    const existing = db.select().from(bookmarks).where(eq(bookmarks.id, w.id)).get()
    if (w.deletedAt) {
      if (existing) {
        db.delete(bookmarks).where(eq(bookmarks.id, w.id)).run()
        applied++
      }
      continue
    }
    if (existing && w.updatedAt <= existing.createdAt.getTime()) continue
    const values = {
      id: w.id,
      bookId: w.bookId,
      label: w.label,
      pageIndex: w.pageIndex,
      epubCfi: w.epubCfi,
      percent: w.percent,
      previewText: w.previewText,
      color: w.color,
      createdAt: new Date(w.createdAt)
    }
    if (existing) db.update(bookmarks).set(values).where(eq(bookmarks.id, w.id)).run()
    else db.insert(bookmarks).values(values).run()
    applied++
  }

  for (const w of data.annotations) {
    if (!localBookIds.has(w.bookId)) continue
    const existing = db.select().from(annotations).where(eq(annotations.id, w.id)).get()
    if (w.deletedAt) {
      if (existing) {
        db.delete(annotations).where(eq(annotations.id, w.id)).run()
        applied++
      }
      continue
    }
    if (existing && w.updatedAt <= existing.updatedAt.getTime()) continue
    const values = {
      id: w.id,
      bookId: w.bookId,
      type: w.type,
      color: w.color,
      selectedText: w.selectedText,
      note: w.note,
      pageIndex: w.pageIndex,
      epubCfiStart: w.epubCfiStart,
      epubCfiEnd: w.epubCfiEnd,
      pdfRectsJson: w.pdfRectsJson,
      percent: w.percent,
      createdAt: new Date(w.createdAt),
      updatedAt: new Date(w.updatedAt)
    }
    if (existing) db.update(annotations).set(values).where(eq(annotations.id, w.id)).run()
    else db.insert(annotations).values(values).run()
    applied++
  }

  setSyncState({ cursor: data.serverTime })
  return applied
}

/** Uploads any local book file whose blob the server doesn't have yet, so other devices can download it. Metadata syncs eagerly via push(); the bytes only sync here, lazily and per-device. */
async function uploadMissingBlobs(): Promise<number> {
  const db = getDb()
  const rows = db.select({ filePath: books.filePath, fileHash: books.fileHash }).from(books).all()
  let uploaded = 0
  for (const row of rows) {
    try {
      const head = await authFetch(`/blobs/${row.fileHash}`, { method: 'HEAD' })
      if (head.ok || head.status !== 404) continue
      const bytes = await readFile(row.filePath)
      const put = await authFetch(`/blobs/${row.fileHash}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: bytes
      })
      if (put.ok) uploaded++
    } catch {
      // Best-effort: a missing/unreadable local file or a transient network
      // error shouldn't abort the rest of the sync — it retries next cycle.
    }
  }
  return uploaded
}

export async function syncNow(): Promise<SyncSummary> {
  const pulled = await pull()
  const pushed = await push()
  const blobsUploaded = await uploadMissingBlobs()
  return { pushed, pulled, blobsUploaded }
}
