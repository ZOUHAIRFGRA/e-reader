// Defaults to same-origin (empty prefix) so a production deploy behind
// Caddy — where the API is reverse-proxied under the same domain as the
// web app — needs no configuration at all. Point VITE_API_URL at a
// separate origin (e.g. http://localhost:3001 for local dev, where the web
// dev server and the API run on different ports) when they're not co-hosted.
export const API_URL: string = import.meta.env.VITE_API_URL ?? ''

export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
