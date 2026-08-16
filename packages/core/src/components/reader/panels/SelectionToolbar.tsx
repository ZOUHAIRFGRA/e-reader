import { useState } from 'react'
import { motion } from 'motion/react'
import { StickyNote } from 'lucide-react'
import { HIGHLIGHT_COLORS, type HighlightColorName } from './highlightColors'

export interface SelectionRect {
  x: number
  y: number
}

export function SelectionToolbar({
  position,
  onHighlight,
  onNote,
  onDismiss
}: {
  position: SelectionRect
  onHighlight: (color: string) => void
  onNote: (color: string, note: string) => void
  onDismiss: () => void
}): React.JSX.Element {
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [pendingColor, setPendingColor] = useState<HighlightColorName>(HIGHLIGHT_COLORS[0].name)

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.12 }}
      style={{ position: 'fixed', left: position.x, top: position.y, transform: 'translate(-50%, -100%)' }}
      className="z-30 flex flex-col gap-2 rounded-lg border border-white/10 bg-black/90 p-2 shadow-xl backdrop-blur-md"
      onMouseDown={(e) => e.preventDefault()}
    >
      {!noteOpen ? (
        <div className="flex items-center gap-1.5">
          {HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c.name}
              onClick={() => onHighlight(c.name)}
              className="h-6 w-6 rounded-full ring-1 ring-white/20 transition-transform hover:scale-110"
              style={{ backgroundColor: c.value }}
              aria-label={`Highlight ${c.name}`}
            />
          ))}
          <div className="mx-1 h-5 w-px bg-white/15" />
          <button
            onClick={() => setNoteOpen(true)}
            className="flex h-6 w-6 items-center justify-center rounded text-white/70 hover:text-white"
            aria-label="Add note"
          >
            <StickyNote size={15} />
          </button>
        </div>
      ) : (
        <div className="flex w-56 flex-col gap-2">
          <div className="flex items-center gap-1.5">
            {HIGHLIGHT_COLORS.map((c) => (
              <button
                key={c.name}
                onClick={() => setPendingColor(c.name)}
                className={`h-5 w-5 rounded-full ring-1 transition-transform hover:scale-110 ${pendingColor === c.name ? 'ring-2 ring-white' : 'ring-white/20'}`}
                style={{ backgroundColor: c.value }}
                aria-label={`Note color ${c.name}`}
              />
            ))}
          </div>
          <textarea
            autoFocus
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Write a note…"
            rows={2}
            className="w-full resize-none rounded-md border border-white/15 bg-white/5 px-2 py-1 text-xs text-white outline-none placeholder:text-white/30"
          />
          <div className="flex justify-end gap-2">
            <button onClick={onDismiss} className="text-xs text-white/50 hover:text-white">
              Cancel
            </button>
            <button
              onClick={() => onNote(pendingColor, noteText)}
              className="rounded bg-[var(--color-accent)] px-2 py-1 text-xs font-medium text-[var(--color-accent-fg)]"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </motion.div>
  )
}
