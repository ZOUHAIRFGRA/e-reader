import { motion, AnimatePresence } from 'motion/react'
import { useNavigate } from 'react-router'
import { ArrowLeft, Bookmark, BookmarkPlus, BookOpen, List, Maximize, StickyNote } from 'lucide-react'
import { useReaderStore } from '@core/stores/useReaderStore'
import { api } from '@platform/api'

export function ReaderTopBar({
  title,
  showToc = false,
  showSpreadToggle = false
}: {
  title: string
  showToc?: boolean
  showSpreadToggle?: boolean
}): React.JSX.Element {
  const navigate = useNavigate()
  const visible = useReaderStore((s) => s.chromeVisible)
  const panelOpen = useReaderStore((s) => s.panelOpen)
  const togglePanel = useReaderStore((s) => s.togglePanel)
  const requestBookmark = useReaderStore((s) => s.requestBookmark)
  const viewMode = useReaderStore((s) => s.viewMode)
  const setViewMode = useReaderStore((s) => s.setViewMode)

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.15 }}
          className="absolute inset-x-0 top-0 z-10 flex items-center gap-3 bg-gradient-to-b from-black/60 to-transparent px-4 py-3"
        >
          <button
            onClick={() => navigate('/')}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white hover:bg-black/50"
            aria-label="Back to library"
          >
            <ArrowLeft size={16} />
          </button>
          <span className="truncate text-sm font-medium text-white">{title}</span>
          <div className="flex-1" />
          {showToc && (
            <button
              onClick={() => togglePanel('toc')}
              className={`flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-black/50 ${panelOpen === 'toc' ? 'bg-[var(--color-accent)]/60' : 'bg-black/30'}`}
              aria-label="Table of contents"
            >
              <List size={15} />
            </button>
          )}
          {showSpreadToggle && (
            <button
              onClick={() => setViewMode(viewMode === 'spread' ? 'continuous' : 'spread')}
              className={`flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-black/50 ${viewMode === 'spread' ? 'bg-[var(--color-accent)]/60' : 'bg-black/30'}`}
              aria-label="Toggle two-page view"
              title="Toggle two-page view"
            >
              <BookOpen size={15} />
            </button>
          )}
          <button
            onClick={requestBookmark}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white hover:bg-black/50"
            aria-label="Add bookmark"
          >
            <BookmarkPlus size={15} />
          </button>
          <button
            onClick={() => togglePanel('bookmarks')}
            className={`flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-black/50 ${panelOpen === 'bookmarks' ? 'bg-[var(--color-accent)]/60' : 'bg-black/30'}`}
            aria-label="Bookmarks"
          >
            <Bookmark size={15} />
          </button>
          <button
            onClick={() => togglePanel('notes')}
            className={`flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-black/50 ${panelOpen === 'notes' ? 'bg-[var(--color-accent)]/60' : 'bg-black/30'}`}
            aria-label="Highlights and notes"
          >
            <StickyNote size={15} />
          </button>
          <button
            onClick={() => api.window.toggleFullscreen()}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white hover:bg-black/50"
            aria-label="Toggle fullscreen"
          >
            <Maximize size={15} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
