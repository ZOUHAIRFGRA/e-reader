import { useCallback, useEffect, useRef } from 'react'

/**
 * Coalesces frequent updates into a single trailing call, with a manual
 * `flush()` for save-on-close / visibility-change / unmount paths where we
 * can't afford to lose the last position.
 */
export function useDebouncedPersist<T>(
  persist: (value: T) => void,
  delayMs = 400
): { schedule: (value: T) => void; flush: () => void } {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<T | null>(null)
  const persistRef = useRef(persist)
  persistRef.current = persist

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    if (pending.current !== null) {
      persistRef.current(pending.current)
      pending.current = null
    }
  }, [])

  const schedule = useCallback(
    (value: T) => {
      pending.current = value
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(flush, delayMs)
    },
    [delayMs, flush]
  )

  useEffect(() => {
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', flush)
    return () => {
      window.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', flush)
      flush()
    }
  }, [flush])

  return { schedule, flush }
}
