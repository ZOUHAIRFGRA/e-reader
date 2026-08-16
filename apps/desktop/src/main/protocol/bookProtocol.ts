import { protocol, net } from 'electron'
import { pathToFileURL } from 'url'
import { existsSync } from 'fs'
import { booksRepo } from '../db/repositories/books.repo'
import type { AppPaths } from '../paths'

/**
 * `book://<id>` and `cover://<id>` resolve entirely through the database —
 * the renderer never sees or sends a filesystem path, which makes path
 * traversal structurally impossible.
 */
export function registerPrivilegedSchemes(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'book',
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: false }
    },
    {
      scheme: 'cover',
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: false }
    }
  ])
}

// Mirrors src/main/protocol/urls.ts: the id lives in the path
// (`cover://local/<id>`), not the host, since Chromium lowercases the host
// and — for anything but the literal `file:` scheme — won't even accept an
// empty one, so it isn't available as a case-preserving slot either.
function idFromUrl(url: string): string {
  return decodeURIComponent(new URL(url).pathname.replace(/^\/+/, ''))
}

export function registerBookProtocolHandlers(appPaths: AppPaths): void {
  protocol.handle('book', (request) => {
    const id = idFromUrl(request.url)
    const row = booksRepo.getById(id)
    if (!row || !existsSync(row.filePath)) {
      return new Response('Not found', { status: 404 })
    }
    return net.fetch(pathToFileURL(row.filePath).toString())
  })

  protocol.handle('cover', (request) => {
    const id = idFromUrl(request.url)
    const row = booksRepo.getById(id)
    if (!row?.coverPath) return new Response('Not found', { status: 404 })
    const fullPath = `${appPaths.coversDir}/${row.coverPath}`
    if (!existsSync(fullPath)) return new Response('Not found', { status: 404 })
    return net.fetch(pathToFileURL(fullPath).toString())
  })
}
