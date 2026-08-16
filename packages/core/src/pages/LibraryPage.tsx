import { useEffect } from 'react'
import { motion } from 'motion/react'
import { useLibraryStore } from '@core/stores/useLibraryStore'
import { useDropImport } from '@core/hooks/useDropImport'
import { LibraryToolbar } from '@core/components/library/LibraryToolbar'
import { ContinueReadingRail } from '@core/components/library/ContinueReadingRail'
import { EmptyLibrary } from '@core/components/library/EmptyLibrary'
import { BookCard } from '@core/components/library/BookCard'
import { BookListRow } from '@core/components/library/BookListRow'
import { cn } from '@core/lib/cn'

export default function LibraryPage(): React.JSX.Element {
  const books = useLibraryStore((s) => s.books)
  const search = useLibraryStore((s) => s.search)
  const viewMode = useLibraryStore((s) => s.viewMode)
  const refresh = useLibraryStore((s) => s.refresh)
  const refreshRecent = useLibraryStore((s) => s.refreshRecent)
  const importActive = useLibraryStore((s) => s.importActive)
  const importProgress = useLibraryStore((s) => s.importProgress)
  const { dragging, onDragOver, onDragLeave, onDrop } = useDropImport()

  useEffect(() => {
    void refresh()
    void refreshRecent()
  }, [refresh, refreshRecent])

  return (
    <div
      className="relative flex min-h-full flex-col"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <LibraryToolbar />
      <ContinueReadingRail />

      {importActive && importProgress && (
        <div className="border-b border-[var(--color-border)] px-6 py-2 text-xs text-[var(--color-fg-muted)]">
          Importing {importProgress.done}/{importProgress.total} — {importProgress.currentFile}
        </div>
      )}

      {books.length === 0 ? (
        <EmptyLibrary searching={Boolean(search)} />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-6 px-6 py-6">
          {books.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-0.5 px-4 py-4">
          {books.map((book) => (
            <BookListRow key={book.id} book={book} />
          ))}
        </div>
      )}

      {dragging && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={cn(
            'pointer-events-none fixed inset-0 z-50 m-4 flex items-center justify-center rounded-2xl border-2 border-dashed border-[var(--color-accent)] bg-[var(--color-bg)]/90 backdrop-blur-sm'
          )}
        >
          <p className="text-lg font-medium text-[var(--color-accent)]">
            Drop PDFs or EPUBs to add them to your library
          </p>
        </motion.div>
      )}
    </div>
  )
}
