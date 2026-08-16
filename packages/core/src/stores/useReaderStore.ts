import { create } from 'zustand'
import type { ViewMode, ZoomMode } from '@shared/types/progress'

interface ReaderState {
  chromeVisible: boolean
  viewMode: ViewMode
  zoomMode: ZoomMode
  zoomValue: number
  currentPage: number
  pageCount: number
  percent: number
  panelOpen: 'toc' | 'bookmarks' | 'notes' | 'search' | null
  /** Incremented by the toolbar's "add bookmark" button; readers watch it to
   *  add a bookmark at their current position without the store needing to
   *  know page/CFI details for both formats. */
  bookmarkRequestId: number

  showChrome: () => void
  hideChrome: () => void
  setViewMode: (mode: ViewMode) => void
  setZoom: (mode: ZoomMode, value?: number) => void
  setCurrentPage: (page: number) => void
  setPageCount: (count: number) => void
  setPercent: (percent: number) => void
  togglePanel: (panel: 'toc' | 'bookmarks' | 'notes' | 'search') => void
  requestBookmark: () => void
  reset: () => void
}

const initial = {
  chromeVisible: true,
  viewMode: 'continuous' as ViewMode,
  zoomMode: 'fitWidth' as ZoomMode,
  zoomValue: 1,
  currentPage: 0,
  pageCount: 0,
  percent: 0,
  panelOpen: null as ReaderState['panelOpen'],
  bookmarkRequestId: 0
}

export const useReaderStore = create<ReaderState>((set, get) => ({
  ...initial,
  showChrome: () => set({ chromeVisible: true }),
  hideChrome: () => set({ chromeVisible: false }),
  setViewMode: (viewMode) => set({ viewMode }),
  setZoom: (zoomMode, zoomValue) => set({ zoomMode, zoomValue: zoomValue ?? get().zoomValue }),
  setCurrentPage: (currentPage) => set({ currentPage }),
  setPageCount: (pageCount) => set({ pageCount }),
  setPercent: (percent) => set({ percent }),
  togglePanel: (panel) => set({ panelOpen: get().panelOpen === panel ? null : panel }),
  requestBookmark: () => set({ bookmarkRequestId: get().bookmarkRequestId + 1 }),
  reset: () => set(initial)
}))
