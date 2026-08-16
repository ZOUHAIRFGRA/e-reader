export type ViewMode = 'single' | 'continuous' | 'spread'
export type ZoomMode = 'fitWidth' | 'fitPage' | 'custom'

export interface PdfLocation {
  zoomMode: ZoomMode
  zoomValue: number
  viewMode: ViewMode
}

export interface ReadingProgress {
  bookId: string
  percent: number
  pageIndex: number | null
  pageOffset: number | null
  epubCfi: string | null
  epubHref: string | null
  location: PdfLocation | Record<string, unknown> | null
  isFinished: boolean
  updatedAt: number
}

export type ProgressPayload = Partial<
  Omit<ReadingProgress, 'bookId' | 'updatedAt'>
> & {
  percent: number
}
