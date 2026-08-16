import { create } from 'zustand'
import { DEFAULT_SETTINGS, type Settings } from '@shared/types/settings'
import { unwrap, api } from '@platform/api'

interface SettingsState {
  settings: Settings
  hydrated: boolean
  hydrate: () => Promise<void>
  update: (patch: Partial<Settings>) => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: DEFAULT_SETTINGS,
  hydrated: false,
  hydrate: async () => {
    const settings = await unwrap(api.settings.get())
    set({ settings, hydrated: true })
    applyThemeClasses(settings)
    api.on.settingsChanged((s) => {
      set({ settings: s })
      applyThemeClasses(s)
    })
  },
  update: async (patch) => {
    const settings = await unwrap(api.settings.set(patch))
    set({ settings })
    applyThemeClasses(settings)
  }
}))

function applyThemeClasses(settings: Settings): void {
  const root = document.documentElement
  const isDark =
    settings.appTheme === 'dark' ||
    (settings.appTheme === 'system' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  root.classList.toggle('dark', isDark)
  try {
    localStorage.setItem('ereader-theme', isDark ? 'dark' : 'light')
  } catch {
    // localStorage may be unavailable in some sandboxed contexts; theme just won't persist pre-paint.
  }
}
