import type {
  Book,
  BookWithProgress,
  CoverNeededEvent,
  ImportFinishedEvent,
  ImportProgressEvent,
  LibraryListResult,
  LibraryQuery
} from './book'
import type { Bookmark, Annotation, Shelf } from './annotation'
import type { ProgressPayload, ReadingProgress } from './progress'
import type { Settings } from './settings'
import type { SyncAuthStatus, SyncSummary } from './sync'

export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } }

export interface AppInfo {
  version: string
  platform: 'win32' | 'darwin' | 'linux' | string
  dataDir: string
  isPortable: boolean
}

export interface EReaderApi {
  library: {
    list: (query: LibraryQuery) => Promise<IpcResult<LibraryListResult>>
    pickFiles: () => Promise<IpcResult<{ jobId: string }>>
    importPaths: (paths: string[]) => Promise<IpcResult<{ jobId: string }>>
    deleteBook: (bookId: string, opts: { deleteFile: boolean }) => Promise<IpcResult<null>>
    updateBook: (bookId: string, patch: Partial<Book>) => Promise<IpcResult<Book>>
    saveCover: (bookId: string, bytes: ArrayBuffer, ext: string) => Promise<IpcResult<null>>
    stats: () => Promise<IpcResult<{ total: number; finished: number; favorites: number }>>
  }
  book: {
    get: (bookId: string) => Promise<IpcResult<BookWithProgress>>
    getUrl: (bookId: string) => Promise<IpcResult<string>>
    getBytes: (bookId: string) => Promise<IpcResult<ArrayBuffer>>
    markOpened: (bookId: string) => Promise<IpcResult<null>>
    reveal: (bookId: string) => Promise<IpcResult<null>>
  }
  progress: {
    save: (bookId: string, payload: ProgressPayload) => Promise<IpcResult<null>>
    get: (bookId: string) => Promise<IpcResult<ReadingProgress | null>>
    recent: (limit: number) => Promise<IpcResult<BookWithProgress[]>>
    reset: (bookId: string) => Promise<IpcResult<null>>
  }
  bookmarks: {
    list: (bookId: string) => Promise<IpcResult<Bookmark[]>>
    add: (bookmark: Omit<Bookmark, 'id' | 'createdAt'>) => Promise<IpcResult<Bookmark>>
    remove: (id: string) => Promise<IpcResult<null>>
  }
  annotations: {
    list: (bookId: string) => Promise<IpcResult<Annotation[]>>
    add: (
      annotation: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'>
    ) => Promise<IpcResult<Annotation>>
    update: (id: string, patch: Partial<Annotation>) => Promise<IpcResult<Annotation>>
    remove: (id: string) => Promise<IpcResult<null>>
  }
  shelves: {
    list: () => Promise<IpcResult<Shelf[]>>
    create: (name: string) => Promise<IpcResult<Shelf>>
    delete: (id: string) => Promise<IpcResult<null>>
    addBook: (shelfId: string, bookId: string) => Promise<IpcResult<null>>
    removeBook: (shelfId: string, bookId: string) => Promise<IpcResult<null>>
  }
  settings: {
    get: () => Promise<IpcResult<Settings>>
    set: (patch: Partial<Settings>) => Promise<IpcResult<Settings>>
  }
  app: {
    getInfo: () => Promise<IpcResult<AppInfo>>
    openExternal: (url: string) => Promise<IpcResult<null>>
  }
  window: {
    minimize: () => void
    maximize: () => void
    close: () => void
    toggleFullscreen: () => void
  }
  // Login lives at the platform level rather than being product-gated —
  // desktop keeps working fully offline with no account (the original
  // local-first premise), sync is opt-in via Settings. The web client
  // additionally gates its whole UI behind this being signed in, but that's
  // a web-specific UX choice layered on top of the same three calls.
  auth: {
    getStatus: () => Promise<IpcResult<SyncAuthStatus>>
    login: (backendUrl: string, email: string, password: string) => Promise<IpcResult<SyncAuthStatus>>
    logout: () => Promise<IpcResult<SyncAuthStatus>>
  }
  sync: {
    now: () => Promise<IpcResult<SyncSummary>>
  }
  on: {
    importProgress: (cb: (e: ImportProgressEvent) => void) => () => void
    importFinished: (cb: (e: ImportFinishedEvent) => void) => () => void
    libraryChanged: (cb: () => void) => () => void
    settingsChanged: (cb: (s: Settings) => void) => () => void
    fullscreenChanged: (cb: (isFullscreen: boolean) => void) => () => void
    coverNeeded: (cb: (e: CoverNeededEvent) => void) => () => void
  }
}
