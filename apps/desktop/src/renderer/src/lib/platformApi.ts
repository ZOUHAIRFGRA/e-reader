import type { IpcResult } from '@shared/types/api'

/** Unwraps an IpcResult, throwing on failure so call sites can just await + use the value. */
export async function unwrap<T>(promise: Promise<IpcResult<T>>): Promise<T> {
  const result = await promise
  if (!result.ok) throw new Error(result.error.message)
  return result.data
}

export const api = window.api

/** Resolves dropped Files to real filesystem paths via the preload-exposed dropFiles global — the desktop side of the seam useDropImport.ts calls through @platform/api. */
export function resolveDroppedFiles(files: File[]): string[] {
  return files
    .map((f) => window.dropFiles.getPathForFile(f))
    .filter((p): p is string => Boolean(p) && /\.(pdf|epub)$/i.test(p))
}
