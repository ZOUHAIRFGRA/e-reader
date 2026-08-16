import { eq } from 'drizzle-orm'
import { getDb } from '../client'
import { readingProgress, books } from '../schema'
import type { ProgressPayload, ReadingProgress } from '@shared/types/progress'

function toProgress(row: typeof readingProgress.$inferSelect): ReadingProgress {
  return {
    bookId: row.bookId,
    percent: row.percent,
    pageIndex: row.pageIndex,
    pageOffset: row.pageOffset,
    epubCfi: row.epubCfi,
    epubHref: row.epubHref,
    location: row.locationJson ? JSON.parse(row.locationJson) : null,
    isFinished: row.isFinished,
    updatedAt: row.updatedAt.getTime()
  }
}

export const progressRepo = {
  get(bookId: string): ReadingProgress | null {
    const db = getDb()
    const row = db.select().from(readingProgress).where(eq(readingProgress.bookId, bookId)).get()
    return row ? toProgress(row) : null
  },

  save(bookId: string, payload: ProgressPayload): void {
    const db = getDb()
    const now = new Date()
    const isFinished = payload.percent >= 0.98

    db.transaction((tx) => {
      tx.insert(readingProgress)
        .values({
          bookId,
          percent: payload.percent,
          pageIndex: payload.pageIndex ?? null,
          pageOffset: payload.pageOffset ?? null,
          epubCfi: payload.epubCfi ?? null,
          epubHref: payload.epubHref ?? null,
          locationJson: payload.location ? JSON.stringify(payload.location) : null,
          isFinished,
          updatedAt: now
        })
        .onConflictDoUpdate({
          target: readingProgress.bookId,
          set: {
            percent: payload.percent,
            pageIndex: payload.pageIndex ?? null,
            pageOffset: payload.pageOffset ?? null,
            epubCfi: payload.epubCfi ?? null,
            epubHref: payload.epubHref ?? null,
            locationJson: payload.location ? JSON.stringify(payload.location) : null,
            isFinished,
            updatedAt: now
          }
        })
        .run()

      tx.update(books).set({ lastOpenedAt: now, updatedAt: now }).where(eq(books.id, bookId)).run()
    })
  },

  reset(bookId: string): void {
    const db = getDb()
    db.update(readingProgress)
      .set({
        percent: 0,
        pageIndex: null,
        pageOffset: null,
        epubCfi: null,
        epubHref: null,
        isFinished: false,
        updatedAt: new Date()
      })
      .where(eq(readingProgress.bookId, bookId))
      .run()
  }
}
