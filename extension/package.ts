// Makes the folder to load by hand, the same as a zip to download, and a zip for the Chrome Web Store, which gives the extension a key of its own.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const built = resolve('dist/extension'), folder = resolve('dist/Spensy for Chrome')
const { version } = JSON.parse(readFileSync('package.json', 'utf8')), manifest = JSON.parse(readFileSync(join(built, 'manifest.json'), 'utf8'))
if (manifest.version !== version) throw new Error(`The manifest says ${manifest.version}, but package.json says ${version}.`)
cpSync(built, folder, { recursive: true, force: true })
const temp = mkdtempSync(join(tmpdir(), 'spensy-zip-')), store = resolve(`dist/Spensy-${version}-store.zip`), download = resolve('dist/Spensy-for-Chrome.zip')
try {
  // With its key: people load this by hand, and an update must find the same records.
  cpSync(built, join(temp, 'Spensy for Chrome'), { recursive: true })
  rmSync(download, { force: true })
  execFileSync('zip', ['-qrX', download, 'Spensy for Chrome'], { cwd: temp })
  delete manifest.key
  writeFileSync(join(temp, 'Spensy for Chrome', 'manifest.json'), JSON.stringify(manifest, null, 2))
  rmSync(store, { force: true })
  execFileSync('zip', ['-qrX', store, '.'], { cwd: join(temp, 'Spensy for Chrome') })
} finally { rmSync(temp, { recursive: true, force: true }) }
console.log(`${folder}\n${download}\n${store}`)
