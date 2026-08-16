/**
 * Builds `book://`/`cover://` URLs with the id in the path, not the host.
 *
 * WHATWG URLs lowercase the host, which would corrupt our case-sensitive
 * nanoid ids — so the id must live in the path. But an empty host
 * (`cover:///<id>`, like `file:///<path>`) doesn't work either: Chromium's
 * URL parser only grants that exception to the literal `file:` scheme: for
 * any other "standard" scheme it rejects the empty host and silently
 * re-parses the first path segment as the host instead, lowercasing it right
 * back. So we give the host a fixed, already-lowercase placeholder and keep
 * the id entirely in the (case-preserving) path. Keep in sync with the
 * id-extraction logic in bookProtocol.ts.
 */
export function bookUrl(id: string): string {
  return `book://local/${encodeURIComponent(id)}`
}

export function coverUrl(id: string): string {
  return `cover://local/${encodeURIComponent(id)}`
}
