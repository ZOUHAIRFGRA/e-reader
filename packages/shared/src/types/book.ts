export type BookFormat = 'pdf' | 'epub'

export interface Book {
  id: string
  title: string
  author: string | null
  publisher: string | null
  language: string | null
  isbn: string | null
  description: string | null
  format: BookFormat
  fileName: string
  fileSize: number
  pageCount: number | null
  coverUrl: string | null
  hasCover: boolean
  addedAt: number
  updatedAt: number
  lastOpenedAt: number | null
  isFavorite: boolean
  isArchived: boolean
  isMissing: boolean
}

export interface BookWithProgress extends Book {
  progressPercent: number
  isFinished: boolean
}

export type LibrarySortField = 'title' | 'author' | 'lastRead' | 'added' | 'progress'
export type SortDirection = 'asc' | 'desc'

export interface LibraryQuery {
  search?: string
  shelfId?: string
  sort: LibrarySortField
  dir: SortDirection
  filter?: {
    format?: BookFormat
    finished?: boolean
    favorite?: boolean
  }
  limit?: number
  offset?: number
}

export interface LibraryListResult {
  items: BookWithProgress[]
  total: number
}

export interface ImportProgressEvent {
  jobId: string
  done: number
  total: number
  currentFile: string
}

export interface ImportFinishedEvent {
  jobId: string
  added: number
  skipped: number
  failed: { file: string; reason: string }[]
}

export interface CoverNeededEvent {
  bookId: string
}
