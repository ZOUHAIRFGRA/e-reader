import { createHash } from 'crypto'
import { createReadStream } from 'fs'

/**
 * Full-file sha256 — this is the content-addressing key blob storage, sync
 * dedup, and web's own sha256Hex() all rely on being byte-for-byte
 * identical to a plain digest of the whole file. A cheaper partial hash
 * (size + head/tail chunks) was tried here before sync existed, but the
 * server's blob upload verifies against a true full-file digest, so
 * anything else fails every upload for files over a couple MB.
 */
export function hashFile(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256')
    const stream = createReadStream(filePath)
    stream.on('data', (chunk: Buffer) => hash.update(chunk))
    stream.on('end', () => resolve(hash.digest('hex')))
    stream.on('error', reject)
  })
}
