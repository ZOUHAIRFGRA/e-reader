import { authFetch, extractSessionToken } from './httpClient'
import { getSyncState, setSyncState } from './store'
import type { AuthUser, SyncAuthStatus } from '@shared/types/sync'

function toStatus(): SyncAuthStatus {
  const state = getSyncState()
  return { backendUrl: state.backendUrl, email: state.email }
}

export function getStatus(): SyncAuthStatus {
  return toStatus()
}

export async function login(backendUrl: string, email: string, password: string): Promise<SyncAuthStatus> {
  setSyncState({ backendUrl, token: null, email: null })
  const res = await authFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(body.error ?? `Login failed: ${res.status}`)
  }
  const token = extractSessionToken(res)
  if (!token) throw new Error('Server did not return a session cookie')
  const user = (await res.json()) as AuthUser
  setSyncState({ token, email: user.email })
  return toStatus()
}

export async function logout(): Promise<SyncAuthStatus> {
  try {
    await authFetch('/auth/logout', { method: 'POST' })
  } catch {
    // Best-effort — clear local state regardless of whether the server call succeeded.
  }
  setSyncState({ token: null, email: null })
  return toStatus()
}
