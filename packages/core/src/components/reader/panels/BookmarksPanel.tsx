import { motion } from 'motion/react'
import { Trash2 } from 'lucide-react'
import type { Bookmark } from '@shared/types/annotation'

export function BookmarksPanel({
  bookmarks,
  onNavigate,
  onDelete
}: {
  bookmarks: Bookmark[]
  onNavigate: (bookmark: Bookmark) => void
  onDelete: (id: string) => void
}): React.JSX.Element {
  return (
    <motion.div
      initial={{ x: 320, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 320, opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="absolute inset-y-0 right-0 z-20 w-80 overflow-y-auto border-l border-white/10 bg-black/80 p-3 backdrop-blur-md"
    >
      <h2 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-white/50">
        Bookmarks
      </h2>
      {bookmarks.length === 0 && (
        <p className="px-2 text-sm text-white/40">
          No bookmarks yet — use the bookmark button to save your place.
        </p>
      )}
      {bookmarks
        .slice()
        .sort((a, b) => a.percent - b.percent)
        .map((b) => (
          <div key={b.id} className="group flex items-center gap-1 rounded-md hover:bg-white/10">
            <button
              onClick={() => onNavigate(b)}
              className="flex-1 truncate px-2 py-2 text-left text-sm text-white/80"
            >
              {b.label ?? `${Math.round(b.percent * 100)}% through`}
            </button>
            <button
              onClick={() => onDelete(b.id)}
              className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded text-white/40 opacity-0 hover:text-white group-hover:opacity-100"
              aria-label="Remove bookmark"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
    </motion.div>
  )
}
