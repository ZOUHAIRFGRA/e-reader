import { ipcMain } from 'electron'
import { CHANNELS } from '@shared/ipc-channels'
import { shelvesRepo } from '../../db/repositories/shelves.repo'
import { ok, fail } from '../result'

export function registerShelvesHandlers(): void {
  ipcMain.handle(CHANNELS.shelves.list, () => {
    try {
      return ok(shelvesRepo.list())
    } catch (err) {
      return fail(err)
    }
  })
  ipcMain.handle(CHANNELS.shelves.create, (_e, name: string) => {
    try {
      return ok(shelvesRepo.create(name))
    } catch (err) {
      return fail(err)
    }
  })
  ipcMain.handle(CHANNELS.shelves.delete, (_e, id: string) => {
    try {
      shelvesRepo.delete(id)
      return ok(null)
    } catch (err) {
      return fail(err)
    }
  })
  ipcMain.handle(CHANNELS.shelves.addBook, (_e, shelfId: string, bookId: string) => {
    try {
      shelvesRepo.addBook(shelfId, bookId)
      return ok(null)
    } catch (err) {
      return fail(err)
    }
  })
  ipcMain.handle(CHANNELS.shelves.removeBook, (_e, shelfId: string, bookId: string) => {
    try {
      shelvesRepo.removeBook(shelfId, bookId)
      return ok(null)
    } catch (err) {
      return fail(err)
    }
  })
}
