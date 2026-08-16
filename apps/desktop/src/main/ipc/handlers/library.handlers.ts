import { ipcMain, dialog, BrowserWindow } from 'electron'
import { CHANNELS, EVENTS } from '@shared/ipc-channels'
import { booksRepo } from '../../db/repositories/books.repo'
import { importPaths } from '../../library/import'
import { writeCover } from '../../library/covers/store'
import type { AppPaths } from '../../paths'
import { ok, fail } from '../result'
import { nanoid } from 'nanoid'
import { coverUrl } from '../../protocol/urls'

export function registerLibraryHandlers(appPaths: AppPaths): void {
  const coverUrlFor = (id: string): string | null => {
    const row = booksRepo.getById(id)
    return row?.coverPath ? coverUrl(id) : null
  }

  ipcMain.handle(CHANNELS.library.list, (_e, query) => {
    try {
      return ok(booksRepo.list(query, coverUrlFor))
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.library.pickFiles, async (event) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender)!
      const result = await dialog.showOpenDialog(win, {
        title: 'Add books to your library',
        properties: ['openFile', 'multiSelections'],
        filters: [{ name: 'Books', extensions: ['pdf', 'epub'] }]
      })
      if (result.canceled || result.filePaths.length === 0) return ok({ jobId: '' })
      const jobId = nanoid()
      void importPaths(result.filePaths, appPaths, win)
      return ok({ jobId })
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.library.importPaths, (event, paths: string[]) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender)!
      const jobId = nanoid()
      void importPaths(paths, appPaths, win)
      return ok({ jobId })
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.library.deleteBook, (_e, bookId: string) => {
    try {
      booksRepo.delete(bookId)
      return ok(null)
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.library.updateBook, (_e, bookId: string, patch) => {
    try {
      booksRepo.update(bookId, patch)
      const row = booksRepo.getById(bookId)!
      return ok({ ...row, coverUrl: coverUrlFor(bookId) })
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(
    CHANNELS.library.saveCover,
    async (_e, bookId: string, bytes: ArrayBuffer, ext: string) => {
      try {
        const fileName = await writeCover(appPaths.coversDir, bookId, Buffer.from(bytes), ext)
        booksRepo.setCover(bookId, fileName)
        BrowserWindow.fromWebContents(_e.sender)?.webContents.send(EVENTS.libraryChanged, {
          reason: 'cover'
        })
        return ok(null)
      } catch (err) {
        return fail(err)
      }
    }
  )

  ipcMain.handle(CHANNELS.library.stats, () => {
    try {
      return ok(booksRepo.stats())
    } catch (err) {
      return fail(err)
    }
  })
}
