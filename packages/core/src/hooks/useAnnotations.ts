import { useCallback, useEffect, useState } from 'react'
import { unwrap, api } from '@platform/api'
import type { Annotation } from '@shared/types/annotation'

export function useAnnotations(bookId: string): {
  annotations: Annotation[]
  refresh: () => Promise<void>
  add: (input: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt' | 'bookId'>) => Promise<Annotation>
  update: (id: string, patch: Partial<Annotation>) => Promise<void>
  remove: (id: string) => Promise<void>
} {
  const [annotations, setAnnotations] = useState<Annotation[]>([])

  const refresh = useCallback(async () => {
    setAnnotations(await unwrap(api.annotations.list(bookId)))
  }, [bookId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const add = useCallback(
    async (input: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt' | 'bookId'>) => {
      const created = await unwrap(api.annotations.add({ ...input, bookId }))
      await refresh()
      return created
    },
    [bookId, refresh]
  )

  const update = useCallback(
    async (id: string, patch: Partial<Annotation>) => {
      await unwrap(api.annotations.update(id, patch))
      await refresh()
    },
    [refresh]
  )

  const remove = useCallback(
    async (id: string) => {
      await unwrap(api.annotations.remove(id))
      await refresh()
    },
    [refresh]
  )

  return { annotations, refresh, add, update, remove }
}
