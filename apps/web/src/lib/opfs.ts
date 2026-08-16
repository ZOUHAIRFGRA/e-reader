// Book bytes live in the Origin Private File System, not IndexedDB — pdf.js
// and epub.js already load whole-file bytes today (confirmed true for the
// desktop client too, for the same reason: neither library streams from a
// custom scheme), and OPFS gives real file-handle read performance for that
// instead of holding everything in a JS ArrayBuffer indefinitely.

let rootPromise: Promise<FileSystemDirectoryHandle> | null = null

async function getBooksDir(): Promise<FileSystemDirectoryHandle> {
  if (!rootPromise) {
    rootPromise = navigator.storage.getDirectory()
  }
  const root = await rootPromise
  return root.getDirectoryHandle('books', { create: true })
}

export async function readBookFile(bookId: string): Promise<ArrayBuffer | null> {
  try {
    const dir = await getBooksDir()
    const handle = await dir.getFileHandle(bookId)
    const file = await handle.getFile()
    return await file.arrayBuffer()
  } catch {
    return null
  }
}

export async function writeBookFile(bookId: string, bytes: ArrayBuffer): Promise<void> {
  const dir = await getBooksDir()
  const handle = await dir.getFileHandle(bookId, { create: true })
  const writable = await handle.createWritable()
  await writable.write(bytes)
  await writable.close()
}

export async function deleteBookFile(bookId: string): Promise<void> {
  const dir = await getBooksDir()
  await dir.removeEntry(bookId).catch(() => {})
}

export async function hasBookFile(bookId: string): Promise<boolean> {
  try {
    const dir = await getBooksDir()
    await dir.getFileHandle(bookId)
    return true
  } catch {
    return false
  }
}
