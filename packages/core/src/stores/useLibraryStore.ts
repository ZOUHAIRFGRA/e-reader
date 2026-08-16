import { create } from 'zustand'
import type { BookWithProgress, LibraryQuery, LibrarySortField, SortDirection } from '@shared/types/book'
import { unwrap, api } from '@platform/api'

export type ViewMode = 'grid' | 'list'

interface LibraryState {
  books: BookWithProgress[]
  total: number
  recent: BookWithProgress[]
  loading: boolean
  search: string
  sort: LibrarySortField
  dir: SortDirection
  viewMode: ViewMode
  importActive: boolean
  importProgress: { done: number; total: number; currentFile: string } | null

  setSearch: (search: string) => void
  setSort: (sort: LibrarySortField) => void
  setViewMode: (mode: ViewMode) => void
  refresh: () => Promise<void>
  refreshRecent: () => Promise<void>
  pickAndImport: () => Promise<void>
  importPaths: (paths: string[]) => Promise<void>
}

export const useLibraryStore = create<LibraryState>((set, get) => {
  let subscribed = false

  function ensureSubscriptions(): void {
    if (subscribed) return
    subscribed = true
    api.on.importProgress((e) => {
      set({ importActive: true, importProgress: e })
    })
    api.on.importFinished(() => {
      set({ importActive: false, importProgress: null })
      void get().refresh()
      void get().refreshRecent()
    })
    api.on.libraryChanged(() => {
      void get().refresh()
      void get().refreshRecent()
    })
  }

  ensureSubscriptions()

  const buildQuery = (): LibraryQuery => ({
    search: get().search || undefined,
    sort: get().sort,
    dir: get().dir
  })

  return {
    books: [],
    total: 0,
    recent: [],
    loading: false,
    search: '',
    sort: 'lastRead',
    dir: 'desc',
    viewMode: 'grid',
    importActive: false,
    importProgress: null,

    setSearch: (search) => {
      set({ search })
      void get().refresh()
    },
    setSort: (sort) => {
      const dir: SortDirection = sort === 'title' || sort === 'author' ? 'asc' : 'desc'
      set({ sort, dir })
      void get().refresh()
    },
    setViewMode: (viewMode) => set({ viewMode }),

    refresh: async () => {
      set({ loading: true })
      try {
        const result = await unwrap(api.library.list(buildQuery()))
        set({ books: result.items, total: result.total })
      } finally {
        set({ loading: false })
      }
    },

    refreshRecent: async () => {
      const recent = await unwrap(api.progress.recent(8))
      set({ recent })
    },

    pickAndImport: async () => {
      set({ importActive: true })
      await unwrap(api.library.pickFiles())
    },

    importPaths: async (paths) => {
      if (paths.length === 0) return
      set({ importActive: true })
      await unwrap(api.library.importPaths(paths))
    }
  }
})
