import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Toaster } from 'sonner'
import { Sidebar, MobileNavBar } from './components/Sidebar'
import { LoginPage } from './pages/LoginPage'
import { useSettingsStore } from '@core/stores/useSettingsStore'
import { useCoverGenerator } from '@core/hooks/useCoverGenerator'
import { unwrap, api } from '@platform/api'
import { syncNow } from './lib/sync'

export default function App(): React.JSX.Element {
  const hydrate = useSettingsStore((s) => s.hydrate)
  const hydrated = useSettingsStore((s) => s.hydrated)
  const location = useLocation()
  const isReading = location.pathname.startsWith('/read/')

  const [authState, setAuthState] = useState<'checking' | 'out' | 'in'>('checking')

  useCoverGenerator()

  useEffect(() => {
    void unwrap(api.auth.getStatus()).then((status) => setAuthState(status.email ? 'in' : 'out'))
  }, [])

  useEffect(() => {
    if (authState !== 'in') return
    void hydrate()
    // Sync on load so the library reflects other devices' changes before
    // the user starts browsing; every mutation below already triggers its
    // own push, so this covers the pull side plus a catch-up push.
    void syncNow()
  }, [authState, hydrate])

  if (authState === 'checking') {
    return <div className="h-screen w-screen bg-[var(--color-bg)]" />
  }

  if (authState === 'out') {
    return <LoginPage onLoggedIn={() => setAuthState('in')} />
  }

  if (!hydrated) {
    return <div className="h-screen w-screen bg-[var(--color-bg)]" />
  }

  if (isReading) {
    return (
      <div className="h-screen w-screen overflow-hidden bg-[var(--color-bg)] pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-[var(--color-fg)]">
        <Outlet />
        <Toaster theme="dark" position="bottom-right" />
      </div>
    )
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--color-bg)] pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-[var(--color-fg)]">
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
      <MobileNavBar />
      <Toaster theme="dark" position="bottom-right" />
    </div>
  )
}
