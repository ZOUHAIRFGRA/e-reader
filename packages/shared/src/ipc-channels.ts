export const CHANNELS = {
  library: {
    list: 'library:list',
    pickFiles: 'library:pickFiles',
    importPaths: 'library:importPaths',
    deleteBook: 'library:deleteBook',
    updateBook: 'library:updateBook',
    saveCover: 'library:saveCover',
    stats: 'library:stats'
  },
  book: {
    get: 'book:get',
    getUrl: 'book:getUrl',
    getBytes: 'book:getBytes',
    markOpened: 'book:markOpened',
    reveal: 'book:reveal'
  },
  progress: {
    save: 'progress:save',
    get: 'progress:get',
    recent: 'progress:recent',
    reset: 'progress:reset'
  },
  bookmarks: {
    list: 'bookmarks:list',
    add: 'bookmarks:add',
    remove: 'bookmarks:remove'
  },
  annotations: {
    list: 'annotations:list',
    add: 'annotations:add',
    update: 'annotations:update',
    remove: 'annotations:remove'
  },
  shelves: {
    list: 'shelves:list',
    create: 'shelves:create',
    delete: 'shelves:delete',
    addBook: 'shelves:addBook',
    removeBook: 'shelves:removeBook'
  },
  settings: {
    get: 'settings:get',
    set: 'settings:set'
  },
  app: {
    getInfo: 'app:getInfo',
    openExternal: 'app:openExternal'
  },
  window: {
    minimize: 'window:minimize',
    maximize: 'window:maximize',
    close: 'window:close',
    toggleFullscreen: 'window:toggleFullscreen'
  },
  auth: {
    getStatus: 'auth:getStatus',
    login: 'auth:login',
    logout: 'auth:logout'
  },
  sync: {
    now: 'sync:now'
  }
} as const

export const EVENTS = {
  importProgress: 'import:progress',
  importFinished: 'import:finished',
  libraryChanged: 'library:changed',
  settingsChanged: 'settings:changed',
  fullscreenChanged: 'window:fullscreenChanged',
  coverNeeded: 'cover:needed'
} as const
