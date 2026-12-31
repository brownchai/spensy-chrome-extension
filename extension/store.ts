// Copies of the records: some inside the browser, and one a day in a folder the person chose. Runs in the engine.

/* ---------- Small things to remember, outside the records ---------- */
const notes = new Promise<IDBDatabase>((done, fail) => {
  const r = indexedDB.open('spensy-notes', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('notes')
  r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error)
})
export const recall = async <T>(key: string): Promise<T | undefined> => {
  const r = (await notes).transaction('notes').objectStore('notes').get(key)
  return new Promise((done, fail) => { r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error) })
}
export const remember = async (key: string, value: unknown): Promise<void> => {
  const t = (await notes).transaction('notes', 'readwrite')
  if (value === undefined) t.objectStore('notes').delete(key); else t.objectStore('notes').put(value, key)
  return new Promise((done, fail) => { t.oncomplete = () => done(); t.onerror = () => fail(t.error) })
}

/* ---------- Copies inside the browser ---------- */
const KEEP = 15
const copies = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('copies', { create: true })
export interface Copy { name: string; at: string; size: number }

/** `why` is one of before-import, before-import-undo, before-restore, before-update, by-hand. */
export async function keepCopy(bytes: Uint8Array, why: string) {
  const dir = await copies(), name = `${new Date().toISOString().replace(/[:.]/g, '-')} ${why}.db`
  const file = await (await dir.getFileHandle(name, { create: true }) as any).createSyncAccessHandle()
  try { file.write(bytes); file.flush() } finally { file.close() }
  for (const c of (await listCopies()).slice(KEEP)) await dir.removeEntry(c.name)
}
/** The newest first: a name starts with its time. */
export async function listCopies(): Promise<Copy[]> {
  const out: Copy[] = []
  for await (const h of (await copies() as any).values()) {
    const m = /^(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z /.exec(h.name)
    if (m) out.push({ name: h.name, at: `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`, size: (await h.getFile()).size })
  }
  return out.sort((a, b) => b.name.localeCompare(a.name))
}
export const readCopy = async (name: string) => new Uint8Array(await (await (await (await copies()).getFileHandle(name)).getFile()).arrayBuffer())

/* ---------- The folder the person chose ---------- */
export interface FolderState { state: 'none' | 'on' | 'paused' | 'failed'; folder?: string; at?: string; error?: string }
type Folder = FileSystemDirectoryHandle & { queryPermission(o: { mode: 'readwrite' }): Promise<string> }

/** A mark of this copy of Spensy, so two computers that share a folder never write over each other's file. */
async function mark() {
  let id = await recall<string>('mark')
  if (!id) await remember('mark', id = crypto.randomUUID().slice(0, 4))
  return id
}
export async function folderState(): Promise<FolderState> {
  const folder = await recall<Folder>('folder')
  if (!folder) return { state: 'none' }
  const at = await recall<string>('folder-at'), error = await recall<string>('folder-error')
  if (await folder.queryPermission({ mode: 'readwrite' }) !== 'granted') return { state: 'paused', folder: folder.name, at }
  return { state: error ? 'failed' : 'on', folder: folder.name, at, error }
}
/** One file for each day, replaced through the day. The browser swaps the finished file in, so a half-written one never takes its place. */
export async function saveToFolder(bytes: Uint8Array, day: string): Promise<void> {
  const folder = await recall<Folder>('folder')
  if (!folder || await folder.queryPermission({ mode: 'readwrite' }) !== 'granted') return
  try {
    const id = await mark(), file = await folder.getFileHandle(`Spensy ${day} (${id}).db`, { create: true })
    const w = await file.createWritable()
    try { await w.write(bytes as Uint8Array<ArrayBuffer>); await w.close() } catch (e) { await w.abort().catch(() => {}); throw e }
    if ((await file.getFile()).size !== bytes.length) throw new Error('The file is not complete.')
    await remember('folder-at', new Date().toISOString()); await remember('folder-error', undefined); await remember('to-save', undefined)
    // Only files with exactly this name were made here. Keep 30 days, and the first of every month.
    const mine: string[] = []
    for await (const name of (folder as any).keys()) if (new RegExp(`^Spensy \\d{4}-\\d\\d-\\d\\d \\(${id}\\)\\.db$`).test(name)) mine.push(name)
    mine.sort()
    const first = new Set([...mine].reverse().reduce((m, n) => m.set(n.slice(7, 14), n), new Map<string, string>()).values())
    for (const n of mine.slice(0, -30)) if (!first.has(n)) await folder.removeEntry(n)
  } catch (e) { await remember('folder-error', (e as Error).message); throw e }
}
