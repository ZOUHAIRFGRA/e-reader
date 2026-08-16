import type { IpcResult } from '@shared/types/api'

export function ok<T>(data: T): IpcResult<T> {
  return { ok: true, data }
}

/** Never leaks stack traces or absolute filesystem paths to the renderer. */
export function fail<T>(err: unknown): IpcResult<T> {
  const message = err instanceof Error ? err.message : 'Unknown error'
  return { ok: false, error: { code: 'ERR', message } }
}
