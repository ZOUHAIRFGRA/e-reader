import { BrowserWindow, shell, session } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

const PROD_CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; img-src 'self' data: blob: cover:; media-src 'self' blob:; connect-src 'self' book: cover:; style-src 'self' 'unsafe-inline'; frame-src 'self' blob:"

// electron-vite's dev server injects inline bootstrap scripts (React refresh, HMR client)
// and needs 'unsafe-inline'/'unsafe-eval' plus a ws:// connection — a production-strength
// CSP here would silently leave the window blank.
const DEV_CSP =
  "default-src 'self' http://localhost:*; script-src 'self' 'unsafe-inline' 'unsafe-eval' http://localhost:*; worker-src 'self' blob:; img-src 'self' data: blob: cover: http://localhost:*; media-src 'self' blob:; connect-src 'self' book: cover: http://localhost:* ws://localhost:*; style-src 'self' 'unsafe-inline'; frame-src 'self' blob:"

function applyCsp(): void {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [is.dev ? DEV_CSP : PROD_CSP]
      }
    })
  })
}

export function createMainWindow(): BrowserWindow {
  applyCsp()

  const win = new BrowserWindow({
    width: 1280,
    height: 832,
    minWidth: 860,
    minHeight: 560,
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#9a9a9a', height: 40 },
    backgroundColor: '#1a1a1e',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      allowRunningInsecureContent: false
    }
  })

  win.on('ready-to-show', () => win.show())

  // Deny window.open entirely; forward external links to the OS browser instead.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  win.webContents.on('will-navigate', (event, url) => {
    if (url !== win.webContents.getURL()) event.preventDefault()
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}
