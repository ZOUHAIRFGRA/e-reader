// Wire contracts for /sync/pull and /sync/push. All timestamps are epoch
// milliseconds, matching the numeric convention every other shared type
// already uses (Book.updatedAt, Annotation.createdAt, etc.) — no ISO string
// conversion needed when these rows eventually flow into the same client
// stores as their local IPC-sourced counterparts.
//
// Deletes are represented as a soft-delete tombstone (`deletedAt` set) rather
// than a separate delete endpoint, so push stays a single uniform upsert path
// per table and pull can express "this was removed on another device" the
// same way it expresses any other change.

export interface SyncBookRow {
  id: string
  title: string
  author: string | null
  publisher: string | null
  language: string | null
  isbn: string | null
  description: string | null
  format: 'pdf' | 'epub'
  fileName: string
  fileSize: number
  fileHash: string
  pageCount: number | null
  hasCover: boolean
  isFavorite: boolean
  isArchived: boolean
  rating: number | null
  metadataJson: string | null
  addedAt: number
  updatedAt: number
  lastOpenedAt: number | null
  deletedAt: number | null
}

export interface SyncProgressRow {
  bookId: string
  percent: number
  pageIndex: number | null
  pageOffset: number | null
  epubCfi: string | null
  epubHref: string | null
  locationJson: string | null
  isFinished: boolean
  totalReadingMs: number
  updatedAt: number
}

export interface SyncBookmarkRow {
  id: string
  bookId: string
  label: string | null
  pageIndex: number | null
  epubCfi: string | null
  percent: number
  previewText: string | null
  color: string | null
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export interface SyncAnnotationRow {
  id: string
  bookId: string
  type: 'highlight' | 'note' | 'underline'
  color: string
  selectedText: string | null
  note: string | null
  pageIndex: number | null
  epubCfiStart: string | null
  epubCfiEnd: string | null
  pdfRectsJson: string | null
  percent: number
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export interface SyncPullResponse {
  serverTime: number
  books: SyncBookRow[]
  progress: SyncProgressRow[]
  bookmarks: SyncBookmarkRow[]
  annotations: SyncAnnotationRow[]
}

export interface SyncPushRequest {
  books?: SyncBookRow[]
  progress?: SyncProgressRow[]
  bookmarks?: SyncBookmarkRow[]
  annotations?: SyncAnnotationRow[]
}

export type SyncRowOutcome = 'inserted' | 'updated' | 'skipped_stale'

export interface SyncPushResponse {
  serverTime: number
  books: SyncRowOutcome[]
  progress: SyncRowOutcome[]
  bookmarks: SyncRowOutcome[]
  annotations: SyncRowOutcome[]
}

export interface AuthUser {
  id: string
  email: string
}

// A client's local view of its own sync connection — deliberately never
// includes the session token itself (that stays wherever the platform
// adapter keeps it: an httpOnly cookie for web, a main-process-only file
// for desktop — never surfaced to a renderer/UI layer).
export interface SyncAuthStatus {
  backendUrl: string | null
  email: string | null
}

export interface SyncSummary {
  pushed: number
  pulled: number
  blobsUploaded: number
}
