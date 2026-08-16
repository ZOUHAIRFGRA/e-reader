import type Database from 'better-sqlite3'

/**
 * Hand-written bootstrap schema. Kept as raw SQL (rather than drizzle-kit
 * generated migrations) so the app can create its schema on first launch
 * without shipping a migrations folder. Mirrors src/main/db/schema.ts exactly.
 */
export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT,
      publisher TEXT,
      language TEXT,
      isbn TEXT,
      description TEXT,
      published_at INTEGER,
      format TEXT NOT NULL CHECK (format IN ('pdf','epub')),
      file_path TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      file_hash TEXT NOT NULL,
      page_count INTEGER,
      cover_path TEXT,
      has_cover INTEGER NOT NULL DEFAULT 0,
      added_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      last_opened_at INTEGER,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      is_missing INTEGER NOT NULL DEFAULT 0,
      rating INTEGER,
      metadata_json TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_books_file_hash ON books(file_hash);
    CREATE INDEX IF NOT EXISTS idx_books_last_opened ON books(last_opened_at DESC);
    CREATE INDEX IF NOT EXISTS idx_books_title ON books(title COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_books_author ON books(author COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS idx_books_added ON books(added_at DESC);

    CREATE TABLE IF NOT EXISTS reading_progress (
      book_id TEXT PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE,
      percent REAL NOT NULL DEFAULT 0,
      page_index INTEGER,
      page_offset REAL,
      epub_cfi TEXT,
      epub_href TEXT,
      location_json TEXT,
      is_finished INTEGER NOT NULL DEFAULT 0,
      total_reading_ms INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      label TEXT,
      page_index INTEGER,
      epub_cfi TEXT,
      percent REAL NOT NULL DEFAULT 0,
      preview_text TEXT,
      color TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_bookmarks_book ON bookmarks(book_id, percent);

    CREATE TABLE IF NOT EXISTS annotations (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('highlight','note','underline')),
      color TEXT NOT NULL DEFAULT 'yellow',
      selected_text TEXT,
      note TEXT,
      page_index INTEGER,
      epub_cfi_start TEXT,
      epub_cfi_end TEXT,
      pdf_rects_json TEXT,
      percent REAL NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_annotations_book_page ON annotations(book_id, page_index);
    CREATE INDEX IF NOT EXISTS idx_annotations_book_created ON annotations(book_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS shelves (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      color TEXT,
      icon TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS book_shelves (
      book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      shelf_id TEXT NOT NULL REFERENCES shelves(id) ON DELETE CASCADE,
      added_at INTEGER NOT NULL,
      PRIMARY KEY (book_id, shelf_id)
    );
    CREATE INDEX IF NOT EXISTS idx_book_shelves_shelf ON book_shelves(shelf_id);

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `)
}
