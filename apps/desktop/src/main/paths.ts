import { app } from 'electron'
import { existsSync, mkdirSync, writeFileSync, unlinkSync } from 'fs'
import { join, dirname } from 'path'

export interface AppPaths {
  dataDir: string
  libraryDir: string
  coversDir: string
  dbPath: string
  settingsPath: string
  syncStatePath: string
  logsDir: string
  isPortable: boolean
}

function canWrite(dir: string): boolean {
  try {
    mkdirSync(dir, { recursive: true })
    const probe = join(dir, '.write-probe')
    writeFileSync(probe, 'ok')
    unlinkSync(probe)
    return true
  } catch {
    return false
  }
}

/**
 * Resolution order: CLI flag > env var > a writable `data/` folder next to the
 * executable (portable mode) > the OS user-data directory.
 */
export function resolveAppPaths(): AppPaths {
  const cliFlag = process.argv.find((a) => a.startsWith('--data-dir='))?.split('=')[1]
  const envDir = process.env.EREADER_DATA_DIR
  const portableCandidate = join(dirname(app.getPath('exe')), 'data')

  let dataDir: string
  let isPortable = false

  if (cliFlag) {
    dataDir = cliFlag
    isPortable = true
  } else if (envDir) {
    dataDir = envDir
    isPortable = true
  } else if (
    (existsSync(join(dirname(app.getPath('exe')), 'portable.txt')) || existsSync(portableCandidate)) &&
    canWrite(portableCandidate)
  ) {
    dataDir = portableCandidate
    isPortable = true
  } else {
    dataDir = app.getPath('userData')
  }

  const libraryDir = join(dataDir, 'library')
  const coversDir = join(dataDir, 'covers')
  const logsDir = join(dataDir, 'logs')

  for (const dir of [dataDir, libraryDir, coversDir, logsDir]) {
    mkdirSync(dir, { recursive: true })
  }

  return {
    dataDir,
    libraryDir,
    coversDir,
    dbPath: join(dataDir, 'library.db'),
    settingsPath: join(dataDir, 'settings.json'),
    syncStatePath: join(dataDir, 'sync.json'),
    logsDir,
    isPortable
  }
}
