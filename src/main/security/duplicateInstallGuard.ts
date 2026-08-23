import { existsSync, readdirSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { app, dialog } from 'electron'

// DMG install on macOS is just "drag the .app somewhere" — there is no
// installer step to gate, unlike NSIS on Windows. This runs at first launch
// instead: it looks for other copies of Nexus.app already sitting on the
// machine (a very common mistake is running it straight from ~/Downloads
// without ever moving it to /Applications) and warns before continuing.
function currentBundlePath(): string | null {
  const exe = realpathSync(process.execPath)
  const marker = '.app/'
  const idx = exe.indexOf(marker)
  if (idx === -1) return null
  return exe.slice(0, idx + marker.length - 1)
}

function findOtherCopies(currentPath: string): string[] {
  const searchDirs = [
    '/Applications',
    join(homedir(), 'Applications'),
    join(homedir(), 'Desktop'),
    join(homedir(), 'Downloads')
  ]

  const found: string[] = []
  for (const dir of searchDirs) {
    if (!existsSync(dir)) continue
    let entries: string[]
    try {
      entries = readdirSync(dir)
    } catch {
      continue
    }
    for (const name of entries) {
      if (name !== 'Nexus.app') continue
      const candidate = join(dir, name)
      let resolved: string
      try {
        resolved = realpathSync(candidate)
      } catch {
        continue
      }
      if (resolved !== currentPath) found.push(candidate)
    }
  }
  return found
}

export function warnIfDuplicateInstall(): void {
  if (process.platform !== 'darwin' || !app.isPackaged) return

  const current = currentBundlePath()
  if (!current) return

  const duplicates = findOtherCopies(current)
  if (duplicates.length === 0) return

  dialog.showMessageBoxSync({
    type: 'warning',
    title: 'Installation en double détectée',
    message: 'Une autre copie de Nexus a été trouvée sur cet ordinateur',
    detail:
      `En plus de celle-ci (${current}), Nexus est aussi présent ici :\n\n` +
      duplicates.join('\n') +
      '\n\nPour éviter les doublons et les données dupliquées, supprimez les copies inutilisées et ne gardez que celle installée dans /Applications.',
    buttons: ['Continuer']
  })
}
