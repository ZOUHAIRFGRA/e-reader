import { ipcMain, BrowserWindow } from 'electron'
import { CHANNELS, EVENTS } from '@shared/ipc-channels'
import { getSettings, setSettings } from '../../settings'
import type { Settings } from '@shared/types/settings'
import { ok, fail } from '../result'

export function registerSettingsHandlers(): void {
  ipcMain.handle(CHANNELS.settings.get, () => {
    try {
      return ok(getSettings())
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.settings.set, (_e, patch: Partial<Settings>) => {
    try {
      const next = setSettings(patch)
      for (const win of BrowserWindow.getAllWindows()) {
        win.webContents.send(EVENTS.settingsChanged, next)
      }
      return ok(next)
    } catch (err) {
      return fail(err)
    }
  })
}
