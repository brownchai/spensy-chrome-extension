// Spensy's engine in a worker: the same code as in server/, answering the pages through a channel instead of a web address.
import './node.ts'
import Database, { files } from './sqlite.ts'
import { getSetting, openDb, UserError, VERSION } from '../server/db.ts'
import { createApp } from '../server/app.ts'
import { localDate } from './backup.ts'
import { addSample } from './sample.ts'
import { folderState, keepCopy, listCopies, readCopy, recall, remember, saveToFolder } from './store.ts'

const FILE = '/ledger.db'
const me = crypto.randomUUID(), channel = new BroadcastChannel('spensy')
let db: Database, app: ReturnType<typeof createApp>
const versionOf = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset).getUint32(60)

async function start() {
  if (files.getFileNames().includes(FILE)) {
    const now: Uint8Array = files.exportFile(FILE), v = versionOf(now)
    if (v > 0 && v < VERSION) await keepCopy(now, 'before-update')
  }
  db = openDb(FILE) as unknown as Database
  app = createApp(db as never, null)
}
const isSample = () => getSetting(db as never, 'sample') === '1'
const hasPeople = () => Boolean(db.prepare('SELECT 1 FROM people').get())

/* ---------- Backups to the folder ---------- */
let timer: ReturnType<typeof setTimeout> | undefined
async function save() {
  clearTimeout(timer); timer = undefined
  if (isSample() || !hasPeople()) return
  await saveToFolder(db.bytes(), localDate())
  channel.postMessage({ kind: 'saved' })
}
const saveSoon = async () => {
  if (isSample()) return
  await remember('to-save', true)
  timer ??= setTimeout(() => { save().catch(() => channel.postMessage({ kind: 'saved' })) }, 2000)
}

/* ---------- Taking the place of the records ---------- */
/** Looks at a file closely, in memory, before it may replace anything. */
function check(given: Uint8Array): Uint8Array {
  const bytes = given.slice()
  if (new TextDecoder().decode(bytes.subarray(0, 15)) !== 'SQLite format 3') throw new UserError('This is not a Spensy backup. Choose a file whose name ends in .db.')
  bytes[18] = bytes[19] = 1 // The Mac version keeps a second file beside its database; a backup does not need it.
  if (versionOf(bytes) > VERSION) throw new UserError('This backup comes from a newer Spensy. Update Spensy first, then open it.')
  let copy: Database | undefined
  try {
    copy = Database.from(bytes)
    if (copy.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('damaged')
    if (copy.pragma('foreign_key_check').length) throw new Error('damaged')
    if (versionOf(bytes) < 1 || !copy.prepare('SELECT count(*) FROM people').pluck().get()) throw new Error('empty')
    copy.prepare('SELECT count(*) FROM transactions').get()
  } catch { throw new UserError('This file is damaged, or it is not a Spensy backup. Your records have not changed.') } finally { copy?.close() }
  return bytes
}
async function replace(bytes: Uint8Array | null) {
  const before = db.bytes()
  db.close()
  try { if (bytes) files.importDb(FILE, bytes); else files.unlink(FILE); await start() }
  catch (e) { try { db.close() } catch { /* it did not open */ } files.importDb(FILE, before); await start(); throw e }
  channel.postMessage({ kind: 'replaced' })
}

const tasks: Record<string, (arg: any) => unknown> = {
  status: async () => ({ sample: isSample(), folder: await folderState(), records: db.prepare('SELECT count(*) FROM transactions').pluck().get() }),
  save: async () => { await save(); return folderState() },
  copies: listCopies,
  file: () => ({ name: `Spensy ${localDate()}.db`, bytes: db.bytes() }),
  restore: async ({ bytes, copy }: { bytes?: Uint8Array; copy?: string }) => {
    const good = check(bytes ?? await readCopy(copy!))
    if (hasPeople() && !isSample()) await keepCopy(db.bytes(), 'before-restore')
    await replace(good)
    await saveSoon()
  },
  sample: async () => {
    if (hasPeople()) throw new UserError('Spensy already has records, so the sample was not added.')
    try { await addSample(db as never, app) } catch (e) { await replace(null); throw e }
    channel.postMessage({ kind: 'replaced' })
  },
  clearSample: async () => {
    if (!isSample()) throw new UserError('These are your own records, so nothing was removed.')
    await replace(null)
  }
}

/** Replacing the records waits for what runs, and what comes meanwhile waits for it. */
let queue: Promise<unknown> = Promise.resolve()
const inTurn = (work: () => Promise<void>) => { queue = queue.then(work, work) }

channel.onmessage = ({ data: m }) => {
  if (m.kind === 'hello') return void inTurn(async () => channel.postMessage({ kind: 'ready', engine: me }))
  if (m.kind === 'ask') inTurn(async () => {
    const r = await app.fetch(new Request(`http://spensy${m.path}`, { method: m.method, headers: m.headers, body: m.body }))
    channel.postMessage({ kind: 'answer', id: m.id, status: r.status, type: r.headers.get('content-type'), body: await r.arrayBuffer() })
    if (m.method !== 'GET' && r.ok) { channel.postMessage({ kind: 'changed', by: m.page }); await saveSoon() }
  })
  if (m.kind === 'do') inTurn(async () => {
    try { channel.postMessage({ kind: 'done', id: m.id, value: await tasks[m.what](m.arg) }) }
    catch (e) { if (!(e instanceof UserError)) console.error(e); channel.postMessage({ kind: 'done', id: m.id, error: e instanceof UserError ? e.message : `Something went wrong. ${(e as Error).message}` }) }
  })
}
inTurn(async () => {
  try { await start() } catch (e) {
    console.error(e)
    channel.onmessage = ({ data: m }) => { if (m.kind === 'hello') channel.postMessage({ kind: 'broken', message: (e as Error).message }) }
    return channel.postMessage({ kind: 'broken', message: (e as Error).message })
  }
  channel.postMessage({ kind: 'ready', engine: me })
  if (await recall('to-save')) await saveSoon() // The last page closed before the backup was written.
})
