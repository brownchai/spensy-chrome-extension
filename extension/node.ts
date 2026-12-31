// What the engine takes from Node, in a browser. Copies of the records are made in store.ts, so the file functions have nothing to do.
import guide from '../IMPORT.md?raw'
import { sha256 } from './sha.ts'

;(globalThis as any).process ??= { env: { SPENSY_DATA_DIR: '/' }, platform: 'browser' }
export const randomUUID = () => crypto.randomUUID()
export const createHash = () => {
  let text = ''
  const hash = { update: (x: string) => { text += x; return hash }, digest: () => sha256(text) }
  return hash
}
export const existsSync = () => true, mkdirSync = () => {}, homedir = () => '/'
export const join = (...parts: string[]) => parts.filter(Boolean).join('/'), dirname = (path: string) => path.replace(/\/[^/]*$/, '')
export const readFileSync = () => guide
