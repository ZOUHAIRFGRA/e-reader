import { readFile } from 'fs/promises'
import { basename, extname } from 'path'

export interface PdfMeta {
  title: string
  author: string | null
  pageCount: number
}

function titleFromFileName(filePath: string): string {
  const base = basename(filePath, extname(filePath))
  return base
    .replace(/[_\.]+/g, ' ')
    .replace(/^\d+[\s.-]*/, '')
    .trim()
}

/**
 * Runs pdf.js in the main process (legacy Node build, no DOM/worker needed) to
 * pull the page count and Info dictionary at import time.
 */
export async function extractPdfMeta(filePath: string): Promise<PdfMeta> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const data = await readFile(filePath)
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(data),
    useWorkerFetch: false,
    disableFontFace: true
  })
  const doc = await loadingTask.promise
  try {
    const info = (await doc.getMetadata()).info as Record<string, unknown>
    const rawTitle = typeof info.Title === 'string' ? info.Title.trim() : ''
    const title = rawTitle && !/^untitled$/i.test(rawTitle) ? rawTitle : titleFromFileName(filePath)
    const author = typeof info.Author === 'string' && info.Author.trim() ? info.Author.trim() : null
    return { title, author, pageCount: doc.numPages }
  } finally {
    await loadingTask.destroy()
  }
}
