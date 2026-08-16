import { readFileSync, writeFileSync, existsSync } from 'fs'

// Deliberately separate from settings.ts/settings.json: this holds the raw
// session token, which must never cross into the renderer the way Settings
// does via settings:get. Only backendUrl/email (never the token) are
// exposed to the UI, via auth:getStatus.
interface SyncState {
  backendUrl: string | null
  email: string | null
  token: string | null
  cursor: number
}

const DEFAULT_STATE: SyncState = { backendUrl: null, email: null, token: null, cursor: 0 }

let statePath = ''
let cache: SyncState | null = null

export function initSyncStore(path: string): SyncState {
  statePath = path
  let next: SyncState = { ...DEFAULT_STATE }
  if (existsSync(path)) {
    try {
      next = { ...DEFAULT_STATE, ...JSON.parse(readFileSync(path, 'utf-8')) }
    } catch {
      next = { ...DEFAULT_STATE }
    }
  }
  cache = next
  return next
}

export function getSyncState(): SyncState {
  if (!cache) throw new Error('Sync store not initialized')
  return cache
}

export function setSyncState(patch: Partial<SyncState>): SyncState {
  if (!cache) throw new Error('Sync store not initialized')
  cache = { ...cache, ...patch }
  writeFileSync(statePath, JSON.stringify(cache, null, 2))
  return cache
}
