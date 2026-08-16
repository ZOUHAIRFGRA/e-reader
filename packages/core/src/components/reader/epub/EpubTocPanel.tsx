import type { NavItem } from 'epubjs'
import { motion } from 'motion/react'
import { cn } from '@core/lib/cn'

function TocItem({
  item,
  depth,
  onNavigate
}: {
  item: NavItem
  depth: number
  onNavigate: (href: string) => void
}): React.JSX.Element {
  return (
    <div>
      <button
        onClick={() => onNavigate(item.href)}
        className={cn(
          'block w-full truncate rounded-md px-2 py-1.5 text-left text-sm text-white/80 hover:bg-white/10'
        )}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {item.label.trim()}
      </button>
      {item.subitems?.map((sub) => (
        <TocItem key={sub.id} item={sub} depth={depth + 1} onNavigate={onNavigate} />
      ))}
    </div>
  )
}

export function EpubTocPanel({
  toc,
  onNavigate
}: {
  toc: NavItem[]
  onNavigate: (href: string) => void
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
        Contents
      </h2>
      {toc.map((item) => (
        <TocItem key={item.id} item={item} depth={0} onNavigate={onNavigate} />
      ))}
    </motion.div>
  )
}
