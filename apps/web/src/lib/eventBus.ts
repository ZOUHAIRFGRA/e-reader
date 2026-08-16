type Listener<T> = (payload: T) => void

export function createEventBus<T>(): {
  emit: (payload: T) => void
  subscribe: (listener: Listener<T>) => () => void
} {
  const listeners = new Set<Listener<T>>()
  return {
    emit: (payload) => listeners.forEach((l) => l(payload)),
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}
