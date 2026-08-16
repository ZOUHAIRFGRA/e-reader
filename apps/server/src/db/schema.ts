import { pgTable, text, timestamp, real, integer, boolean, uuid, index, unique } from 'drizzle-orm/pg-core'

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [unique('uq_users_email').on(t.email)]
)

export const sessions = pgTable(
  'sessions',
  {
    token: text('token').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    deviceLabel: text('device_label'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index('idx_sessions_user').on(t.userId)]
)

// Book file bytes, content-addressed by sha256 and deduplicated globally
// across users (the hash is the same regardless of who uploaded it; owning a
// blob is established separately, by a `books` row with a matching
// `fileHash`, checked before any download is served — see blobs.routes.ts).
// No refcount/GC yet: an orphaned blob (every referencing book deleted) just
// sits on disk unused rather than being reclaimed. Fine at personal scale;
// worth revisiting before this ever serves many unrelated users.
export const blobs = pgTable('blobs', {
  hash: text('hash').primaryKey(),
  size: integer('size').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
})

// Every syncable table below shares two conventions:
//  - `id` is the same client-generated nanoid the desktop app already uses
//    locally, reused as-is server-side — no id remapping between client and
//    server rows.
//  - `deletedAt` is a soft-delete tombstone: pull returns it like any other
//    change so other devices know to remove the row locally, instead of a
//    separate delete endpoint.

export const books = pgTable(
  'books',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    author: text('author'),
    publisher: text('publisher'),
    language: text('language'),
    isbn: text('isbn'),
    description: text('description'),
    format: text('format', { enum: ['pdf', 'epub'] }).notNull(),
    fileName: text('file_name').notNull(),
    fileSize: integer('file_size').notNull(),
    fileHash: text('file_hash').notNull(),
    pageCount: integer('page_count'),
    hasCover: boolean('has_cover').notNull().default(false),
    isFavorite: boolean('is_favorite').notNull().default(false),
    isArchived: boolean('is_archived').notNull().default(false),
    rating: integer('rating'),
    metadataJson: text('metadata_json'),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
    lastOpenedAt: timestamp('last_opened_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true })
  },
  (t) => [index('idx_books_user_updated').on(t.userId, t.updatedAt)]
)

export const readingProgress = pgTable(
  'reading_progress',
  {
    bookId: text('book_id')
      .primaryKey()
      .references(() => books.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    percent: real('percent').notNull().default(0),
    pageIndex: integer('page_index'),
    pageOffset: real('page_offset'),
    epubCfi: text('epub_cfi'),
    epubHref: text('epub_href'),
    locationJson: text('location_json'),
    isFinished: boolean('is_finished').notNull().default(false),
    totalReadingMs: integer('total_reading_ms').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull()
  },
  (t) => [index('idx_progress_user_updated').on(t.userId, t.updatedAt)]
)

export const bookmarks = pgTable(
  'bookmarks',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookId: text('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    label: text('label'),
    pageIndex: integer('page_index'),
    epubCfi: text('epub_cfi'),
    percent: real('percent').notNull().default(0),
    previewText: text('preview_text'),
    color: text('color'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true })
  },
  (t) => [index('idx_bookmarks_user_updated').on(t.userId, t.updatedAt)]
)

export const annotations = pgTable(
  'annotations',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookId: text('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    type: text('type', { enum: ['highlight', 'note', 'underline'] }).notNull(),
    color: text('color').notNull().default('yellow'),
    selectedText: text('selected_text'),
    note: text('note'),
    pageIndex: integer('page_index'),
    epubCfiStart: text('epub_cfi_start'),
    epubCfiEnd: text('epub_cfi_end'),
    pdfRectsJson: text('pdf_rects_json'),
    percent: real('percent').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true })
  },
  (t) => [index('idx_annotations_user_updated').on(t.userId, t.updatedAt)]
)
