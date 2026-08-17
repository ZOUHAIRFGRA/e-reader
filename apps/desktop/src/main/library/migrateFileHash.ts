import { eq } from 'drizzle-orm'
import { getDb } from '../db/client'
import { books, appMeta } from '../db/schema'
import { hashFile } from './hash'

const MIGRATION_KEY = 'fileHashMigrationV2'

/**
 * One-time upgrade for libraries created before sync existed: fileHash used
 * to be a fast partial hash (size + head/tail chunks), but blob upload
 * verification — and web's own hashing — needs a true full-file sha256; see
 * hash.ts. Re-hashes every local book once and bumps updatedAt so the
 * corrected hash re-syncs on the next push.
 */
export async function migrateFileHashesIfNeeded(): Promise<void> {
  const db = getDb()
  const done = db.select().from(appMeta).where(eq(appMeta.key, MIGRATION_KEY)).get()
  if (done) return

  const rows = db.select({ id: books.id, filePath: books.filePath, fileHash: books.fileHash }).from(books).all()
  for (const row of rows) {
    try {
      const correctHash = await hashFile(row.filePath)
      if (correctHash !== row.fileHash) {
        db.update(books)
          .set({ fileHash: correctHash, updatedAt: new Date() })
          .where(eq(books.id, row.id))
          .run()
      }
    } catch (err) {
      console.error(`fileHash migration: failed to rehash book ${row.id}`, err)
    }
  }

  db.insert(appMeta)
    .values({ key: MIGRATION_KEY, value: '1' })
    .onConflictDoUpdate({ target: appMeta.key, set: { value: '1' } })
    .run()
}
