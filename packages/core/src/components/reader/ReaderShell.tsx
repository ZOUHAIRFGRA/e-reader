import { useAutoHideChrome } from '@core/hooks/useAutoHideChrome'
import { ReaderTopBar } from './ReaderTopBar'
import { ReaderBottomBar } from './ReaderBottomBar'

export function ReaderShell({
  title,
  showToc = false,
  showSpreadToggle = false,
  children
}: {
  title: string
  showToc?: boolean
  showSpreadToggle?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  useAutoHideChrome()

  return (
    <div className="relative h-full w-full bg-[var(--reader-bg)]">
      <ReaderTopBar title={title} showToc={showToc} showSpreadToggle={showSpreadToggle} />
      {children}
      <ReaderBottomBar />
    </div>
  )
}
