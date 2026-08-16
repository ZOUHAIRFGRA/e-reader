export interface Bookmark {
  id: string
  bookId: string
  label: string | null
  pageIndex: number | null
  epubCfi: string | null
  percent: number
  createdAt: number
}

export type AnnotationType = 'highlight' | 'note' | 'underline'

// Fractions (0-1) of the page's unscaled viewport, so overlays stay aligned
// across zoom levels and window resizes.
export interface NormalizedRect {
  x: number
  y: number
  width: number
  height: number
}

export interface Annotation {
  id: string
  bookId: string
  type: AnnotationType
  color: string
  selectedText: string | null
  note: string | null
  pageIndex: number | null
  epubCfiStart: string | null
  epubCfiEnd: string | null
  pdfRects: NormalizedRect[] | null
  percent: number
  createdAt: number
  updatedAt: number
}

export interface Shelf {
  id: string
  name: string
  color: string | null
  icon: string | null
  sortOrder: number
  createdAt: number
}
