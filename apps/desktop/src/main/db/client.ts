import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema'
import { runMigrations } from './migrate'

export type DbClient = ReturnType<typeof drizzle<typeof schema>>

let sqlite: Database.Database | null = null
let db: DbClient | null = null

export function openDb(dbPath: string): DbClient {
  if (db) return db

  sqlite = new Database(dbPath)
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  sqlite.pragma('synchronous = NORMAL')
  sqlite.pragma('busy_timeout = 5000')

  runMigrations(sqlite)

  db = drizzle(sqlite, { schema })
  return db
}

export function getDb(): DbClient {
  if (!db) throw new Error('Database not initialized — call openDb() first')
  return db
}

export function closeDb(): void {
  sqlite?.close()
  sqlite = null
  db = null
}
