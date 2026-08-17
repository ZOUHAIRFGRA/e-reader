import { useEffect } from 'react'
import { pdfjs, PDF_CMAP_URL, PDF_STANDARD_FONT_DATA_URL, PDF_WASM_URL } from '@core/lib/pdfWorker'
import { unwrap, api } from '@platform/api'

const COVER_WIDTH = 400

/**
 * Main has no <canvas>, so PDF first-page thumbnails are generated here: on
 * import, main emits `cover:needed` for each new PDF; we render page 1 to an
 * offscreen canvas and upload the bytes back via library:saveCover.
 */
export function useCoverGenerator(): void {
  useEffect(() => {
    return api.on.coverNeeded(({ bookId }) => {
      void generateCover(bookId)
    })
  }, [])
}

async function generateCover(bookId: string): Promise<void> {
  try {
    // pdf.js only uses its fetch()-based stream for http/https/blob/data URLs;
    // a `book://` URL silently falls back to XHR, which Chromium then blocks
    // under CORS. Loading bytes over IPC sidesteps that entirely.
    const bytes = await unwrap(api.book.getBytes(bookId))
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(bytes),
      cMapUrl: PDF_CMAP_URL,
      cMapPacked: true,
      standardFontDataUrl: PDF_STANDARD_FONT_DATA_URL,
      wasmUrl: PDF_WASM_URL
    })
    const doc = await loadingTask.promise
    try {
      const page = await doc.getPage(1)
      const baseViewport = page.getViewport({ scale: 1 })
      const scale = COVER_WIDTH / baseViewport.width
      const viewport = page.getViewport({ scale })

      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      await page.render({ canvasContext: ctx, viewport, canvas }).promise

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', 0.85)
      )
      if (!blob) return

      const coverBytes = await blob.arrayBuffer()
      await api.library.saveCover(bookId, coverBytes, 'webp')
    } finally {
      await loadingTask.destroy()
    }
  } catch {
    // Cover generation is best-effort — the placeholder gradient cover stays if this fails
    // (e.g. an encrypted or malformed PDF that still passed the initial import validation).
  }
}
