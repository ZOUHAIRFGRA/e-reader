import { API_URL } from './config'
import type { AuthUser } from '@shared/types/sync'

// Auth deliberately lives outside the @platform/api / EReaderApi contract —
// it's a web-only concern for this phase. The desktop app doesn't have
// login/logout UI yet (that's Phase E, and it may end up shaped differently
// there — e.g. a system-browser flow rather than an in-app form), so
// speculatively adding auth methods to the shared interface now would mean
// desktop's platformApi either fakes them or throws at runtime for a screen
// nothing renders yet. Revisit extracting a shared login UI into
// packages/core once Phase E defines what desktop actually needs.

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init?.headers }
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(body.error ?? `Request failed: ${res.status}`)
  }
  return res.json() as Promise<T>
}

export function login(email: string, password: string): Promise<AuthUser> {
  return request<AuthUser>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
}

export function logout(): Promise<{ ok: true }> {
  return request<{ ok: true }>('/auth/logout', { method: 'POST' })
}

export async function me(): Promise<AuthUser | null> {
  try {
    return await request<AuthUser>('/auth/me')
  } catch {
    return null
  }
}
