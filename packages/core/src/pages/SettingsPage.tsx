import { useSettingsStore } from '@core/stores/useSettingsStore'
import { AccountSection } from '@core/components/settings/AccountSection'
import type { AppTheme, ReaderTheme } from '@shared/types/settings'

const APP_THEMES: AppTheme[] = ['dark', 'light', 'system']
const READER_THEMES: ReaderTheme[] = ['light', 'sepia', 'night']

export default function SettingsPage(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="mb-8 text-xl font-semibold">Settings</h1>

      <AccountSection />

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold text-[var(--color-fg-muted)]">Appearance</h2>
        <div className="flex items-center justify-between py-2">
          <span className="text-sm">App theme</span>
          <div className="flex gap-1">
            {APP_THEMES.map((t) => (
              <button
                key={t}
                onClick={() => void update({ appTheme: t })}
                className={`rounded-md px-3 py-1 text-xs capitalize ${
                  settings.appTheme === t
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]'
                    : 'border border-[var(--color-border)] text-[var(--color-fg-muted)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-sm">Reader theme</span>
          <div className="flex gap-1">
            {READER_THEMES.map((t) => (
              <button
                key={t}
                onClick={() => void update({ readerTheme: t })}
                className={`rounded-md px-3 py-1 text-xs capitalize ${
                  settings.readerTheme === t
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]'
                    : 'border border-[var(--color-border)] text-[var(--color-fg-muted)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-[var(--color-fg-muted)]">Reading</h2>
        <div className="flex items-center justify-between py-2">
          <span className="text-sm">Default view mode</span>
          <select
            value={settings.defaultViewMode}
            onChange={(e) =>
              void update({ defaultViewMode: e.target.value as typeof settings.defaultViewMode })
            }
            className="h-8 rounded-md border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-2 text-xs"
          >
            <option value="single">Single page</option>
            <option value="continuous">Continuous scroll</option>
            <option value="spread">Two-page (facing)</option>
          </select>
        </div>
      </section>
    </div>
  )
}
