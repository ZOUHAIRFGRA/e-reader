import { useCallback, useState } from 'react'
import { useLibraryStore } from '@core/stores/useLibraryStore'

export function useDropImport(): {
  dragging: boolean
  onDragOver: (e: React.DragEvent) => void
  onDragLeave: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
} {
  const [dragging, setDragging] = useState(false)
  const importPaths = useLibraryStore((s) => s.importPaths)

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(true)
  }, [])

  const onDragLeave = useCallback((e: React.DragEvent) => {
    if (e.currentTarget === e.target) setDragging(false)
  }, [])

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragging(false)
      const files = Array.from(e.dataTransfer.files)
      const paths = files
        .map((f) => window.dropFiles.getPathForFile(f))
        .filter((p): p is string => Boolean(p) && /\.(pdf|epub)$/i.test(p))
      if (paths.length > 0) void importPaths(paths)
    },
    [importPaths]
  )

  return { dragging, onDragOver, onDragLeave, onDrop }
}
