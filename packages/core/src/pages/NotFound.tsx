import { Link } from 'react-router'

export default function NotFound(): React.JSX.Element {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <p className="text-sm text-[var(--color-fg-muted)]">Page not found.</p>
      <Link to="/" className="text-sm text-[var(--color-accent)] hover:underline">
        Back to library
      </Link>
    </div>
  )
}
