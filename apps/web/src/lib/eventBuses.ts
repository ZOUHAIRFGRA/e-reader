import { createEventBus } from './eventBus'
import type { ImportProgressEvent, ImportFinishedEvent } from '@shared/types/book'

// Split out from importBook.ts so sync.ts can also emit libraryChangedBus
// (after a pull actually applies changes) without a circular import between
// the two modules.
export const importProgressBus = createEventBus<ImportProgressEvent>()
export const importFinishedBus = createEventBus<ImportFinishedEvent>()
export const libraryChangedBus = createEventBus<void>()
