import { ipcMain } from 'electron'
import { CHANNELS } from '@shared/ipc-channels'
import * as authClient from '../../sync/authClient'
import { syncNow } from '../../sync/syncEngine'
import { ok, fail } from '../result'

export function registerSyncHandlers(): void {
  ipcMain.handle(CHANNELS.auth.getStatus, () => {
    try {
      return ok(authClient.getStatus())
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.auth.login, async (_e, backendUrl: string, email: string, password: string) => {
    try {
      return ok(await authClient.login(backendUrl, email, password))
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.auth.logout, async () => {
    try {
      return ok(await authClient.logout())
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.sync.now, async () => {
    try {
      return ok(await syncNow())
    } catch (err) {
      return fail(err)
    }
  })
}
