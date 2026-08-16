import { motion, AnimatePresence } from 'motion/react'
import { useReaderStore } from '@core/stores/useReaderStore'

export function ReaderBottomBar(): React.JSX.Element {
  const visible = useReaderStore((s) => s.chromeVisible)
  const currentPage = useReaderStore((s) => s.currentPage)
  const pageCount = useReaderStore((s) => s.pageCount)
  const percent = useReaderStore((s) => s.percent)

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.15 }}
          className="absolute inset-x-0 bottom-0 z-10 flex items-center gap-3 bg-gradient-to-t from-black/60 to-transparent px-4 py-3"
        >
          <span className="text-xs text-white/80">
            Page {Math.min(currentPage + 1, pageCount)} of {pageCount || '—'}
          </span>
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full bg-[var(--color-accent)]"
              style={{ width: `${Math.min(100, percent * 100)}%` }}
            />
          </div>
          <span className="w-10 text-right text-xs text-white/80">{Math.round(percent * 100)}%</span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
