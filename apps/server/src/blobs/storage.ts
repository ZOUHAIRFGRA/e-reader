import { join, dirname } from 'node:path'
import { mkdirSync, existsSync, statSync } from 'node:fs'

const BLOB_DIR = process.env.BLOB_STORAGE_DIR ?? join(process.cwd(), 'data', 'blobs')

const HASH_PATTERN = /^[a-f0-9]{64}$/i

export function isValidHash(hash: string): boolean {
  return HASH_PATTERN.test(hash)
}

// Sharded by the hash's first two characters so BLOB_DIR doesn't end up as
// one flat directory with tens of thousands of entries.
export function blobPath(hash: string): string {
  return join(BLOB_DIR, hash.slice(0, 2), hash.toLowerCase())
}

export function ensureBlobDirFor(hash: string): void {
  mkdirSync(dirname(blobPath(hash)), { recursive: true })
}

export function blobExists(hash: string): boolean {
  return existsSync(blobPath(hash))
}

export function blobSize(hash: string): number {
  return statSync(blobPath(hash)).size
}
