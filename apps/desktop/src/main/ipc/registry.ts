import type { AppPaths } from '../paths'
import { registerLibraryHandlers } from './handlers/library.handlers'
import { registerBookHandlers } from './handlers/book.handlers'
import { registerProgressHandlers } from './handlers/progress.handlers'
import { registerAnnotationHandlers } from './handlers/annotations.handlers'
import { registerShelvesHandlers } from './handlers/shelves.handlers'
import { registerSettingsHandlers } from './handlers/settings.handlers'
import { registerAppHandlers } from './handlers/app.handlers'
import { registerSyncHandlers } from './handlers/sync.handlers'

export function registerAllHandlers(appPaths: AppPaths): void {
  registerLibraryHandlers(appPaths)
  registerBookHandlers()
  registerProgressHandlers()
  registerAnnotationHandlers()
  registerShelvesHandlers()
  registerSettingsHandlers()
  registerAppHandlers(appPaths)
  registerSyncHandlers()
}
