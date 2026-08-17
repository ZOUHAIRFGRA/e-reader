import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { usePdfDocument } from '@core/hooks/usePdfDocument'
import { useDebouncedPersist } from '@core/hooks/useDebouncedPersist'
import { useBookmarks } from '@core/hooks/useBookmarks'
import { useAnnotations } from '@core/hooks/useAnnotations'
import { useReaderStore } from '@core/stores/useReaderStore'
import { useSettingsStore } from '@core/stores/useSettingsStore'
import { api } from '@platform/api'
import type { ProgressPayload } from '@shared/types/progress'
import { PdfPage } from './PdfPage'
import { BookmarksPanel } from '../panels/BookmarksPanel'
import { NotesPanel } from '../panels/NotesPanel'
import { SelectionToolbar } from '../panels/SelectionToolbar'

const PAGE_GAP = 24

interface PdfReaderProps {
  bookId: string
  initialPageIndex: number
  initialPageOffset: number
}

export function PdfReader({
  bookId,
  initialPageIndex,
  initialPageOffset
}: PdfReaderProps): React.JSX.Element {
  const { doc, pageGeometries, loading, error } = usePdfDocument(bookId)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const resizeObserverRef = useRef<ResizeObserver | null>(null)
  const [containerWidth, setContainerWidth] = useState(800)
  const restoredRef = useRef(false)

  const setPageCount = useReaderStore((s) => s.setPageCount)
  const setCurrentPage = useReaderStore((s) => s.setCurrentPage)
  const setPercent = useReaderStore((s) => s.setPercent)
  const panelOpen = useReaderStore((s) => s.panelOpen)
  const togglePanel = useReaderStore((s) => s.togglePanel)
  const bookmarkRequestId = useReaderStore((s) => s.bookmarkRequestId)
  const viewMode = useReaderStore((s) => s.viewMode)
  const setViewMode = useReaderStore((s) => s.setViewMode)
  const defaultViewMode = useSettingsStore((s) => s.settings.defaultViewMode)
  const { bookmarks, add: addBookmark, remove: removeBookmark } = useBookmarks(bookId)
  const { annotations, add: addAnnotation, remove: removeAnnotation } = useAnnotations(bookId)
  const lastHandledBookmarkRequest = useRef(bookmarkRequestId)
  const [pendingSelection, setPendingSelection] = useState<{
    text: string
    pageIndex: number
    percent: number
    x: number
    y: number
    rects: { x: number; y: number; width: number; height: number }[]
  } | null>(null)

  // Seed the view mode from Settings once per book open — the reader store
  // itself resets to 'continuous' on every navigation, so this can't just be
  // the store's initial value.
  useEffect(() => {
    if (defaultViewMode === 'spread') setViewMode('spread')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A plain useEffect(..., []) here would only ever run once, after this
  // component's very *first* commit — which renders the "Loading…" branch
  // below (containerRef isn't attached to anything yet) while the PDF
  // document loads. Since this component never remounts once doc resolves,
  // that effect would never re-fire to attach to the real scroll container
  // that appears later, leaving containerWidth stuck at the 800px fallback
  // forever — pages then render far wider than a narrow viewport. A
  // callback ref fires exactly when the node actually mounts (or unmounts),
  // regardless of which render that happens on.
  const setContainerRef = useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el
    resizeObserverRef.current?.disconnect()
    resizeObserverRef.current = null
    if (!el) return
    setContainerWidth(Math.min(el.clientWidth - 48, 1000))
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w) setContainerWidth(Math.min(w - 48, 1000))
    })
    ro.observe(el)
    resizeObserverRef.current = ro
  }, [])

  useEffect(() => () => resizeObserverRef.current?.disconnect(), [])

  const isSpread = viewMode === 'spread'
  const pageWidth = isSpread ? (containerWidth - PAGE_GAP) / 2 : containerWidth
  const renderedHeights = useMemo(
    () => pageGeometries.map((g) => (pageWidth / g.width) * g.height),
    [pageGeometries, pageWidth]
  )

  // In spread mode, page 1 (the cover) is shown alone, then pages are paired
  // up two-per-row like an open book: [0], [1,2], [3,4], ...
  const rows = useMemo(() => {
    if (!isSpread) return pageGeometries.map((_, i) => [i])
    const result: number[][] = []
    let i = 0
    if (pageGeometries.length > 0) {
      result.push([0])
      i = 1
    }
    while (i < pageGeometries.length) {
      if (i + 1 < pageGeometries.length) {
        result.push([i, i + 1])
        i += 2
      } else {
        result.push([i])
        i += 1
      }
    }
    return result
  }, [pageGeometries.length, isSpread])

  const pageToRow = useMemo(() => {
    const map = new Map<number, number>()
    rows.forEach((row, rowIndex) => row.forEach((p) => map.set(p, rowIndex)))
    return map
  }, [rows])

  const rowHeights = useMemo(
    () => rows.map((row) => Math.max(...row.map((p) => renderedHeights[p] ?? 800))),
    [rows, renderedHeights]
  )

  const annotationsByPage = useMemo(() => {
    const map = new Map<number, typeof annotations>()
    for (const a of annotations) {
      if (a.pageIndex == null || !a.pdfRects) continue
      const list = map.get(a.pageIndex)
      if (list) list.push(a)
      else map.set(a.pageIndex, [a])
    }
    return map
  }, [annotations])

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => containerRef.current,
    estimateSize: (i) => (rowHeights[i] ?? 800) + PAGE_GAP,
    overscan: 2
  })

  useEffect(() => {
    if (doc) setPageCount(doc.numPages)
  }, [doc, setPageCount])

  // Restore the saved position exactly once, after the virtualizer has real
  // measurements to scroll against.
  useLayoutEffect(() => {
    if (restoredRef.current || pageGeometries.length === 0) return
    restoredRef.current = true
    if (initialPageIndex > 0 || initialPageOffset > 0) {
      const rowIndex = pageToRow.get(initialPageIndex) ?? 0
      requestAnimationFrame(() => {
        virtualizer.scrollToIndex(rowIndex, { align: 'start' })
        requestAnimationFrame(() => {
          const el = containerRef.current
          const height = renderedHeights[initialPageIndex] ?? 0
          if (el && height) el.scrollTop += initialPageOffset * height
        })
      })
    }
  }, [pageGeometries.length, initialPageIndex, initialPageOffset, virtualizer, renderedHeights, pageToRow])

  const { schedule, flush } = useDebouncedPersist<ProgressPayload>((payload) => {
    void api.progress.save(bookId, payload)
  })

  useEffect(() => {
    return () => flush()
  }, [flush])

  useEffect(() => {
    if (bookmarkRequestId === lastHandledBookmarkRequest.current) return
    lastHandledBookmarkRequest.current = bookmarkRequestId
    const { currentPage, percent } = useReaderStore.getState()
    void addBookmark({ pageIndex: currentPage, epubCfi: null, percent, label: null })
  }, [bookmarkRequestId, addBookmark])

  const handleScroll = (): void => {
    const el = containerRef.current
    if (!el || rows.length === 0) return
    const items = virtualizer.getVirtualItems()
    if (items.length === 0) return
    const centerY = el.scrollTop + el.clientHeight / 3
    const current = items.find((it) => it.start <= centerY && it.start + it.size > centerY) ?? items[0]
    const pageIndex = rows[current.index][0]
    const rowHeight = rowHeights[current.index] ?? 1
    const offset = Math.max(0, Math.min(1, (centerY - current.start) / rowHeight))
    const percent = (current.index + offset) / rows.length

    setCurrentPage(pageIndex)
    setPercent(percent)
    schedule({ percent, pageIndex, pageOffset: offset })
  }

  const handleMouseUp = (): void => {
    const sel = window.getSelection()
    const text = sel?.toString().trim()
    if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !text) {
      setPendingSelection(null)
      return
    }
    const range = sel.getRangeAt(0)
    const node = range.commonAncestorContainer
    const el = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement
    const pageEl = el?.closest<HTMLElement>('[data-page-index]')
    if (!pageEl) {
      setPendingSelection(null)
      return
    }
    const pageIndex = Number(pageEl.dataset.pageIndex)
    const rect = range.getBoundingClientRect()
    const percent = pageGeometries.length > 0 ? pageIndex / pageGeometries.length : 0
    const pageRect = pageEl.getBoundingClientRect()
    const rects = Array.from(range.getClientRects())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => ({
        x: (r.left - pageRect.left) / pageRect.width,
        y: (r.top - pageRect.top) / pageRect.height,
        width: r.width / pageRect.width,
        height: r.height / pageRect.height
      }))
    setPendingSelection({
      text,
      pageIndex,
      percent,
      x: rect.left + rect.width / 2,
      y: rect.top,
      rects
    })
  }

  const clearSelection = (): void => {
    window.getSelection()?.removeAllRanges()
    setPendingSelection(null)
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-red-400">
        Failed to load PDF: {error}
      </div>
    )
  }

  if (loading || !doc) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-[var(--color-fg-muted)]">
        Loading…
      </div>
    )
  }

  return (
    <div className="relative h-full w-full">
      <div
        ref={setContainerRef}
        onScroll={handleScroll}
        onMouseUp={handleMouseUp}
        className="h-full overflow-y-auto px-6 py-8"
      >
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {virtualizer.getVirtualItems().map((item) => (
            <div
              key={item.key}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${item.start}px)`
              }}
            >
              <div className="flex items-start justify-center" style={{ gap: PAGE_GAP }}>
                {rows[item.index]?.map((pageIndex) => (
                  <PdfPage
                    key={pageIndex}
                    doc={doc}
                    pageNumber={pageIndex + 1}
                    width={pageWidth}
                    height={renderedHeights[pageIndex] ?? 800}
                    highlights={annotationsByPage.get(pageIndex)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {panelOpen === 'bookmarks' && (
        <BookmarksPanel
          bookmarks={bookmarks}
          onDelete={removeBookmark}
          onNavigate={(b) => {
            if (b.pageIndex != null) {
              virtualizer.scrollToIndex(pageToRow.get(b.pageIndex) ?? 0, { align: 'start' })
            }
            togglePanel('bookmarks')
          }}
        />
      )}
      {panelOpen === 'notes' && (
        <NotesPanel
          annotations={annotations}
          onDelete={removeAnnotation}
          onNavigate={(a) => {
            if (a.pageIndex != null) {
              virtualizer.scrollToIndex(pageToRow.get(a.pageIndex) ?? 0, { align: 'start' })
            }
            togglePanel('notes')
          }}
        />
      )}
      {pendingSelection && (
        <SelectionToolbar
          position={{ x: pendingSelection.x, y: pendingSelection.y }}
          onDismiss={clearSelection}
          onHighlight={(color) => {
            void addAnnotation({
              type: 'highlight',
              color,
              selectedText: pendingSelection.text,
              note: null,
              pageIndex: pendingSelection.pageIndex,
              epubCfiStart: null,
              epubCfiEnd: null,
              pdfRects: pendingSelection.rects,
              percent: pendingSelection.percent
            })
            clearSelection()
          }}
          onNote={(color, note) => {
            void addAnnotation({
              type: 'note',
              color,
              selectedText: pendingSelection.text,
              note,
              pageIndex: pendingSelection.pageIndex,
              epubCfiStart: null,
              epubCfiEnd: null,
              pdfRects: pendingSelection.rects,
              percent: pendingSelection.percent
            })
            clearSelection()
          }}
        />
      )}
    </div>
  )
}
