import type { EReaderApi } from '@shared/types/api'

declare global {
  interface Window {
    api: EReaderApi
    dropFiles: {
      getPathForFile: (file: File) => string
    }
  }
}
