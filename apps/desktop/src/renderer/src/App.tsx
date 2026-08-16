import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Toaster } from 'sonner'
import { TitleBar } from '@renderer/components/layout/TitleBar'
import { Sidebar } from '@renderer/components/layout/Sidebar'
import { useSettingsStore } from '@core/stores/useSettingsStore'
import { useCoverGenerator } from '@core/hooks/useCoverGenerator'

export default function App(): React.JSX.Element {
  const hydrate = useSettingsStore((s) => s.hydrate)
  const hydrated = useSettingsStore((s) => s.hydrated)
  const location = useLocation()
  const isReading = location.pathname.startsWith('/read/')

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useCoverGenerator()

  if (!hydrated) {
    return <div className="h-screen w-screen bg-[var(--color-bg)]" />
  }

  if (isReading) {
    // The reader owns the entire window — no app chrome, fully immersive.
    return (
      <div className="h-screen w-screen overflow-hidden bg-[var(--color-bg)] text-[var(--color-fg)]">
        <Outlet />
        <Toaster theme="dark" position="bottom-right" />
      </div>
    )
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--color-bg)] text-[var(--color-fg)]">
      <TitleBar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
      <Toaster theme="dark" position="bottom-right" />
    </div>
  )
}
