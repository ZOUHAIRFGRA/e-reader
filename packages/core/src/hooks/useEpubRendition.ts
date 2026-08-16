import { useEffect, useRef, useState } from 'react'
import ePub, { type Book, type Rendition, type NavItem } from 'epubjs'
import { unwrap, api } from '@platform/api'
import type { EpubTypography, ReaderTheme } from '@shared/types/settings'

export interface EpubLocation {
  cfi: string
  href: string
  percentage: number | null
}

interface EpubRenditionState {
  book: Book | null
  rendition: Rendition | null
  toc: NavItem[]
  loading: boolean
  error: string | null
}

const READER_THEME_STYLES: Record<ReaderTheme, { bg: string; fg: string }> = {
  light: { bg: '#ffffff', fg: '#1a1a1a' },
  sepia: { bg: '#f4ecd8', fg: '#5b4636' },
  night: { bg: '#141414', fg: '#c9c9c9' }
}

function applyTheme(rendition: Rendition, theme: ReaderTheme, typography: EpubTypography): void {
  const { bg, fg } = READER_THEME_STYLES[theme]
  const fontFamily =
    typography.fontFamily === 'serif'
      ? 'Georgia, "Source Serif 4", serif'
      : typography.fontFamily === 'sans'
        ? 'Inter, ui-sans-serif, sans-serif'
        : 'inherit'

  rendition.themes.default({
    body: {
      background: `${bg} !important`,
      color: `${fg} !important`,
      'font-family': `${fontFamily} !important`,
      'line-height': `${typography.lineHeight} !important`,
      padding: `0 ${typography.margin}px !important`,
      'text-align': typography.justify ? 'justify !important' : 'left !important'
    },
    a: { color: `${fg} !important` }
  })
  rendition.themes.fontSize(`${typography.fontSize}%`)
}

/**
 * Owns the epub.js Book + Rendition lifecycle. Loaded from bytes (not a
 * book:// URL) for the same reason PDFs are: epub.js's zip/XHR loading path
 * fights with custom Electron protocols.
 */
export function useEpubRendition(
  bookId: string | null,
  containerRef: React.RefObject<HTMLDivElement | null>,
  readerTheme: ReaderTheme,
  typography: EpubTypography
): EpubRenditionState {
  const [state, setState] = useState<EpubRenditionState>({
    book: null,
    rendition: null,
    toc: [],
    loading: true,
    error: null
  })
  const renditionRef = useRef<Rendition | null>(null)

  useEffect(() => {
    if (!bookId || !containerRef.current) return
    let cancelled = false
    let book: Book | null = null

    void unwrap(api.book.getBytes(bookId))
      .then((bytes) => {
        if (cancelled || !containerRef.current) return
        book = ePub(bytes)
        const rendition = book.renderTo(containerRef.current, {
          width: '100%',
          height: '100%',
          flow: 'paginated',
          spread: 'auto',
          allowScriptedContent: false
        })
        renditionRef.current = rendition

        return Promise.all([rendition.display(), book.loaded.navigation]).then(([, nav]) => {
          if (cancelled) return
          setState({ book, rendition, toc: nav.toc, loading: false, error: null })
          // Locations power percent-based progress; generated in the background
          // and cached by the caller once ready (see percentageFromCfi below).
          void book?.locations.generate(1200)
        })
      })
      .catch((err: Error) => {
        if (!cancelled) setState((s) => ({ ...s, loading: false, error: err.message }))
      })

    return () => {
      cancelled = true
      renditionRef.current?.destroy()
      renditionRef.current = null
      void book?.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId])

  useEffect(() => {
    if (state.rendition) applyTheme(state.rendition, readerTheme, typography)
  }, [state.rendition, readerTheme, typography])

  return state
}
