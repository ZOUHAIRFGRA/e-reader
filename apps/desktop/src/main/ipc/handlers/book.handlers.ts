import { ipcMain, shell } from 'electron'
import { readFile } from 'fs/promises'
import { CHANNELS } from '@shared/ipc-channels'
import { booksRepo, toBook } from '../../db/repositories/books.repo'
import { progressRepo } from '../../db/repositories/progress.repo'
import { ok, fail } from '../result'
import { bookUrl, coverUrl } from '../../protocol/urls'

export function registerBookHandlers(): void {
  ipcMain.handle(CHANNELS.book.get, (_e, bookId: string) => {
    try {
      const row = booksRepo.getById(bookId)
      if (!row) return fail(new Error('Book not found'))
      const progress = progressRepo.get(bookId)
      return ok({
        ...toBook(row, row.coverPath ? coverUrl(bookId) : null),
        progressPercent: progress?.percent ?? 0,
        isFinished: progress?.isFinished ?? false
      })
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.book.getUrl, (_e, bookId: string) => {
    const row = booksRepo.getById(bookId)
    if (!row) return fail(new Error('Book not found'))
    return ok(bookUrl(bookId))
  })

  ipcMain.handle(CHANNELS.book.getBytes, async (_e, bookId: string) => {
    try {
      const row = booksRepo.getById(bookId)
      if (!row) return fail(new Error('Book not found'))
      const buf = await readFile(row.filePath)
      return ok(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.book.markOpened, (_e, bookId: string) => {
    try {
      booksRepo.markOpened(bookId)
      return ok(null)
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.book.reveal, (_e, bookId: string) => {
    const row = booksRepo.getById(bookId)
    if (!row) return fail(new Error('Book not found'))
    shell.showItemInFolder(row.filePath)
    return ok(null)
  })
}
