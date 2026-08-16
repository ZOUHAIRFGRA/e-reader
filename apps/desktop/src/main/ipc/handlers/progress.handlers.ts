import { ipcMain } from 'electron'
import { CHANNELS } from '@shared/ipc-channels'
import { progressRepo } from '../../db/repositories/progress.repo'
import { booksRepo } from '../../db/repositories/books.repo'
import type { ProgressPayload } from '@shared/types/progress'
import { ok, fail } from '../result'
import { coverUrl } from '../../protocol/urls'

export function registerProgressHandlers(): void {
  ipcMain.handle(CHANNELS.progress.save, (_e, bookId: string, payload: ProgressPayload) => {
    try {
      progressRepo.save(bookId, payload)
      return ok(null)
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.progress.get, (_e, bookId: string) => {
    try {
      return ok(progressRepo.get(bookId))
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.progress.recent, (_e, limit: number) => {
    try {
      const coverUrlFor = (id: string): string | null => {
        const row = booksRepo.getById(id)
        return row?.coverPath ? coverUrl(id) : null
      }
      return ok(booksRepo.recent(limit, coverUrlFor))
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.progress.reset, (_e, bookId: string) => {
    try {
      progressRepo.reset(bookId)
      return ok(null)
    } catch (err) {
      return fail(err)
    }
  })
}
