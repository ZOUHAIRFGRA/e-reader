import { app, BrowserWindow } from 'electron'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { resolveAppPaths } from './paths'
import { initSettings } from './settings'
import { openDb, closeDb } from './db/client'
import { registerPrivilegedSchemes, registerBookProtocolHandlers } from './protocol/bookProtocol'
import { registerAllHandlers } from './ipc/registry'
import { createMainWindow } from './window/mainWindow'
import { initSyncStore, getSyncState } from './sync/store'
import { syncNow } from './sync/syncEngine'
import { migrateFileHashesIfNeeded } from './library/migrateFileHash'

const SYNC_INTERVAL_MS = 5 * 60 * 1000

// Electron infers the app name (and therefore the userData directory returned
// by app.getPath('userData')) from the nearest package.json's "name" field.
// That's now the scoped workspace name "@e-reader/desktop" — pin it back to
// "e-reader" explicitly so this keeps resolving to the same profile/library
// directory it always has, instead of silently starting a fresh empty one.
app.setName('e-reader')

registerPrivilegedSchemes()

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })

  app.whenReady().then(async () => {
    electronApp.setAppUserModelId('com.ereader.app')

    const appPaths = resolveAppPaths()
    initSettings(appPaths.settingsPath)
    initSyncStore(appPaths.syncStatePath)
    openDb(appPaths.dbPath)
    await migrateFileHashesIfNeeded()
    registerBookProtocolHandlers(appPaths)
    registerAllHandlers(appPaths)

    app.on('browser-window-created', (_e, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    createMainWindow()

    // Sync is entirely additive and opt-in: with no backend configured
    // (the default), this is a silent no-op forever and the app behaves
    // exactly as it did before sync existed — no account required.
    setInterval(() => {
      const state = getSyncState()
      if (state.backendUrl && state.token) {
        syncNow().catch((err: unknown) => console.error('Background sync failed:', err))
      }
    }, SYNC_INTERVAL_MS)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
    })
  })

  let quitting = false
  app.on('before-quit', (event) => {
    if (quitting) return
    event.preventDefault()
    quitting = true
    closeDb()
    app.quit()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  if (!is.dev) {
    app.on('web-contents-created', (_e, contents) => {
      contents.on('will-navigate', (navEvent, url) => {
        if (!url.startsWith('file://') && !url.startsWith('book://') && !url.startsWith('cover://')) {
          navEvent.preventDefault()
        }
      })
    })
  }
}
