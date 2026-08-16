import { and, desc, asc, eq, like, or, sql } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { getDb } from '../client'
import { books, readingProgress } from '../schema'
import type { Book, BookWithProgress, LibraryListResult, LibraryQuery } from '@shared/types/book'

function toBook(row: typeof books.$inferSelect, coverUrl: string | null): Book {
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
    pageCount: row.pageCount,
    coverUrl,
    hasCover: row.hasCover,
    addedAt: row.addedAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
    lastOpenedAt: row.lastOpenedAt ? row.lastOpenedAt.getTime() : null,
    isFavorite: row.isFavorite,
    isArchived: row.isArchived,
    isMissing: row.isMissing
  }
}

export interface NewBookInput {
  title: string
  author?: string | null
  publisher?: string | null
  language?: string | null
  isbn?: string | null
  description?: string | null
  format: 'pdf' | 'epub'
  filePath: string
  fileName: string
  fileSize: number
  fileHash: string
  pageCount?: number | null
  metadataJson?: string | null
}

export const booksRepo = {
  findByHash(hash: string) {
    const db = getDb()
    return db.select().from(books).where(eq(books.fileHash, hash)).get()
  },

  insert(input: NewBookInput): Book {
    const db = getDb()
    const now = new Date()
    const id = nanoid()
    db.insert(books)
      .values({
        id,
        title: input.title,
        author: input.author ?? null,
        publisher: input.publisher ?? null,
        language: input.language ?? null,
        isbn: input.isbn ?? null,
        description: input.description ?? null,
        format: input.format,
        filePath: input.filePath,
        fileName: input.fileName,
        fileSize: input.fileSize,
        fileHash: input.fileHash,
        pageCount: input.pageCount ?? null,
        hasCover: false,
        addedAt: now,
        updatedAt: now,
        metadataJson: input.metadataJson ?? null
      })
      .run()
    db.insert(readingProgress)
      .values({ bookId: id, percent: 0, updatedAt: now })
      .run()
    const row = db.select().from(books).where(eq(books.id, id)).get()!
    return toBook(row, null)
  },

  setCover(bookId: string, coverPath: string): void {
    const db = getDb()
    db.update(books)
      .set({ coverPath, hasCover: true, updatedAt: new Date() })
      .where(eq(books.id, bookId))
      .run()
  },

  getById(bookId: string): (typeof books.$inferSelect) | undefined {
    const db = getDb()
    return db.select().from(books).where(eq(books.id, bookId)).get()
  },

  update(bookId: string, patch: Partial<Book>): void {
    const db = getDb()
    const { id: _id, coverUrl: _coverUrl, addedAt: _a, updatedAt: _u, ...rest } = patch as Record<
      string,
      unknown
    >
    void _id
    void _coverUrl
    void _a
    void _u
    db.update(books)
      .set({ ...rest, updatedAt: new Date() })
      .where(eq(books.id, bookId))
      .run()
  },

  markOpened(bookId: string): void {
    const db = getDb()
    const now = new Date()
    db.update(books).set({ lastOpenedAt: now, updatedAt: now }).where(eq(books.id, bookId)).run()
  },

  delete(bookId: string): void {
    const db = getDb()
    db.delete(books).where(eq(books.id, bookId)).run()
  },

  list(query: LibraryQuery, coverUrlFor: (id: string) => string | null): LibraryListResult {
    const db = getDb()
    const conditions = [eq(books.isArchived, false)]

    if (query.search) {
      const term = `%${query.search}%`
      conditions.push(or(like(books.title, term), like(books.author, term))!)
    }
    if (query.filter?.format) conditions.push(eq(books.format, query.filter.format))
    if (query.filter?.favorite) conditions.push(eq(books.isFavorite, true))
    if (query.filter?.finished !== undefined) {
      conditions.push(eq(readingProgress.isFinished, query.filter.finished))
    }

    const sortColumn = {
      title: books.title,
      author: books.author,
      lastRead: books.lastOpenedAt,
      added: books.addedAt,
      progress: readingProgress.percent
    }[query.sort]

    const orderFn = query.dir === 'asc' ? asc : desc
    const limit = query.limit ?? 200
    const offset = query.offset ?? 0

    const rows = db
      .select({ book: books, progress: readingProgress })
      .from(books)
      .leftJoin(readingProgress, eq(readingProgress.bookId, books.id))
      .where(and(...conditions))
      .orderBy(orderFn(sortColumn))
      .limit(limit)
      .offset(offset)
      .all()

    const totalRow = db
      .select({ count: sql<number>`count(*)` })
      .from(books)
      .leftJoin(readingProgress, eq(readingProgress.bookId, books.id))
      .where(and(...conditions))
      .get()

    const items: BookWithProgress[] = rows.map((r) => ({
      ...toBook(r.book, coverUrlFor(r.book.id)),
      progressPercent: r.progress?.percent ?? 0,
      isFinished: r.progress?.isFinished ?? false
    }))

    return { items, total: totalRow?.count ?? items.length }
  },

  recent(limit: number, coverUrlFor: (id: string) => string | null): BookWithProgress[] {
    const db = getDb()
    const rows = db
      .select({ book: books, progress: readingProgress })
      .from(books)
      .leftJoin(readingProgress, eq(readingProgress.bookId, books.id))
      .where(and(eq(books.isArchived, false), sql`${books.lastOpenedAt} is not null`))
      .orderBy(desc(books.lastOpenedAt))
      .limit(limit)
      .all()

    return rows.map((r) => ({
      ...toBook(r.book, coverUrlFor(r.book.id)),
      progressPercent: r.progress?.percent ?? 0,
      isFinished: r.progress?.isFinished ?? false
    }))
  },

  stats(): { total: number; finished: number; favorites: number } {
    const db = getDb()
    const total = db
      .select({ count: sql<number>`count(*)` })
      .from(books)
      .where(eq(books.isArchived, false))
      .get()
    const finished = db
      .select({ count: sql<number>`count(*)` })
      .from(readingProgress)
      .where(eq(readingProgress.isFinished, true))
      .get()
    const favorites = db
      .select({ count: sql<number>`count(*)` })
      .from(books)
      .where(and(eq(books.isArchived, false), eq(books.isFavorite, true)))
      .get()
    return {
      total: total?.count ?? 0,
      finished: finished?.count ?? 0,
      favorites: favorites?.count ?? 0
    }
  }
}

export { toBook }
