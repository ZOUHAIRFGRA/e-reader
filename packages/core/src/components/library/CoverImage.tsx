import { useMemo } from 'react'
import { cn } from '@core/lib/cn'
import type { Book } from '@shared/types/book'

const GRADIENTS = [
  'from-rose-500/70 to-orange-400/60',
  'from-indigo-500/70 to-sky-400/60',
  'from-emerald-500/70 to-teal-400/60',
  'from-fuchsia-500/70 to-purple-400/60',
  'from-amber-500/70 to-yellow-400/60'
]

function gradientFor(id: string): string {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  return GRADIENTS[hash % GRADIENTS.length]
}

function initials(title: string): string {
  return title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')
}

export function CoverImage({
  book,
  className
}: {
  book: Pick<Book, 'id' | 'title' | 'coverUrl'>
  className?: string
}): React.JSX.Element {
  const gradient = useMemo(() => gradientFor(book.id), [book.id])

  if (book.coverUrl) {
    return (
      <img
        src={book.coverUrl}
        alt=""
        draggable={false}
        className={cn('h-full w-full object-cover', className)}
        loading="lazy"
      />
    )
  }

  return (
    <div
      className={cn(
        `flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient} text-white`,
        className
      )}
    >
      <span className="px-2 text-center text-lg font-semibold drop-shadow">{initials(book.title)}</span>
    </div>
  )
}
