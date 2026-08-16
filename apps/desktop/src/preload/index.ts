import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { CHANNELS, EVENTS } from '@shared/ipc-channels'
import type { EReaderApi } from '@shared/types/api'

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_e: Electron.IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: EReaderApi = {
  library: {
    list: (query) => ipcRenderer.invoke(CHANNELS.library.list, query),
    pickFiles: () => ipcRenderer.invoke(CHANNELS.library.pickFiles),
    importPaths: (paths) => ipcRenderer.invoke(CHANNELS.library.importPaths, paths),
    deleteBook: (bookId, opts) => ipcRenderer.invoke(CHANNELS.library.deleteBook, bookId, opts),
    updateBook: (bookId, patch) => ipcRenderer.invoke(CHANNELS.library.updateBook, bookId, patch),
    saveCover: (bookId, bytes, ext) =>
      ipcRenderer.invoke(CHANNELS.library.saveCover, bookId, bytes, ext),
    stats: () => ipcRenderer.invoke(CHANNELS.library.stats)
  },
  book: {
    get: (bookId) => ipcRenderer.invoke(CHANNELS.book.get, bookId),
    getUrl: (bookId) => ipcRenderer.invoke(CHANNELS.book.getUrl, bookId),
    getBytes: (bookId) => ipcRenderer.invoke(CHANNELS.book.getBytes, bookId),
    markOpened: (bookId) => ipcRenderer.invoke(CHANNELS.book.markOpened, bookId),
    reveal: (bookId) => ipcRenderer.invoke(CHANNELS.book.reveal, bookId)
  },
  progress: {
    save: (bookId, payload) => ipcRenderer.invoke(CHANNELS.progress.save, bookId, payload),
    get: (bookId) => ipcRenderer.invoke(CHANNELS.progress.get, bookId),
    recent: (limit) => ipcRenderer.invoke(CHANNELS.progress.recent, limit),
    reset: (bookId) => ipcRenderer.invoke(CHANNELS.progress.reset, bookId)
  },
  bookmarks: {
    list: (bookId) => ipcRenderer.invoke(CHANNELS.bookmarks.list, bookId),
    add: (bookmark) => ipcRenderer.invoke(CHANNELS.bookmarks.add, bookmark),
    remove: (id) => ipcRenderer.invoke(CHANNELS.bookmarks.remove, id)
  },
  annotations: {
    list: (bookId) => ipcRenderer.invoke(CHANNELS.annotations.list, bookId),
    add: (annotation) => ipcRenderer.invoke(CHANNELS.annotations.add, annotation),
    update: (id, patch) => ipcRenderer.invoke(CHANNELS.annotations.update, id, patch),
    remove: (id) => ipcRenderer.invoke(CHANNELS.annotations.remove, id)
  },
  shelves: {
    list: () => ipcRenderer.invoke(CHANNELS.shelves.list),
    create: (name) => ipcRenderer.invoke(CHANNELS.shelves.create, name),
    delete: (id) => ipcRenderer.invoke(CHANNELS.shelves.delete, id),
    addBook: (shelfId, bookId) => ipcRenderer.invoke(CHANNELS.shelves.addBook, shelfId, bookId),
    removeBook: (shelfId, bookId) => ipcRenderer.invoke(CHANNELS.shelves.removeBook, shelfId, bookId)
  },
  settings: {
    get: () => ipcRenderer.invoke(CHANNELS.settings.get),
    set: (patch) => ipcRenderer.invoke(CHANNELS.settings.set, patch)
  },
  app: {
    getInfo: () => ipcRenderer.invoke(CHANNELS.app.getInfo),
    openExternal: (url) => ipcRenderer.invoke(CHANNELS.app.openExternal, url)
  },
  window: {
    minimize: () => ipcRenderer.send(CHANNELS.window.minimize),
    maximize: () => ipcRenderer.send(CHANNELS.window.maximize),
    close: () => ipcRenderer.send(CHANNELS.window.close),
    toggleFullscreen: () => ipcRenderer.send(CHANNELS.window.toggleFullscreen)
  },
  auth: {
    getStatus: () => ipcRenderer.invoke(CHANNELS.auth.getStatus),
    login: (backendUrl, email, password) =>
      ipcRenderer.invoke(CHANNELS.auth.login, backendUrl, email, password),
    logout: () => ipcRenderer.invoke(CHANNELS.auth.logout)
  },
  sync: {
    now: () => ipcRenderer.invoke(CHANNELS.sync.now)
  },
  on: {
    importProgress: (cb) => subscribe(EVENTS.importProgress, cb),
    importFinished: (cb) => subscribe(EVENTS.importFinished, cb),
    libraryChanged: (cb) => subscribe(EVENTS.libraryChanged, () => cb()),
    settingsChanged: (cb) => subscribe(EVENTS.settingsChanged, cb),
    fullscreenChanged: (cb) => subscribe(EVENTS.fullscreenChanged, cb),
    coverNeeded: (cb) => subscribe(EVENTS.coverNeeded, cb)
  }
}

const dropFiles = {
  /** Resolves real filesystem paths for drag-dropped File objects (Electron 32+ replacement for File.path). */
  getPathForFile: (file: File): string => webUtils.getPathForFile(file)
}

contextBridge.exposeInMainWorld('api', api)
contextBridge.exposeInMainWorld('dropFiles', dropFiles)
