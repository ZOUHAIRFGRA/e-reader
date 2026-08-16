import { ipcMain } from 'electron'
import { CHANNELS } from '@shared/ipc-channels'
import { bookmarksRepo } from '../../db/repositories/bookmarks.repo'
import { annotationsRepo } from '../../db/repositories/annotations.repo'
import type { Annotation, Bookmark } from '@shared/types/annotation'
import { ok, fail } from '../result'

export function registerAnnotationHandlers(): void {
  ipcMain.handle(CHANNELS.bookmarks.list, (_e, bookId: string) => {
    try {
      return ok(bookmarksRepo.list(bookId))
    } catch (err) {
      return fail(err)
    }
  })
  ipcMain.handle(CHANNELS.bookmarks.add, (_e, bookmark: Omit<Bookmark, 'id' | 'createdAt'>) => {
    try {
      return ok(bookmarksRepo.add(bookmark))
    } catch (err) {
      return fail(err)
    }
  })
  ipcMain.handle(CHANNELS.bookmarks.remove, (_e, id: string) => {
    try {
      bookmarksRepo.remove(id)
      return ok(null)
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.annotations.list, (_e, bookId: string) => {
    try {
      return ok(annotationsRepo.list(bookId))
    } catch (err) {
      return fail(err)
    }
  })
  ipcMain.handle(
    CHANNELS.annotations.add,
    (_e, annotation: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'>) => {
      try {
        return ok(annotationsRepo.add(annotation))
      } catch (err) {
        return fail(err)
      }
    }
  )
  ipcMain.handle(CHANNELS.annotations.update, (_e, id: string, patch: Partial<Annotation>) => {
    try {
      return ok(annotationsRepo.update(id, patch))
    } catch (err) {
      return fail(err)
    }
  })
  ipcMain.handle(CHANNELS.annotations.remove, (_e, id: string) => {
    try {
      annotationsRepo.remove(id)
      return ok(null)
    } catch (err) {
      return fail(err)
    }
  })
}
