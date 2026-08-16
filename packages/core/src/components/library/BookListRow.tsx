import { useNavigate } from 'react-router'
import type { BookWithProgress } from '@shared/types/book'
import { CoverImage } from './CoverImage'

export function BookListRow({ book }: { book: BookWithProgress }): React.JSX.Element {
  const navigate = useNavigate()

  return (
    <button
      onClick={() => navigate(`/read/${book.id}`)}
      className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-[var(--color-border)]/30"
    >
      <div className="h-14 w-10 shrink-0 overflow-hidden rounded border border-[var(--color-border)]">
        <CoverImage book={book} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{book.title}</div>
        <div className="truncate text-xs text-[var(--color-fg-muted)]">
          {book.author ?? 'Unknown author'}
        </div>
      </div>
      <span className="shrink-0 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[10px] uppercase text-[var(--color-fg-muted)]">
        {book.format}
      </span>
      <div className="w-24 shrink-0 text-right text-xs text-[var(--color-fg-muted)]">
        {book.progressPercent > 0 ? `${Math.round(book.progressPercent * 100)}%` : '—'}
      </div>
    </button>
  )
}
