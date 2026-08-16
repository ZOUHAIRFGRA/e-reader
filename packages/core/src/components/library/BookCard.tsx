import { motion } from 'motion/react'
import { useNavigate } from 'react-router'
import type { BookWithProgress } from '@shared/types/book'
import { CoverImage } from './CoverImage'

export function BookCard({ book }: { book: BookWithProgress }): React.JSX.Element {
  const navigate = useNavigate()

  return (
    <motion.button
      layout
      onClick={() => navigate(`/read/${book.id}`)}
      className="group flex flex-col text-left"
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-elevated)] shadow-sm">
        <CoverImage book={book} />
        {book.progressPercent > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/30">
            <div
              className="h-full bg-[var(--color-accent)]"
              style={{ width: `${Math.min(100, book.progressPercent * 100)}%` }}
            />
          </div>
        )}
        <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/10" />
      </div>
      <div className="mt-2 truncate text-sm font-medium">{book.title}</div>
      <div className="truncate text-xs text-[var(--color-fg-muted)]">{book.author ?? 'Unknown author'}</div>
    </motion.button>
  )
}
