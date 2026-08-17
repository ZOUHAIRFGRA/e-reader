import { useState } from 'react'
import { unwrap, api } from '@platform/api'

export function LoginPage({ onLoggedIn }: { onLoggedIn: () => void }): React.JSX.Element {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      // Web ignores the backendUrl argument — its API origin is fixed at
      // build time (see lib/config.ts), so an empty string is passed here.
      await unwrap(api.auth.login('', email, password))
      onLoggedIn()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[var(--color-bg)] p-[env(safe-area-inset-top)_env(safe-area-inset-right)_env(safe-area-inset-bottom)_env(safe-area-inset-left)] text-[var(--color-fg)]">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-6">
        <h1 className="mb-1 text-lg font-semibold">e-reader</h1>
        <p className="mb-6 text-sm text-[var(--color-fg-muted)]">Sign in to sync your library.</p>

        <label className="mb-1 block text-xs font-medium text-[var(--color-fg-muted)]" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mb-3 w-full rounded-md border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--color-accent)]"
        />

        <label className="mb-1 block text-xs font-medium text-[var(--color-fg-muted)]" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded-md border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--color-accent)]"
        />

        {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-[var(--color-accent)] px-3 py-2 text-sm font-medium text-[var(--color-accent-fg)] disabled:opacity-60"
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>

        <p className="mt-4 text-xs text-[var(--color-fg-muted)]">
          No account yet? Accounts are created on the server via <code>npm run server:create-user</code> — there's no
          self-signup.
        </p>
      </form>
    </div>
  )
}
