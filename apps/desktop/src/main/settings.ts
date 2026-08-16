import { readFileSync, writeFileSync, existsSync } from 'fs'
import { DEFAULT_SETTINGS, type Settings } from '@shared/types/settings'

let settingsPath = ''
let cache: Settings | null = null

export function initSettings(path: string): Settings {
  settingsPath = path
  if (existsSync(path)) {
    try {
      const raw = JSON.parse(readFileSync(path, 'utf-8'))
      cache = { ...DEFAULT_SETTINGS, ...raw }
    } catch {
      cache = { ...DEFAULT_SETTINGS }
    }
  } else {
    cache = { ...DEFAULT_SETTINGS }
    writeFileSync(path, JSON.stringify(cache, null, 2))
  }
  return cache!
}

export function getSettings(): Settings {
  if (!cache) throw new Error('Settings not initialized')
  return cache
}

export function setSettings(patch: Partial<Settings>): Settings {
  if (!cache) throw new Error('Settings not initialized')
  cache = { ...cache, ...patch, epub: { ...cache.epub, ...patch.epub } }
  writeFileSync(settingsPath, JSON.stringify(cache, null, 2))
  return cache
}
