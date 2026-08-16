import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import type { BookWithProgress } from '@shared/types/book'
import type { ReadingProgress } from '@shared/types/progress'
import { unwrap, api } from '@platform/api'
import { useReaderStore } from '@core/stores/useReaderStore'
import { ReaderShell } from '@core/components/reader/ReaderShell'
import { PdfReader } from '@core/components/reader/pdf/PdfReader'
import { EpubReader } from '@core/components/reader/epub/EpubReader'

export default function ReaderPage(): React.JSX.Element {
  const { bookId } = useParams<{ bookId: string }>()
  const [book, setBook] = useState<BookWithProgress | null>(null)
  const [progress, setProgress] = useState<ReadingProgress | null>(null)
  const reset = useReaderStore((s) => s.reset)
  const requestedBookIdRef = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!bookId) return
    requestedBookIdRef.current = bookId
    reset()
    // Clear stale data immediately — otherwise, until the fetch below resolves,
    // this still renders the *previous* book's reader (PDF vs EPUB) underneath
    // the *new* book's id, which silently misattributes anything keyed by id
    // (bookmarks, progress writes, etc.) to the wrong book.
    setBook(null)
    setProgress(null)
    void (async () => {
      const [b, p] = await Promise.all([
        unwrap(api.book.get(bookId)),
        unwrap(api.progress.get(bookId))
      ])
      // If the user navigated to another book before this fetch resolved,
      // drop the stale result instead of overwriting the newer one.
      if (requestedBookIdRef.current !== bookId) return
      setBook(b)
      setProgress(p)
      void api.book.markOpened(bookId)
    })()
  }, [bookId, reset])

  if (!bookId || !book) {
    return <div className="flex h-full items-center justify-center text-sm text-white/60">Loading…</div>
  }

  return (
    <ReaderShell
      title={book.title}
      showToc={book.format === 'epub'}
      showSpreadToggle={book.format === 'pdf'}
    >
      {book.format === 'pdf' ? (
        <PdfReader
          bookId={bookId}
          initialPageIndex={progress?.pageIndex ?? 0}
          initialPageOffset={progress?.pageOffset ?? 0}
        />
      ) : (
        <EpubReader
          bookId={bookId}
          initialCfi={progress?.epubCfi ?? null}
          initialHref={progress?.epubHref ?? null}
        />
      )}
    </ReaderShell>
  )
}
