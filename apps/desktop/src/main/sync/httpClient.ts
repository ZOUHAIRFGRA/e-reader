import { getSyncState } from './store'

/**
 * Node's fetch has no cookie jar (unlike a browser), so the session token
 * captured from login's Set-Cookie is stored explicitly and resent as a
 * plain `Cookie` header on every subsequent authenticated request — simpler
 * than trying to replicate browser cookie-jar semantics for a single-cookie,
 * single-purpose client.
 */
export async function authFetch(path: string, init?: RequestInit): Promise<Response> {
  const state = getSyncState()
  if (!state.backendUrl) throw new Error('No sync server configured')
  const headers = new Headers(init?.headers)
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (state.token) headers.set('Cookie', `session=${state.token}`)
  return fetch(`${state.backendUrl}${path}`, { ...init, headers })
}

/** Extracts the `session` cookie's value from a login response's Set-Cookie header(s). */
export function extractSessionToken(res: Response): string | null {
  const setCookieHeaders = res.headers.getSetCookie?.() ?? []
  for (const cookie of setCookieHeaders) {
    const match = /^session=([^;]+)/.exec(cookie)
    if (match) return match[1]
  }
  return null
}
