import { openSync, readSync, closeSync } from 'fs'
import type { BookFormat } from '@shared/types/book'

/** Sniffs the real file type from magic bytes rather than trusting the extension. */
export function detectFormat(filePath: string): BookFormat | null {
  const fd = openSync(filePath, 'r')
  try {
    const buf = Buffer.alloc(8)
    const bytesRead = readSync(fd, buf, 0, 8, 0)
    if (bytesRead >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'pdf'
    // EPUB is a zip (PK\x03\x04) that we further trust based on the .epub extension,
    // since zip magic bytes alone are ambiguous.
    if (bytesRead >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
      return 'epub'
    }
    return null
  } finally {
    closeSync(fd)
  }
}

export const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024 * 1024 // 2 GB
