import { Minus, Square, X } from 'lucide-react'
import { api } from '@platform/api'

export function TitleBar(): React.JSX.Element {
  return (
    <div className="titlebar-drag flex h-10 shrink-0 items-center justify-between border-b border-[var(--color-border)] pl-4">
      <span className="text-xs font-medium tracking-wide text-[var(--color-fg-muted)]">e-reader</span>
      <div className="titlebar-no-drag flex h-full">
        <button
          className="flex h-full w-11 items-center justify-center text-[var(--color-fg-muted)] hover:bg-[var(--color-border)]/40"
          onClick={() => api.window.minimize()}
          aria-label="Minimize"
        >
          <Minus size={14} />
        </button>
        <button
          className="flex h-full w-11 items-center justify-center text-[var(--color-fg-muted)] hover:bg-[var(--color-border)]/40"
          onClick={() => api.window.maximize()}
          aria-label="Maximize"
        >
          <Square size={12} />
        </button>
        <button
          className="flex h-full w-11 items-center justify-center text-[var(--color-fg-muted)] hover:bg-red-500 hover:text-white"
          onClick={() => api.window.close()}
          aria-label="Close"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
