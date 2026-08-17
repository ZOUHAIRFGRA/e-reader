import { nanoid } from 'nanoid'
import { getDb, type WebBookRow } from './db'
import { writeBookFile } from './opfs'
import { sha256Hex } from './config'
import { push } from './sync'
import { importProgressBus, importFinishedBus, libraryChangedBus, coverNeededBus } from './eventBuses'

export { importProgressBus, importFinishedBus, libraryChangedBus }

// Drag-and-drop delivers real File objects, but EReaderApi.library.importPaths
// takes string paths (designed for Electron's native-path model). Rather than
// changing packages/core, dropped files are registered here under a synthetic
// "path" and importPaths just looks them back up — the desktop platformApi
// resolves real paths via window.dropFiles instead; see useDropImport.ts.
const droppedFileRegistry = new Map<string, File>()

export function registerDroppedFiles(files: File[]): string[] {
  return files.map((file) => {
    const key = `webfile://${nanoid()}`
    droppedFileRegistry.set(key, file)
    return key
  })
}

// No real metadata extraction yet (unlike desktop's pdf.js/epub.js-backed
// parsers) — filename minus extension only. Good enough to prove the import
// pipeline end-to-end; real parsing is a follow-up, not a blocker for it.
function titleFromFileName(name: string): string {
  return name.replace(/\.(pdf|epub)$/i, '')
}

async function importSingleFile(file: File): Promise<{ bookId: string; needsCover: boolean }> {
  const buf = await file.arrayBuffer()
  const hash = await sha256Hex(buf)
  const format = file.name.toLowerCase().endsWith('.epub') ? 'epub' : 'pdf'
  const now = Date.now()

  const book: WebBookRow = {
    id: nanoid(),
    title: titleFromFileName(file.name),
    author: null,
    publisher: null,
    language: null,
    isbn: null,
    description: null,
    format,
    fileName: file.name,
    fileSize: buf.byteLength,
    pageCount: null,
    coverUrl: null,
    hasCover: false,
    addedAt: now,
    updatedAt: now,
    lastOpenedAt: null,
    isFavorite: false,
    isArchived: false,
    isMissing: false,
    fileHash: hash,
    rating: null,
    metadataJson: null,
    downloadedLocally: true,
    deletedAt: null
  }

  await writeBookFile(book.id, buf)
  const db = await getDb()
  await db.put('books', book)
  await db.put('progress', {
    bookId: book.id,
    percent: 0,
    pageIndex: null,
    pageOffset: null,
    epubCfi: null,
    epubHref: null,
    location: null,
    isFinished: false,
    updatedAt: now
  })

  // EPUB covers are extracted from embedded metadata at import time (not
  // built for the web importer yet); PDFs have no such metadata, so their
  // first-page thumbnail is rendered async via useCoverGenerator, same as
  // desktop.
  return { bookId: book.id, needsCover: format === 'pdf' }
}

function importFiles(files: File[]): { jobId: string } {
  const jobId = nanoid()
  void (async () => {
    let done = 0
    const failed: { file: string; reason: string }[] = []
    for (const file of files) {
      importProgressBus.emit({ jobId, done, total: files.length, currentFile: file.name })
      try {
        const { bookId, needsCover } = await importSingleFile(file)
        if (needsCover) coverNeededBus.emit({ bookId })
      } catch (err) {
        failed.push({ file: file.name, reason: err instanceof Error ? err.message : String(err) })
      }
      done++
    }
    importFinishedBus.emit({ jobId, added: files.length - failed.length, skipped: 0, failed })
    libraryChangedBus.emit()
    void push().catch(() => {})
  })()
  return { jobId }
}

export function importPaths(paths: string[]): { jobId: string } {
  const files = paths.map((p) => droppedFileRegistry.get(p)).filter((f): f is File => Boolean(f))
  paths.forEach((p) => droppedFileRegistry.delete(p))
  return importFiles(files)
}

export function pickFiles(): Promise<{ jobId: string }> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.accept = '.pdf,.epub'
    input.addEventListener('change', () => {
      const files = Array.from(input.files ?? [])
      resolve(importFiles(files))
    })
    input.addEventListener('cancel', () => {
      const jobId = nanoid()
      importFinishedBus.emit({ jobId, added: 0, skipped: 0, failed: [] })
      resolve({ jobId })
    })
    input.click()
  })
}
