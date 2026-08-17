import { copyFile, mkdir, stat } from 'fs/promises'
import { basename, join } from 'path'
import { nanoid } from 'nanoid'
import type { BrowserWindow } from 'electron'
import { EVENTS } from '@shared/ipc-channels'
import type { CoverNeededEvent, ImportFinishedEvent, ImportProgressEvent } from '@shared/types/book'
import { detectFormat, MAX_FILE_SIZE_BYTES } from './fileTypes'
import { hashFile } from './hash'
import { extractPdfMeta } from './metadata/pdf.meta'
import { extractEpubMeta } from './metadata/epub.meta'
import { writeCover } from './covers/store'
import { booksRepo } from '../db/repositories/books.repo'
import type { AppPaths } from '../paths'

const CONCURRENCY = 3

export async function importPaths(
  paths: string[],
  appPaths: AppPaths,
  win: BrowserWindow
): Promise<void> {
  const jobId = nanoid()
  let done = 0
  const total = paths.length
  const failed: { file: string; reason: string }[] = []
  let added = 0
  let skipped = 0

  const send = <T>(channel: string, payload: T): void => {
    if (!win.isDestroyed()) win.webContents.send(channel, payload)
  }

  const queue = [...paths]
  const workers = Array.from({ length: Math.min(CONCURRENCY, paths.length) }, () =>
    (async function worker() {
      while (queue.length > 0) {
        const filePath = queue.shift()
        if (!filePath) break
        try {
          const result = await importOne(filePath, appPaths)
          if (result.status === 'added') {
            added++
            if (result.needsCover) {
              const event: CoverNeededEvent = { bookId: result.bookId }
              send(EVENTS.coverNeeded, event)
            }
          } else {
            skipped++
          }
        } catch (err) {
          failed.push({ file: basename(filePath), reason: (err as Error).message })
        }
        done++
        const progress: ImportProgressEvent = { jobId, done, total, currentFile: basename(filePath) }
        send(EVENTS.importProgress, progress)
      }
    })()
  )

  await Promise.all(workers)

  const finished: ImportFinishedEvent = { jobId, added, skipped, failed }
  send(EVENTS.importFinished, finished)
  if (added > 0) send(EVENTS.libraryChanged, { reason: 'import' })
}

type ImportOneResult =
  | { status: 'skipped' }
  | { status: 'added'; bookId: string; needsCover: boolean }

async function importOne(filePath: string, appPaths: AppPaths): Promise<ImportOneResult> {
  const st = await stat(filePath)
  if (!st.isFile()) throw new Error('Not a regular file')
  if (st.size > MAX_FILE_SIZE_BYTES) throw new Error('File too large')

  const format = detectFormat(filePath)
  if (!format) throw new Error('Unsupported or corrupt file (not a valid PDF/EPUB)')

  const fileHash = await hashFile(filePath)
  if (booksRepo.findByHash(fileHash)) return { status: 'skipped' }

  const destDir = join(appPaths.libraryDir, fileHash.slice(0, 2))
  await mkdir(destDir, { recursive: true })
  const safeName = basename(filePath).replace(/[/\\?%*:|"<>]/g, '_')
  const destPath = join(destDir, `${fileHash.slice(0, 8)}-${safeName}`)
  await copyFile(filePath, destPath)

  if (format === 'pdf') {
    const meta = await extractPdfMeta(destPath)
    const book = booksRepo.insert({
      title: meta.title,
      author: meta.author,
      format: 'pdf',
      filePath: destPath,
      fileName: basename(filePath),
      fileSize: st.size,
      fileHash,
      pageCount: meta.pageCount
    })
    // Main has no <canvas>, so the first-page thumbnail is rendered in the
    // renderer (which already has pdf.js loaded) and sent back via saveCover.
    return { status: 'added', bookId: book.id, needsCover: true }
  }

  const meta = await extractEpubMeta(destPath)
  const book = booksRepo.insert({
    title: meta.title,
    author: meta.author,
    publisher: meta.publisher,
    language: meta.language,
    isbn: meta.isbn,
    description: meta.description,
    format: 'epub',
    filePath: destPath,
    fileName: basename(filePath),
    fileSize: st.size,
    fileHash
  })
  if (meta.coverBytes && meta.coverExt) {
    const coverFile = await writeCover(appPaths.coversDir, book.id, meta.coverBytes, meta.coverExt)
    booksRepo.setCover(book.id, coverFile)
  }
  return { status: 'added', bookId: book.id, needsCover: false }
}
