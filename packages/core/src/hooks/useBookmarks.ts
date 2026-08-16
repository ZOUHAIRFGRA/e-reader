import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { unwrap, api } from '@platform/api'
import type { Bookmark } from '@shared/types/annotation'

export function useBookmarks(bookId: string): {
  bookmarks: Bookmark[]
  refresh: () => Promise<void>
  add: (input: Omit<Bookmark, 'id' | 'createdAt' | 'bookId'>) => Promise<void>
  remove: (id: string) => Promise<void>
} {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])

  const refresh = useCallback(async () => {
    setBookmarks(await unwrap(api.bookmarks.list(bookId)))
  }, [bookId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const add = useCallback(
    async (input: Omit<Bookmark, 'id' | 'createdAt' | 'bookId'>) => {
      await unwrap(api.bookmarks.add({ ...input, bookId }))
      toast.success('Bookmark added')
      await refresh()
    },
    [bookId, refresh]
  )

  const remove = useCallback(
    async (id: string) => {
      await unwrap(api.bookmarks.remove(id))
      await refresh()
    },
    [refresh]
  )

  return { bookmarks, refresh, add, remove }
}
