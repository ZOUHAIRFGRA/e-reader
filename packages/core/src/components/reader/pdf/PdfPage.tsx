import { useEffect, useMemo, useRef } from 'react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { TextLayer, setLayerDimensions } from 'pdfjs-dist'
import type { Annotation } from '@shared/types/annotation'
import { colorValueFor } from '../panels/highlightColors'

interface PdfPageProps {
  doc: PDFDocumentProxy
  pageNumber: number
  width: number
  height: number
  highlights?: Annotation[]
}

/**
 * Owns one <canvas> plus a text layer for native selection. Cancels any
 * in-flight render before starting a new one — overlapping render() calls on
 * the same canvas is pdf.js's #1 source of flicker/errors.
 */
export function PdfPage({ doc, pageNumber, width, height, highlights }: PdfPageProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textLayerRef = useRef<HTMLDivElement>(null)
  const renderTaskRef = useRef<RenderTask | null>(null)
  const textLayerInstanceRef = useRef<TextLayer | null>(null)

  useEffect(() => {
    let cancelled = false
    const canvas = canvasRef.current
    const textLayerEl = textLayerRef.current
    if (!canvas || !textLayerEl) return

    void doc.getPage(pageNumber).then(async (page) => {
      if (cancelled) return
      const dpr = window.devicePixelRatio || 1
      const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width })
      canvas.width = Math.floor(viewport.width * dpr)
      canvas.height = Math.floor(viewport.height * dpr)
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      renderTaskRef.current?.cancel()
      const task = page.render({
        canvasContext: ctx,
        viewport,
        canvas,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined
      })
      renderTaskRef.current = task
      task.promise.catch(() => {
        // RenderingCancelledException is expected when scrolling fast / unmounting.
      })

      textLayerInstanceRef.current?.cancel()
      textLayerEl.replaceChildren()
      setLayerDimensions(textLayerEl, viewport)
      const textContent = await page.getTextContent()
      if (cancelled) return
      const textLayer = new TextLayer({ textContentSource: textContent, container: textLayerEl, viewport })
      textLayerInstanceRef.current = textLayer
      textLayer.render().catch(() => {
        // Cancelled mid-render, same as above.
      })
    })

    return () => {
      cancelled = true
      renderTaskRef.current?.cancel()
      textLayerInstanceRef.current?.cancel()
    }
  }, [doc, pageNumber, width])

  const rects = useMemo(
    () => highlights?.flatMap((a) => (a.pdfRects ?? []).map((r) => ({ ...r, color: a.color }))) ?? [],
    [highlights]
  )

  return (
    <div
      data-page-index={pageNumber - 1}
      className="pdf-page-container relative mx-auto flex items-center justify-center bg-[var(--reader-bg)] shadow-lg"
      style={{ width, height }}
    >
      <canvas ref={canvasRef} />
      <div ref={textLayerRef} className="textLayer" />
      <div className="pointer-events-none absolute inset-0">
        {rects.map((r, i) => (
          <div
            key={i}
            className="absolute mix-blend-multiply"
            style={{
              left: `${r.x * 100}%`,
              top: `${r.y * 100}%`,
              width: `${r.width * 100}%`,
              height: `${r.height * 100}%`,
              backgroundColor: colorValueFor(r.color),
              opacity: 0.4
            }}
          />
        ))}
      </div>
    </div>
  )
}
