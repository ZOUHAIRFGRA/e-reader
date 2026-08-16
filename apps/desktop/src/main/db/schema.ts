import { sqliteTable, text, integer, real, primaryKey, index, unique } from 'drizzle-orm/sqlite-core'

export const books = sqliteTable(
  'books',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    author: text('author'),
    publisher: text('publisher'),
    language: text('language'),
    isbn: text('isbn'),
    description: text('description'),
    publishedAt: integer('published_at', { mode: 'timestamp_ms' }),
    format: text('format', { enum: ['pdf', 'epub'] }).notNull(),
    filePath: text('file_path').notNull(),
    fileName: text('file_name').notNull(),
    fileSize: integer('file_size').notNull(),
    fileHash: text('file_hash').notNull(),
    pageCount: integer('page_count'),
    coverPath: text('cover_path'),
    hasCover: integer('has_cover', { mode: 'boolean' }).notNull().default(false),
    addedAt: integer('added_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
    lastOpenedAt: integer('last_opened_at', { mode: 'timestamp_ms' }),
    isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    isMissing: integer('is_missing', { mode: 'boolean' }).notNull().default(false),
    rating: integer('rating'),
    metadataJson: text('metadata_json')
  },
  (t) => [
    unique('uq_books_file_hash').on(t.fileHash),
    index('idx_books_last_opened').on(t.lastOpenedAt),
    index('idx_books_title').on(t.title),
    index('idx_books_author').on(t.author),
    index('idx_books_added').on(t.addedAt)
  ]
)

export const readingProgress = sqliteTable('reading_progress', {
  bookId: text('book_id')
    .primaryKey()
    .references(() => books.id, { onDelete: 'cascade' }),
  percent: real('percent').notNull().default(0),
  pageIndex: integer('page_index'),
  pageOffset: real('page_offset'),
  epubCfi: text('epub_cfi'),
  epubHref: text('epub_href'),
  locationJson: text('location_json'),
  isFinished: integer('is_finished', { mode: 'boolean' }).notNull().default(false),
  totalReadingMs: integer('total_reading_ms').notNull().default(0),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
})

export const bookmarks = sqliteTable(
  'bookmarks',
  {
    id: text('id').primaryKey(),
    bookId: text('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    label: text('label'),
    pageIndex: integer('page_index'),
    epubCfi: text('epub_cfi'),
    percent: real('percent').notNull().default(0),
    previewText: text('preview_text'),
    color: text('color'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (t) => [index('idx_bookmarks_book').on(t.bookId, t.percent)]
)

export const annotations = sqliteTable(
  'annotations',
  {
    id: text('id').primaryKey(),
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
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (t) => [
    index('idx_annotations_book_page').on(t.bookId, t.pageIndex),
    index('idx_annotations_book_created').on(t.bookId, t.createdAt)
  ]
)

export const shelves = sqliteTable('shelves', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  color: text('color'),
  icon: text('icon'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
})

export const bookShelves = sqliteTable(
  'book_shelves',
  {
    bookId: text('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    shelfId: text('shelf_id')
      .notNull()
      .references(() => shelves.id, { onDelete: 'cascade' }),
    addedAt: integer('added_at', { mode: 'timestamp_ms' }).notNull()
  },
  (t) => [primaryKey({ columns: [t.bookId, t.shelfId] }), index('idx_book_shelves_shelf').on(t.shelfId)]
)

export const appMeta = sqliteTable('app_meta', {
  key: text('key').primaryKey(),
  value: text('value')
})
