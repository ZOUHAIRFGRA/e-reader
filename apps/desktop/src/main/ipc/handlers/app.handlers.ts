import { ipcMain, shell, BrowserWindow, app } from 'electron'
import { CHANNELS, EVENTS } from '@shared/ipc-channels'
import type { AppPaths } from '../../paths'
import { ok, fail } from '../result'

export function registerAppHandlers(appPaths: AppPaths): void {
  ipcMain.handle(CHANNELS.app.getInfo, () => {
    try {
      return ok({
        version: app.getVersion(),
        platform: process.platform,
        dataDir: appPaths.dataDir,
        isPortable: appPaths.isPortable
      })
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle(CHANNELS.app.openExternal, async (_e, url: string) => {
    try {
      if (!/^https?:\/\//.test(url) && !/^mailto:/.test(url)) {
        return fail(new Error('Blocked non-http(s) external URL'))
      }
      await shell.openExternal(url)
      return ok(null)
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.on(CHANNELS.window.minimize, (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize()
  })
  ipcMain.on(CHANNELS.window.maximize, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.on(CHANNELS.window.close, (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close()
  })
  ipcMain.on(CHANNELS.window.toggleFullscreen, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    const next = !win.isFullScreen()
    win.setFullScreen(next)
    win.webContents.send(EVENTS.fullscreenChanged, next)
  })
}
