import { useEffect, useRef } from 'react'
import { useReaderStore } from '@core/stores/useReaderStore'

const IDLE_MS = 2500

export function useAutoHideChrome(): void {
  const showChrome = useReaderStore((s) => s.showChrome)
  const hideChrome = useReaderStore((s) => s.hideChrome)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const reset = (): void => {
      showChrome()
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(hideChrome, IDLE_MS)
    }
    reset()
    window.addEventListener('mousemove', reset)
    window.addEventListener('keydown', reset)
    return () => {
      window.removeEventListener('mousemove', reset)
      window.removeEventListener('keydown', reset)
      if (timer.current) clearTimeout(timer.current)
    }
  }, [showChrome, hideChrome])
}
