import type { IpcResult } from '@shared/types/api'

/** Unwraps an IpcResult, throwing on failure so call sites can just await + use the value. */
export async function unwrap<T>(promise: Promise<IpcResult<T>>): Promise<T> {
  const result = await promise
  if (!result.ok) throw new Error(result.error.message)
  return result.data
}

export const api = window.api
