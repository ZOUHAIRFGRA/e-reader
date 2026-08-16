import { motion } from 'motion/react'
import { Trash2 } from 'lucide-react'
import type { Annotation } from '@shared/types/annotation'
import { colorValueFor } from './highlightColors'

export function NotesPanel({
  annotations,
  onNavigate,
  onDelete
}: {
  annotations: Annotation[]
  onNavigate: (annotation: Annotation) => void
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
        Highlights &amp; Notes
      </h2>
      {annotations.length === 0 && (
        <p className="px-2 text-sm text-white/40">
          No highlights yet — select text while reading to highlight or add a note.
        </p>
      )}
      {annotations
        .slice()
        .sort((a, b) => a.percent - b.percent)
        .map((a) => (
          <div key={a.id} className="group mb-1 rounded-md hover:bg-white/10">
            <button onClick={() => onNavigate(a)} className="flex w-full gap-2 px-2 py-2 text-left">
              <span
                className="mt-1 h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: colorValueFor(a.color) }}
              />
              <span className="min-w-0 flex-1">
                {a.selectedText && (
                  <span className="line-clamp-2 block text-xs text-white/70">"{a.selectedText}"</span>
                )}
                {a.note && <span className="mt-1 block truncate text-sm text-white/90">{a.note}</span>}
              </span>
            </button>
            <button
              onClick={() => onDelete(a.id)}
              className="ml-7 mt-[-4px] flex h-6 w-6 items-center justify-center rounded text-white/40 opacity-0 hover:text-white group-hover:opacity-100"
              aria-label="Remove highlight"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
    </motion.div>
  )
}
