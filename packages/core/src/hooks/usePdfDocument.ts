import { useEffect, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { pdfjs, PDF_CMAP_URL, PDF_STANDARD_FONT_DATA_URL, PDF_WASM_URL } from '@core/lib/pdfWorker'
import { unwrap, api } from '@platform/api'

export interface PdfPageGeometry {
  width: number
  height: number
}

interface PdfDocumentState {
  doc: PDFDocumentProxy | null
  pageGeometries: PdfPageGeometry[]
  loading: boolean
  error: string | null
}

/**
 * Loads a PDF and precomputes each page's natural size at scale 1.
 *
 * pdf.js only uses its fetch()-based network stream for http/https/blob/data
 * URLs — for any other scheme (our `book://`) it silently falls back to an
 * XMLHttpRequest-based stream, which Chromium then blocks under CORS with no
 * way to allow it via privileged-scheme registration. So instead of streaming
 * from a `book://` URL, we pull the whole file as bytes over IPC (main already
 * has `book:getBytes` for exactly this) and hand pdf.js an in-memory buffer.
 */
export function usePdfDocument(bookId: string | null): PdfDocumentState {
  const [state, setState] = useState<PdfDocumentState>({
    doc: null,
    pageGeometries: [],
    loading: true,
    error: null
  })

  useEffect(() => {
    if (!bookId) return
    let cancelled = false
    let loadingTask: ReturnType<typeof pdfjs.getDocument> | null = null

    void unwrap(api.book.getBytes(bookId))
      .then((bytes) => {
        if (cancelled) return null
        loadingTask = pdfjs.getDocument({
          data: new Uint8Array(bytes),
          cMapUrl: PDF_CMAP_URL,
          cMapPacked: true,
          standardFontDataUrl: PDF_STANDARD_FONT_DATA_URL,
          wasmUrl: PDF_WASM_URL
        })
        return loadingTask.promise
      })
      .then(async (doc) => {
        if (!doc || cancelled) return
        const geometries: PdfPageGeometry[] = []
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i)
          const viewport = page.getViewport({ scale: 1 })
          geometries.push({ width: viewport.width, height: viewport.height })
        }
        if (!cancelled) {
          setState({ doc, pageGeometries: geometries, loading: false, error: null })
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setState({ doc: null, pageGeometries: [], loading: false, error: err.message })
      })

    return () => {
      cancelled = true
      void loadingTask?.destroy()
    }
  }, [bookId])

  return state
}
