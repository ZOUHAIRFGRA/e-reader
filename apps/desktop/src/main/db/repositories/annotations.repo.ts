import { eq } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { getDb } from '../client'
import { annotations } from '../schema'
import type { Annotation, NormalizedRect } from '@shared/types/annotation'

function toAnnotation(row: typeof annotations.$inferSelect): Annotation {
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
    pdfRects: row.pdfRectsJson ? (JSON.parse(row.pdfRectsJson) as NormalizedRect[]) : null,
    percent: row.percent,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime()
  }
}

export const annotationsRepo = {
  list(bookId: string): Annotation[] {
    const db = getDb()
    return db.select().from(annotations).where(eq(annotations.bookId, bookId)).all().map(toAnnotation)
  },
  add(input: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'>): Annotation {
    const db = getDb()
    const id = nanoid()
    const now = new Date()
    db.insert(annotations)
      .values({
        id,
        bookId: input.bookId,
        type: input.type,
        color: input.color,
        selectedText: input.selectedText ?? null,
        note: input.note ?? null,
        pageIndex: input.pageIndex ?? null,
        epubCfiStart: input.epubCfiStart ?? null,
        epubCfiEnd: input.epubCfiEnd ?? null,
        pdfRectsJson: input.pdfRects ? JSON.stringify(input.pdfRects) : null,
        percent: input.percent,
        createdAt: now,
        updatedAt: now
      })
      .run()
    return toAnnotation(db.select().from(annotations).where(eq(annotations.id, id)).get()!)
  },
  update(id: string, patch: Partial<Annotation>): Annotation {
    const db = getDb()
    const { id: _id, bookId: _bookId, createdAt: _c, updatedAt: _u, pdfRects, ...rest } = patch as Record<
      string,
      unknown
    > & { pdfRects?: NormalizedRect[] | null }
    void _id
    void _bookId
    void _c
    void _u
    const set: Record<string, unknown> = { ...rest, updatedAt: new Date() }
    if ('pdfRects' in patch) set.pdfRectsJson = pdfRects ? JSON.stringify(pdfRects) : null
    db.update(annotations)
      .set(set)
      .where(eq(annotations.id, id))
      .run()
    return toAnnotation(db.select().from(annotations).where(eq(annotations.id, id)).get()!)
  },
  remove(id: string): void {
    const db = getDb()
    db.delete(annotations).where(eq(annotations.id, id)).run()
  }
}
