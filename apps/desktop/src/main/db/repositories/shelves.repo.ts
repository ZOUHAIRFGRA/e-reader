import { eq, and } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { getDb } from '../client'
import { shelves, bookShelves } from '../schema'
import type { Shelf } from '@shared/types/annotation'

function toShelf(row: typeof shelves.$inferSelect): Shelf {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.getTime()
  }
}

export const shelvesRepo = {
  list(): Shelf[] {
    const db = getDb()
    return db.select().from(shelves).orderBy(shelves.sortOrder).all().map(toShelf)
  },
  create(name: string): Shelf {
    const db = getDb()
    const id = nanoid()
    db.insert(shelves).values({ id, name, sortOrder: 0, createdAt: new Date() }).run()
    return toShelf(db.select().from(shelves).where(eq(shelves.id, id)).get()!)
  },
  delete(id: string): void {
    const db = getDb()
    db.delete(shelves).where(eq(shelves.id, id)).run()
  },
  addBook(shelfId: string, bookId: string): void {
    const db = getDb()
    db.insert(bookShelves)
      .values({ shelfId, bookId, addedAt: new Date() })
      .onConflictDoNothing()
      .run()
  },
  removeBook(shelfId: string, bookId: string): void {
    const db = getDb()
    db.delete(bookShelves)
      .where(and(eq(bookShelves.shelfId, shelfId), eq(bookShelves.bookId, bookId)))
      .run()
  }
}
