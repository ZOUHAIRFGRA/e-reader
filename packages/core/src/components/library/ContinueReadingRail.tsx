import { useNavigate } from 'react-router'
import { useLibraryStore } from '@core/stores/useLibraryStore'
import { CoverImage } from './CoverImage'

export function ContinueReadingRail(): React.JSX.Element | null {
  const recent = useLibraryStore((s) => s.recent)
  const navigate = useNavigate()

  if (recent.length === 0) return null

  return (
    <div className="border-b border-[var(--color-border)] px-6 py-5">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--color-fg-muted)]">
        Continue reading
      </h2>
      <div className="flex gap-4 overflow-x-auto pb-1">
        {recent.map((book) => (
          <button
            key={book.id}
            onClick={() => navigate(`/read/${book.id}`)}
            className="group flex w-28 shrink-0 flex-col text-left"
          >
            <div className="relative aspect-[2/3] w-28 overflow-hidden rounded-lg border border-[var(--color-border)] shadow-sm">
              <CoverImage book={book} />
              <div className="absolute inset-x-0 bottom-0 h-1 bg-black/30">
                <div
                  className="h-full bg-[var(--color-accent)]"
                  style={{ width: `${Math.min(100, book.progressPercent * 100)}%` }}
                />
              </div>
            </div>
            <div className="mt-1.5 truncate text-xs font-medium">{book.title}</div>
          </button>
        ))}
      </div>
    </div>
  )
}
