import { expect, test, type Page } from '@playwright/test'
import Database from 'better-sqlite3'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDb } from '../../server/db.ts'
import { ask, Browser, rows, run, setUp } from './base.ts'

const b = new Browser()
const dir = mkdtempSync(join(tmpdir(), 'spensy-backup-test-'))
test.describe.configure({ mode: 'serial' })
test.beforeAll(() => b.start())
test.afterAll(async () => { await b.stop(); rmSync(dir, { recursive: true, force: true }) })
const go = (p: Page, path: string) => p.goto(p.url().replace(/#.*/, `#${path}`))
const total = async (p: Page) => (await ask(p, '/transactions')).count
const add = async (p: Page, n: number, from: number) => {
  const { id } = await ask(p, '/imports', 'POST', { name: 'x', data: { person: 'Asha', account: 'HDFC Bank', transactions: rows(n, from) } })
  await ask(p, `/imports/${id}/commit`, 'POST', { rows: (await ask(p, `/imports/${id}`)).rows.map((r: { id: number }) => r.id) })
}
/** The folder dialog cannot be used in a test. A folder in the browser's private storage behaves the same once it is chosen. */
const fakeFolder = (p: Page) => p.evaluate(() => { (window as any).showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('My backups', { create: true }) })
const inFolder = (p: Page) => p.evaluate(async () => {
  const out: Record<string, number[]> = {}
  for await (const [name, h] of (await (await navigator.storage.getDirectory()).getDirectoryHandle('My backups') as any).entries()) out[name] = [...new Uint8Array(await (await h.getFile()).arrayBuffer())]
  return out
})
const open = async (p: Page, file: string, data?: Uint8Array | string) => { if (data !== undefined) writeFileSync(join(dir, file), data); await p.getByLabel('Backup file', { exact: true }).setInputFiles(join(dir, file)) }
let p: Page

test('asks for a folder once there are records, and saves after every change', async () => {
  p = await b.open(); await setUp(p)
  await expect(p.getByText('See where your money goes')).toBeVisible()
  await expect(p.getByText('Your records are only inside this browser.')).toHaveCount(0)
  await add(p, 3, 0)
  await p.reload(); await fakeFolder(p)
  await p.getByRole('button', { name: 'Choose a folder' }).click()
  await expect(p.getByText('Backups are on')).toBeVisible()
  await expect(p.getByText('Your records are only inside this browser.')).toHaveCount(0)
  let files = await inFolder(p)
  expect(Object.keys(files)).toHaveLength(1)
  expect(Object.keys(files)[0]).toMatch(/^Spensy \d{4}-\d\d-\d\d \(\w{4}\)\.db$/)
  await add(p, 4, 10)
  await expect.poll(async () => {
    files = await inFolder(p)
    writeFileSync(join(dir, 'folder.db'), new Uint8Array(Object.values(files)[0]))
    const db = new Database(join(dir, 'folder.db'), { readonly: true })
    try { return [db.pragma('integrity_check', { simple: true }), db.prepare('SELECT count(*) FROM transactions').pluck().get()] } finally { db.close() }
  }, { timeout: 8000 }).toEqual(['ok', 7])
  expect(Object.keys(files)).toHaveLength(1)
})
test('a change just before everything closes is backed up the next time', async () => {
  await add(p, 1, 60)
  await b.restart()
  p = await b.open()
  await expect.poll(async () => { const f = Object.values(await inFolder(p))[0]; writeFileSync(join(dir, 'late.db'), new Uint8Array(f)); const db = new Database(join(dir, 'late.db'), { readonly: true }); try { return db.prepare('SELECT count(*) FROM transactions').pluck().get() } finally { db.close() } }, { timeout: 8000 }).toBe(8)
})
test('says so when the browser wants to be asked again, or when saving fails', async () => {
  // Any open page may carry the engine.
  const engine = b.context.pages().flatMap(x => x.workers())[0]
  await engine.evaluate(() => { (globalThis as any).was = (FileSystemHandle.prototype as any).queryPermission; (FileSystemHandle.prototype as any).queryPermission = async () => 'prompt' })
  await p.reload().catch(() => {})
  p = await b.open()
  for (const w of p.workers()) await w.evaluate(() => { (FileSystemHandle.prototype as any).queryPermission = async () => 'prompt' })
  const carrier = b.context.pages().find(x => x.workers().length)!
  await carrier.workers()[0].evaluate(() => { (FileSystemHandle.prototype as any).queryPermission = async () => 'prompt' })
  await add(p, 1, 70); await p.reload()
  for (const x of b.context.pages()) for (const w of x.workers()) await w.evaluate(() => { (FileSystemHandle.prototype as any).queryPermission = async () => 'prompt' })
  await ask(p, '/chapters', 'POST', { name: 'Poke' }); await go(p, '/'); await p.evaluate(() => (globalThis as any).spensyLocal.run('status'))
  await go(p, '/settings')
  await expect(p.getByText(/^Paused: the browser asks/)).toBeVisible()
  for (const x of b.context.pages()) for (const w of x.workers()) await w.evaluate(() => { (FileSystemHandle.prototype as any).queryPermission = async () => 'granted'; (FileSystemFileHandle.prototype as any).createWritable = async () => { throw new Error('The disk is full.') } })
  await p.getByRole('button', { name: 'Turn on again' }).click()
  await expect(p.getByText('The backup was not saved.', { exact: false })).toBeVisible()
  await expect(p.getByText(/did not work: The disk is full\./)).toBeVisible()
  b.problems = b.problems.filter(x => !x.includes('disk is full'))
})
test('downloads a backup, and opens it after everything was lost', async () => {
  const n = await total(p)
  expect(n).toBe(9)
  await go(p, '/settings')
  const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download a backup file' }).click()])
  expect(file.suggestedFilename()).toMatch(/^Spensy \d{4}-\d\d-\d\d\.db$/)
  await file.saveAs(join(dir, 'mine.db'))
  const fresh = new Browser(); await fresh.start()
  const q = await fresh.open()
  await expect(q.getByRole('button', { name: 'Open a backup' })).toBeVisible()
  await open(q, 'mine.db')
  await expect(q.getByRole('navigation', { name: 'Main' }).first()).toBeVisible()
  expect(await total(q)).toBe(n)
  await fresh.stop()
})
test('refuses files that are not whole Spensy backups, and changes nothing', async () => {
  const n = await total(p), good = readFileSync(join(dir, 'mine.db'))
  const newer = Buffer.from(good); newer.writeUInt32BE(99, 60)
  const damaged = Buffer.from(good); damaged.fill(7, 4096, 30000)
  const strange = new Database(join(dir, 'strange.db')); strange.exec('CREATE TABLE a (b)'); strange.close()
  const cases: [string, Uint8Array | string | undefined, string][] = [
    ['text.db', 'hello', 'This is not a Spensy backup.'], ['empty.db', '', 'This is not a Spensy backup.'], ['newer.db', newer, 'comes from a newer Spensy'],
    ['damaged.db', damaged, 'This file is damaged'], ['half.db', good.subarray(0, Math.floor(good.length / 2)), 'This file is damaged'], ['strange.db', undefined, 'This file is damaged']
  ]
  for (const [name, data, words] of cases) {
    await open(p, name, data)
    await p.getByRole('button', { name: 'Replace', exact: true }).click()
    await expect(p.getByRole('dialog').getByText(words)).toBeVisible()
    await p.getByRole('button', { name: 'Cancel' }).click()
    await expect(p.getByRole('dialog')).toHaveCount(0)
  }
  expect(await total(p)).toBe(n)
})
test('opens a backup of the Mac app, and can go back to what was there', async () => {
  const n = await total(p)
  const mac = openDb(':memory:'); mac.close()
  const path = join(dir, 'mac.db'), db = new Database(path)
  // As the Mac app keeps it, with a write-ahead log.
  db.pragma('journal_mode = WAL')
  const from = new Database(join(dir, 'mine.db'), { readonly: true })
  const schema = from.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").pluck().all() as string[]
  for (const s of schema) db.exec(s)
  db.exec("INSERT INTO people VALUES (1, 'Meera'); INSERT INTO accounts (person_id, name, kind) VALUES (1, 'Axis', 'bank')")
  db.pragma(`user_version = ${from.pragma('user_version', { simple: true })}`)
  from.close(); db.close()
  expect(readFileSync(path)[18]).toBe(2)
  await open(p, 'mac.db')
  await expect(p.getByRole('dialog').getByText('mac.db')).toBeVisible()
  await Promise.all([p.waitForEvent('load'), p.getByRole('button', { name: 'Replace', exact: true }).click()])
  await expect(p.getByRole('heading', { level: 1 })).toBeVisible()
  expect((await ask(p, '/bootstrap')).people.map((x: { name: string }) => x.name)).toEqual(['Meera'])
  const copies = await run<{ name: string }[]>(p, 'copies')
  expect(copies[0].name).toContain('before-restore')
  await go(p, '/settings')
  await p.getByText(/^Earlier copies in this browser/).click()
  await p.getByRole('list', { name: 'Earlier copies' }).getByRole('listitem').filter({ hasText: 'Before opening a backup' }).first().getByRole('button').click()
  await Promise.all([p.waitForEvent('load'), p.getByRole('button', { name: 'Replace', exact: true }).click()])
  await expect(p.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await total(p)).toBe(n)
})
test('downloads the CSV and the full export', async () => {
  await go(p, '/settings')
  for (const [name, start] of [['Transactions (CSV)', '\uFEFFdate,amount'], ['Everything (JSON)', '{"exported_at"']]) {
    const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: `Download ${name}` }).click()])
    await file.saveAs(join(dir, 'export'))
    expect(readFileSync(join(dir, 'export'), 'utf8').startsWith(start)).toBe(true)
  }
})
