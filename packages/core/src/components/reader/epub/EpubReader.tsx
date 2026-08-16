import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Contents, Location } from 'epubjs'
import { useEpubRendition } from '@core/hooks/useEpubRendition'
import { useDebouncedPersist } from '@core/hooks/useDebouncedPersist'
import { useBookmarks } from '@core/hooks/useBookmarks'
import { useAnnotations } from '@core/hooks/useAnnotations'
import { useReaderStore } from '@core/stores/useReaderStore'
import { useSettingsStore } from '@core/stores/useSettingsStore'
import { api } from '@platform/api'
import type { ProgressPayload } from '@shared/types/progress'
import { EpubTocPanel } from './EpubTocPanel'
import { BookmarksPanel } from '../panels/BookmarksPanel'
import { NotesPanel } from '../panels/NotesPanel'
import { SelectionToolbar } from '../panels/SelectionToolbar'
import { colorValueFor } from '../panels/highlightColors'

interface EpubReaderProps {
  bookId: string
  initialCfi: string | null
  initialHref: string | null
}

export function EpubReader({ bookId, initialCfi, initialHref }: EpubReaderProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const restoredRef = useRef(false)

  const readerTheme = useSettingsStore((s) => s.settings.readerTheme)
  const typography = useSettingsStore((s) => s.settings.epub)
  const setPercent = useReaderStore((s) => s.setPercent)
  const panelOpen = useReaderStore((s) => s.panelOpen)
  const togglePanel = useReaderStore((s) => s.togglePanel)
  const bookmarkRequestId = useReaderStore((s) => s.bookmarkRequestId)
  const { bookmarks, add: addBookmark, remove: removeBookmark } = useBookmarks(bookId)
  const { annotations, add: addAnnotation, remove: removeAnnotation } = useAnnotations(bookId)
  const lastHandledBookmarkRequest = useRef(bookmarkRequestId)
  const currentLocationRef = useRef<{ cfi: string; percent: number } | null>(null)
  const [pendingSelection, setPendingSelection] = useState<{
    cfiRange: string
    text: string
    x: number
    y: number
  } | null>(null)

  const { book, rendition, toc, loading, error } = useEpubRendition(
    bookId,
    containerRef,
    readerTheme,
    typography
  )

  const { schedule, flush } = useDebouncedPersist<ProgressPayload>((payload) => {
    void api.progress.save(bookId, payload)
  })

  useEffect(() => () => flush(), [flush])

  // Restore the saved position exactly once, after the rendition exists —
  // wrapped in try/catch because a CFI from a re-imported/edited file can
  // throw rather than just failing to resolve.
  useLayoutEffect(() => {
    if (!rendition || restoredRef.current) return
    restoredRef.current = true
    if (initialCfi) {
      rendition.display(initialCfi).catch(() => {
        if (initialHref) rendition.display(initialHref).catch(() => rendition.display())
      })
    }
  }, [rendition, initialCfi, initialHref])

  useEffect(() => {
    if (!rendition || !book) return

    const onRelocated = (location: Location): void => {
      const cfi = location.start.cfi
      const href = location.start.href
      const percentage = book.locations.length()
        ? book.locations.percentageFromCfi(cfi)
        : location.start.percentage
      setPercent(percentage)
      currentLocationRef.current = { cfi, percent: percentage }
      schedule({ percent: percentage, epubCfi: cfi, epubHref: href })
    }

    rendition.on('relocated', onRelocated)
    return () => rendition.off('relocated', onRelocated)
  }, [rendition, book, schedule, setPercent])

  useEffect(() => {
    if (bookmarkRequestId === lastHandledBookmarkRequest.current) return
    lastHandledBookmarkRequest.current = bookmarkRequestId
    const loc = currentLocationRef.current
    if (!loc) return
    void addBookmark({ pageIndex: null, epubCfi: loc.cfi, percent: loc.percent, label: null })
  }, [bookmarkRequestId, addBookmark])

  // Text selection happens inside epub.js's per-section iframe; translate the
  // in-iframe selection rect into page coordinates using the iframe's own
  // bounding box so the floating toolbar lines up with what the user selected.
  useEffect(() => {
    if (!rendition) return
    const onSelected = (cfiRange: string, contents: Contents): void => {
      const sel = contents.window.getSelection()
      const text = sel?.toString().trim()
      if (!sel || sel.rangeCount === 0 || !text) return
      const rect = sel.getRangeAt(0).getBoundingClientRect()
      const frameEl = contents.document.defaultView?.frameElement as HTMLElement | null
      const frameRect = frameEl?.getBoundingClientRect()
      setPendingSelection({
        cfiRange,
        text,
        x: (frameRect?.left ?? 0) + rect.left + rect.width / 2,
        y: (frameRect?.top ?? 0) + rect.top
      })
    }
    rendition.on('selected', onSelected)
    return () => rendition.off('selected', onSelected)
  }, [rendition])

  const clearSelection = (): void => {
    setPendingSelection(null)
  }

  // epub.js's own highlight overlays are per-view and vanish on every page
  // turn, so re-apply all saved highlights each time a section (re-)renders.
  useEffect(() => {
    if (!rendition) return
    const applyHighlights = (): void => {
      for (const a of annotations) {
        if (!a.epubCfiStart) continue
        try {
          rendition.annotations.highlight(a.epubCfiStart, {}, undefined, 'epub-highlight', {
            fill: colorValueFor(a.color),
            'fill-opacity': '0.35'
          })
        } catch {
          // A highlight whose CFI no longer resolves (edited file) is skipped rather than crashing the reader.
        }
      }
    }
    rendition.on('rendered', applyHighlights)
    applyHighlights()
    return () => rendition.off('rendered', applyHighlights)
  }, [rendition, annotations])

  // epub.js renders content into an iframe, so the app's global keydown
  // listener never sees these — forward page turns from inside each view.
  useEffect(() => {
    if (!rendition) return
    const onKeyup = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowLeft') void rendition.prev()
      else if (e.key === 'ArrowRight' || e.key === ' ') void rendition.next()
    }
    rendition.on('keyup', onKeyup)
    const onWindowKeyup = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowLeft') void rendition.prev()
      else if (e.key === 'ArrowRight') void rendition.next()
    }
    window.addEventListener('keyup', onWindowKeyup)
    return () => {
      rendition.off('keyup', onKeyup)
      window.removeEventListener('keyup', onWindowKeyup)
    }
  }, [rendition])

  if (error) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-red-400">
        Failed to load EPUB: {error}
      </div>
    )
  }

  return (
    <div className="relative h-full w-full">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-[var(--color-fg-muted)]">
          Loading…
        </div>
      )}
      <div ref={containerRef} className="h-full w-full" />
      {panelOpen === 'toc' && (
        <EpubTocPanel
          toc={toc}
          onNavigate={(href) => {
            void rendition?.display(href)
            togglePanel('toc')
          }}
        />
      )}
      {panelOpen === 'bookmarks' && (
        <BookmarksPanel
          bookmarks={bookmarks}
          onDelete={removeBookmark}
          onNavigate={(b) => {
            if (b.epubCfi) void rendition?.display(b.epubCfi)
            togglePanel('bookmarks')
          }}
        />
      )}
      {panelOpen === 'notes' && (
        <NotesPanel
          annotations={annotations}
          onDelete={removeAnnotation}
          onNavigate={(a) => {
            if (a.epubCfiStart) void rendition?.display(a.epubCfiStart)
            togglePanel('notes')
          }}
        />
      )}
      {pendingSelection && (
        <SelectionToolbar
          position={{ x: pendingSelection.x, y: pendingSelection.y }}
          onDismiss={clearSelection}
          onHighlight={(color) => {
            const percent = book?.locations.length()
              ? book.locations.percentageFromCfi(pendingSelection.cfiRange)
              : (currentLocationRef.current?.percent ?? 0)
            void addAnnotation({
              type: 'highlight',
              color,
              selectedText: pendingSelection.text,
              note: null,
              pageIndex: null,
              epubCfiStart: pendingSelection.cfiRange,
              epubCfiEnd: null,
              pdfRects: null,
              percent
            })
            clearSelection()
          }}
          onNote={(color, note) => {
            const percent = book?.locations.length()
              ? book.locations.percentageFromCfi(pendingSelection.cfiRange)
              : (currentLocationRef.current?.percent ?? 0)
            void addAnnotation({
              type: 'note',
              color,
              selectedText: pendingSelection.text,
              note,
              pageIndex: null,
              epubCfiStart: pendingSelection.cfiRange,
              epubCfiEnd: null,
              pdfRects: null,
              percent
            })
            clearSelection()
          }}
        />
      )}
    </div>
  )
}
