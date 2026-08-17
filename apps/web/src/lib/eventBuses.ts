import { createEventBus } from './eventBus'
import type { ImportProgressEvent, ImportFinishedEvent, CoverNeededEvent } from '@shared/types/book'

// Split out from importBook.ts/platformApi.ts so sync.ts can also emit
// libraryChangedBus/coverNeededBus (after a pull actually applies changes)
// without a circular import between the modules.
export const importProgressBus = createEventBus<ImportProgressEvent>()
export const importFinishedBus = createEventBus<ImportFinishedEvent>()
export const libraryChangedBus = createEventBus<void>()
export const coverNeededBus = createEventBus<CoverNeededEvent>()
