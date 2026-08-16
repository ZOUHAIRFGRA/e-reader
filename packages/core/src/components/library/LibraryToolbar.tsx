import { LayoutGrid, List, Plus, Search } from 'lucide-react'
import { Input } from '@core/components/ui/input'
import { Button } from '@core/components/ui/button'
import { cn } from '@core/lib/cn'
import { useLibraryStore } from '@core/stores/useLibraryStore'
import type { LibrarySortField } from '@shared/types/book'

const SORT_OPTIONS: { value: LibrarySortField; label: string }[] = [
  { value: 'lastRead', label: 'Last read' },
  { value: 'added', label: 'Recently added' },
  { value: 'title', label: 'Title' },
  { value: 'author', label: 'Author' },
  { value: 'progress', label: 'Progress' }
]

export function LibraryToolbar(): React.JSX.Element {
  const search = useLibraryStore((s) => s.search)
  const setSearch = useLibraryStore((s) => s.setSearch)
  const sort = useLibraryStore((s) => s.sort)
  const setSort = useLibraryStore((s) => s.setSort)
  const viewMode = useLibraryStore((s) => s.viewMode)
  const setViewMode = useLibraryStore((s) => s.setViewMode)
  const pickAndImport = useLibraryStore((s) => s.pickAndImport)

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-[var(--color-border)] px-4 py-3 sm:px-6 sm:py-4">
      <div className="relative w-full sm:w-72">
        <Search
          size={15}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-fg-muted)]"
        />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title or author…"
          className="pl-8"
        />
      </div>

      <select
        value={sort}
        onChange={(e) => setSort(e.target.value as LibrarySortField)}
        className="h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-2 text-sm text-[var(--color-fg)] outline-none"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <div className="flex items-center rounded-lg border border-[var(--color-border)]">
        <button
          onClick={() => setViewMode('grid')}
          className={cn(
            'flex h-9 w-9 items-center justify-center rounded-l-lg',
            viewMode === 'grid' ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]' : 'text-[var(--color-fg-muted)]'
          )}
          aria-label="Grid view"
        >
          <LayoutGrid size={15} />
        </button>
        <button
          onClick={() => setViewMode('list')}
          className={cn(
            'flex h-9 w-9 items-center justify-center rounded-r-lg',
            viewMode === 'list' ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]' : 'text-[var(--color-fg-muted)]'
          )}
          aria-label="List view"
        >
          <List size={15} />
        </button>
      </div>

      <div className="hidden flex-1 sm:block" />

      <Button size="sm" onClick={() => void pickAndImport()}>
        <Plus size={15} />
        Add books
      </Button>
    </div>
  )
}
