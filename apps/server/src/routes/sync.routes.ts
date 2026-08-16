import type { FastifyPluginAsync } from 'fastify'
import { and, eq, gt } from 'drizzle-orm'
import { db } from '../db/client'
import { books, readingProgress, bookmarks, annotations } from '../db/schema'
import { requireAuth } from '../auth/plugin'
import type {
  SyncBookRow,
  SyncProgressRow,
  SyncBookmarkRow,
  SyncAnnotationRow,
  SyncPullResponse,
  SyncPushRequest,
  SyncPushResponse
} from '@shared/types/sync'

function toDate(ms: number | null): Date | null {
  return ms == null ? null : new Date(ms)
}

function toMs(d: Date | null): number | null {
  return d == null ? null : d.getTime()
}

// Last-write-wins upsert, scoped to the authenticated user: each table below
// does a read-then-write inside a single transaction rather than a
// conditional ON CONFLICT clause — at personal-scale sync volume (dozens to
// low hundreds of rows per push, not a hot path under real concurrency) the
// extra round trip per row is a non-issue, and this is far easier to verify
// correct than a raw SQL upsert. The caller's userId is always the one
// written — a row's own userId field is never trusted from the client.

export const syncRoutes: FastifyPluginAsync = async (app) => {
  app.get('/sync/pull', { preHandler: requireAuth }, async (request) => {
    const userId = request.userId!
    const query = request.query as { since?: string }
    const since = query.since ? new Date(Number(query.since)) : new Date(0)
    const serverTime = new Date()

    const [bookRows, progressRows, bookmarkRows, annotationRows] = await Promise.all([
      db
        .select()
        .from(books)
        .where(and(eq(books.userId, userId), gt(books.updatedAt, since))),
      db
        .select()
        .from(readingProgress)
        .where(and(eq(readingProgress.userId, userId), gt(readingProgress.updatedAt, since))),
      db
        .select()
        .from(bookmarks)
        .where(and(eq(bookmarks.userId, userId), gt(bookmarks.updatedAt, since))),
      db
        .select()
        .from(annotations)
        .where(and(eq(annotations.userId, userId), gt(annotations.updatedAt, since)))
    ])

    const response: SyncPullResponse = {
      serverTime: serverTime.getTime(),
      books: bookRows.map(
        (r): SyncBookRow => ({
          id: r.id,
          title: r.title,
          author: r.author,
          publisher: r.publisher,
          language: r.language,
          isbn: r.isbn,
          description: r.description,
          format: r.format,
          fileName: r.fileName,
          fileSize: r.fileSize,
          fileHash: r.fileHash,
          pageCount: r.pageCount,
          hasCover: r.hasCover,
          isFavorite: r.isFavorite,
          isArchived: r.isArchived,
          rating: r.rating,
          metadataJson: r.metadataJson,
          addedAt: r.addedAt.getTime(),
          updatedAt: r.updatedAt.getTime(),
          lastOpenedAt: toMs(r.lastOpenedAt),
          deletedAt: toMs(r.deletedAt)
        })
      ),
      progress: progressRows.map(
        (r): SyncProgressRow => ({
          bookId: r.bookId,
          percent: r.percent,
          pageIndex: r.pageIndex,
          pageOffset: r.pageOffset,
          epubCfi: r.epubCfi,
          epubHref: r.epubHref,
          locationJson: r.locationJson,
          isFinished: r.isFinished,
          totalReadingMs: r.totalReadingMs,
          updatedAt: r.updatedAt.getTime()
        })
      ),
      bookmarks: bookmarkRows.map(
        (r): SyncBookmarkRow => ({
          id: r.id,
          bookId: r.bookId,
          label: r.label,
          pageIndex: r.pageIndex,
          epubCfi: r.epubCfi,
          percent: r.percent,
          previewText: r.previewText,
          color: r.color,
          createdAt: r.createdAt.getTime(),
          updatedAt: r.updatedAt.getTime(),
          deletedAt: toMs(r.deletedAt)
        })
      ),
      annotations: annotationRows.map(
        (r): SyncAnnotationRow => ({
          id: r.id,
          bookId: r.bookId,
          type: r.type,
          color: r.color,
          selectedText: r.selectedText,
          note: r.note,
          pageIndex: r.pageIndex,
          epubCfiStart: r.epubCfiStart,
          epubCfiEnd: r.epubCfiEnd,
          pdfRectsJson: r.pdfRectsJson,
          percent: r.percent,
          createdAt: r.createdAt.getTime(),
          updatedAt: r.updatedAt.getTime(),
          deletedAt: toMs(r.deletedAt)
        })
      )
    }
    return response
  })

  app.post<{ Body: SyncPushRequest }>('/sync/push', { preHandler: requireAuth }, async (request) => {
    const userId = request.userId!
    const body = request.body ?? {}

    const outcomes: SyncPushResponse = {
      serverTime: Date.now(),
      books: [],
      progress: [],
      bookmarks: [],
      annotations: []
    }

    await db.transaction(async (tx) => {
      for (const row of body.books ?? []) {
        const existingRows = await tx.select().from(books).where(and(eq(books.id, row.id), eq(books.userId, userId))).limit(1)
        const existing = existingRows[0]
        const incomingUpdatedAt = new Date(row.updatedAt)
        const values = {
          id: row.id,
          userId,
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
          addedAt: new Date(row.addedAt),
          updatedAt: incomingUpdatedAt,
          lastOpenedAt: toDate(row.lastOpenedAt),
          deletedAt: toDate(row.deletedAt)
        }
        if (!existing) {
          await tx.insert(books).values(values)
          outcomes.books.push('inserted')
        } else if (incomingUpdatedAt.getTime() <= existing.updatedAt.getTime()) {
          outcomes.books.push('skipped_stale')
        } else {
          await tx.update(books).set(values).where(and(eq(books.id, row.id), eq(books.userId, userId)))
          outcomes.books.push('updated')
        }
      }

      for (const row of body.progress ?? []) {
        const existingRows = await tx
          .select()
          .from(readingProgress)
          .where(and(eq(readingProgress.bookId, row.bookId), eq(readingProgress.userId, userId)))
          .limit(1)
        const existing = existingRows[0]
        const incomingUpdatedAt = new Date(row.updatedAt)
        const values = {
          bookId: row.bookId,
          userId,
          percent: row.percent,
          pageIndex: row.pageIndex,
          pageOffset: row.pageOffset,
          epubCfi: row.epubCfi,
          epubHref: row.epubHref,
          locationJson: row.locationJson,
          isFinished: row.isFinished,
          totalReadingMs: row.totalReadingMs,
          updatedAt: incomingUpdatedAt
        }
        if (!existing) {
          await tx.insert(readingProgress).values(values)
          outcomes.progress.push('inserted')
        } else if (incomingUpdatedAt.getTime() <= existing.updatedAt.getTime()) {
          outcomes.progress.push('skipped_stale')
        } else {
          await tx
            .update(readingProgress)
            .set(values)
            .where(and(eq(readingProgress.bookId, row.bookId), eq(readingProgress.userId, userId)))
          outcomes.progress.push('updated')
        }
      }

      for (const row of body.bookmarks ?? []) {
        const existingRows = await tx
          .select()
          .from(bookmarks)
          .where(and(eq(bookmarks.id, row.id), eq(bookmarks.userId, userId)))
          .limit(1)
        const existing = existingRows[0]
        const incomingUpdatedAt = new Date(row.updatedAt)
        const values = {
          id: row.id,
          userId,
          bookId: row.bookId,
          label: row.label,
          pageIndex: row.pageIndex,
          epubCfi: row.epubCfi,
          percent: row.percent,
          previewText: row.previewText,
          color: row.color,
          createdAt: new Date(row.createdAt),
          updatedAt: incomingUpdatedAt,
          deletedAt: toDate(row.deletedAt)
        }
        if (!existing) {
          await tx.insert(bookmarks).values(values)
          outcomes.bookmarks.push('inserted')
        } else if (incomingUpdatedAt.getTime() <= existing.updatedAt.getTime()) {
          outcomes.bookmarks.push('skipped_stale')
        } else {
          await tx.update(bookmarks).set(values).where(and(eq(bookmarks.id, row.id), eq(bookmarks.userId, userId)))
          outcomes.bookmarks.push('updated')
        }
      }

      for (const row of body.annotations ?? []) {
        const existingRows = await tx
          .select()
          .from(annotations)
          .where(and(eq(annotations.id, row.id), eq(annotations.userId, userId)))
          .limit(1)
        const existing = existingRows[0]
        const incomingUpdatedAt = new Date(row.updatedAt)
        const values = {
          id: row.id,
          userId,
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
          createdAt: new Date(row.createdAt),
          updatedAt: incomingUpdatedAt,
          deletedAt: toDate(row.deletedAt)
        }
        if (!existing) {
          await tx.insert(annotations).values(values)
          outcomes.annotations.push('inserted')
        } else if (incomingUpdatedAt.getTime() <= existing.updatedAt.getTime()) {
          outcomes.annotations.push('skipped_stale')
        } else {
          await tx
            .update(annotations)
            .set(values)
            .where(and(eq(annotations.id, row.id), eq(annotations.userId, userId)))
          outcomes.annotations.push('updated')
        }
      }
    })

    return outcomes
  })
}
