import { BookOpen, Plus } from 'lucide-react'
import { Button } from '@core/components/ui/button'
import { useLibraryStore } from '@core/stores/useLibraryStore'

export function EmptyLibrary({ searching }: { searching: boolean }): React.JSX.Element {
  const pickAndImport = useLibraryStore((s) => s.pickAndImport)

  if (searching) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-24 text-center">
        <p className="text-sm text-[var(--color-fg-muted)]">No books match your search.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-24 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-elevated)]">
        <BookOpen size={26} className="text-[var(--color-fg-muted)]" />
      </div>
      <div>
        <p className="text-base font-medium">Your library is empty</p>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          Drop PDF or EPUB files anywhere to add them, or
        </p>
      </div>
      <Button onClick={() => void pickAndImport()}>
        <Plus size={15} />
        Add your first book
      </Button>
    </div>
  )
}
