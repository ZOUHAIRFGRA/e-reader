import { writeFile } from 'fs/promises'
import { join } from 'path'

export async function writeCover(
  coversDir: string,
  bookId: string,
  bytes: Buffer,
  ext: string
): Promise<string> {
  const fileName = `${bookId}.${ext}`
  await writeFile(join(coversDir, fileName), bytes)
  return fileName
}
