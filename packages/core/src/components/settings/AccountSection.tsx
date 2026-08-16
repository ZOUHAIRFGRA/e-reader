import { useEffect, useState } from 'react'
import { unwrap, api } from '@platform/api'
import type { SyncAuthStatus } from '@shared/types/sync'

// Shared between desktop and web via the @platform/api seam, but the two
// platforms use it very differently: web gates its whole UI behind being
// signed in (see apps/web/src/App.tsx), while desktop shows this as an
// entirely optional settings section — desktop keeps working fully offline
// with no account, matching the project's local-first premise. Same three
// calls (auth.login/logout, sync.now) underneath either way.
export function AccountSection(): React.JSX.Element | null {
  const [status, setStatus] = useState<SyncAuthStatus | null>(null)
  const [backendUrl, setBackendUrl] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)

  useEffect(() => {
    void unwrap(api.auth.getStatus()).then((s) => {
      setStatus(s)
      if (s.backendUrl) setBackendUrl(s.backendUrl)
    })
  }, [])

  const handleLogin = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const next = await unwrap(api.auth.login(backendUrl, email, password))
      setStatus(next)
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async (): Promise<void> => {
    setLoading(true)
    try {
      setStatus(await unwrap(api.auth.logout()))
      setSyncMessage(null)
    } finally {
      setLoading(false)
    }
  }

  const handleSyncNow = async (): Promise<void> => {
    setSyncMessage(null)
    setLoading(true)
    try {
      const summary = await unwrap(api.sync.now())
      setSyncMessage(`Synced — ${summary.pulled} pulled, ${summary.pushed} pushed`)
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Sync failed')
    } finally {
      setLoading(false)
    }
  }

  if (!status) return null

  return (
    <section className="mb-8">
      <h2 className="mb-3 text-sm font-semibold text-[var(--color-fg-muted)]">Account &amp; sync</h2>

      {status.email ? (
        <div className="space-y-3">
          <p className="text-sm">
            Signed in as <span className="font-medium">{status.email}</span>
          </p>
          <p className="text-xs text-[var(--color-fg-muted)]">{status.backendUrl}</p>
          <div className="flex gap-2">
            <button
              onClick={() => void handleSyncNow()}
              disabled={loading}
              className="rounded-md border border-[var(--color-border)] px-3 py-1.5 text-xs disabled:opacity-60"
            >
              Sync now
            </button>
            <button
              onClick={() => void handleLogout()}
              disabled={loading}
              className="rounded-md border border-[var(--color-border)] px-3 py-1.5 text-xs disabled:opacity-60"
            >
              Sign out
            </button>
          </div>
          {syncMessage && <p className="text-xs text-[var(--color-fg-muted)]">{syncMessage}</p>}
        </div>
      ) : (
        <form onSubmit={(e) => void handleLogin(e)} className="space-y-2">
          <p className="mb-2 text-xs text-[var(--color-fg-muted)]">
            Connect to your self-hosted e-reader server to sync your library, progress, and highlights across
            devices. Optional — everything here works fully offline without it.
          </p>
          <input
            type="url"
            placeholder="Server URL (e.g. https://reader.example.com)"
            value={backendUrl}
            onChange={(e) => setBackendUrl(e.target.value)}
            required
            className="w-full rounded-md border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-xs outline-none focus:border-[var(--color-accent)]"
          />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-md border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-xs outline-none focus:border-[var(--color-accent)]"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-md border border-[var(--color-border)] bg-transparent px-3 py-1.5 text-xs outline-none focus:border-[var(--color-accent)]"
          />
          {error && <p className="text-xs text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-xs font-medium text-[var(--color-accent-fg)] disabled:opacity-60"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      )}
    </section>
  )
}
