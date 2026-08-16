import { eq } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { getDb } from '../client'
import { bookmarks } from '../schema'
import type { Bookmark } from '@shared/types/annotation'

function toBookmark(row: typeof bookmarks.$inferSelect): Bookmark {
  return {
    id: row.id,
    bookId: row.bookId,
    label: row.label,
    pageIndex: row.pageIndex,
    epubCfi: row.epubCfi,
    percent: row.percent,
    createdAt: row.createdAt.getTime()
  }
}

export const bookmarksRepo = {
  list(bookId: string): Bookmark[] {
    const db = getDb()
    return db.select().from(bookmarks).where(eq(bookmarks.bookId, bookId)).all().map(toBookmark)
  },
  add(input: Omit<Bookmark, 'id' | 'createdAt'>): Bookmark {
    const db = getDb()
    const id = nanoid()
    const now = new Date()
    db.insert(bookmarks)
      .values({
        id,
        bookId: input.bookId,
        label: input.label ?? null,
        pageIndex: input.pageIndex ?? null,
        epubCfi: input.epubCfi ?? null,
        percent: input.percent,
        createdAt: now
      })
      .run()
    return toBookmark(db.select().from(bookmarks).where(eq(bookmarks.id, id)).get()!)
  },
  remove(id: string): void {
    const db = getDb()
    db.delete(bookmarks).where(eq(bookmarks.id, id)).run()
  }
}
