import { Link, useLocation } from 'react-router'
import { Library, Settings, Sparkles } from 'lucide-react'
import { cn } from '@core/lib/cn'

// Near-duplicate of apps/desktop's Sidebar — it has no Electron dependency
// (just react-router + cn), so it could move into packages/core, but that
// refactor wasn't worth the risk to already-verified desktop code for this
// phase. A real candidate to de-duplicate later.
const NAV_ITEMS = [
  { to: '/', label: 'All Books', icon: Library },
  { to: '/settings', label: 'Settings', icon: Settings }
]

export function Sidebar(): React.JSX.Element {
  const location = useLocation()

  return (
    <aside className="flex w-56 shrink-0 flex-col gap-1 border-r border-[var(--color-border)] p-3">
      <div className="mb-4 flex items-center gap-2 px-2 text-sm font-semibold">
        <Sparkles size={16} className="text-[var(--color-accent)]" />
        e-reader
      </div>
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
        const active = location.pathname === to
        return (
          <Link
            key={to}
            to={to}
            className={cn(
              'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors',
              active
                ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]'
                : 'text-[var(--color-fg-muted)] hover:bg-[var(--color-border)]/40 hover:text-[var(--color-fg)]'
            )}
          >
            <Icon size={16} />
            {label}
          </Link>
        )
      })}
    </aside>
  )
}
