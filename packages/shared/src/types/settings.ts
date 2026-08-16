export type AppTheme = 'dark' | 'light' | 'system'
export type ReaderTheme = 'light' | 'sepia' | 'night'

export interface EpubTypography {
  fontSize: number // percent, e.g. 100
  lineHeight: number
  fontFamily: 'serif' | 'sans' | 'system'
  margin: number // px
  justify: boolean
}

export interface Settings {
  appTheme: AppTheme
  readerTheme: ReaderTheme
  reduceMotion: boolean
  defaultViewMode: 'single' | 'continuous' | 'spread'
  epub: EpubTypography
  libraryImportMode: 'copy' | 'reference'
}

export const DEFAULT_SETTINGS: Settings = {
  appTheme: 'dark',
  readerTheme: 'night',
  reduceMotion: false,
  defaultViewMode: 'continuous',
  epub: {
    fontSize: 100,
    lineHeight: 1.5,
    fontFamily: 'serif',
    margin: 48,
    justify: false
  },
  libraryImportMode: 'copy'
}
