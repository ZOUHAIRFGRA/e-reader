import { createHash } from 'crypto'
import { openSync, readSync, closeSync, statSync } from 'fs'

const CHUNK = 1024 * 1024 // 1MB

/**
 * Fast dedupe key: sha256 of the first + last 1MB plus file size, avoiding a
 * full-file read for large books while still being resistant to false positives.
 */
export function hashFile(filePath: string): string {
  const size = statSync(filePath).size
  const fd = openSync(filePath, 'r')
  try {
    const hash = createHash('sha256')
    hash.update(String(size))

    const head = Buffer.alloc(Math.min(CHUNK, size))
    readSync(fd, head, 0, head.length, 0)
    hash.update(head)

    if (size > CHUNK) {
      const tailStart = Math.max(0, size - CHUNK)
      const tail = Buffer.alloc(size - tailStart)
      readSync(fd, tail, 0, tail.length, tailStart)
      hash.update(tail)
    }

    return hash.digest('hex')
  } finally {
    closeSync(fd)
  }
}
