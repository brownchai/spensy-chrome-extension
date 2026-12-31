// The part of better-sqlite3 that Spensy uses, on the official SQLite for browsers. The engine (server/) runs on it unchanged.
// Outside a worker, as in the unit tests, only databases in memory work.
import init from '@sqlite.org/sqlite-wasm'
const sqlite3: any = await (init as any)({ print() {}, printErr: console.error })
const { capi, wasm } = sqlite3
const inWorker = typeof (globalThis as any).WorkerGlobalScope !== 'undefined'
/** The files in the browser's private storage. Only one engine at a time can hold them: a page that just closed may need a moment to let go. */
async function openFiles(tries = 25): Promise<any> {
  try { return await sqlite3.installOpfsSAHPoolVfs({ name: 'spensy', directory: '.spensy', initialCapacity: 8, forceReinitIfPreviouslyFailed: true }) }
  catch (e) { if (tries <= 1) throw e; await new Promise(done => setTimeout(done, 200)); return openFiles(tries - 1) }
}
export const files: any = inWorker ? await openFiles() : null

class Statement {
  #mode: 'row' | 'pluck' | 'raw' = 'row'
  db: Database; sql: string
  constructor(db: Database, sql: string) { this.db = db; this.sql = sql; db.compile(sql) }
  pluck() { this.#mode = 'pluck'; return this }
  raw() { this.#mode = 'raw'; return this }
  #go(args: any[], limit: number) {
    const s = this.db.compile(this.sql), out: any[] = []
    try {
      const flat: any[] = [], named: Record<string, any> = {}
      for (const a of args) if (Array.isArray(a)) flat.push(...a); else if (a && typeof a === 'object' && !(a instanceof Uint8Array)) Object.assign(named, a); else flat.push(a)
      const n = capi.sqlite3_bind_parameter_count(s.pointer); let next = 0
      for (let i = 1; i <= n; i++) {
        const name = capi.sqlite3_bind_parameter_name(s.pointer, i)
        const anon = !name || name[0] === '?'
        if (!anon && !(name.slice(1) in named)) throw new RangeError(`Missing named parameter "${name.slice(1)}"`)
        if (anon && next >= flat.length) throw new RangeError('Too few parameter values were provided')
        const v = anon ? flat[next++] : named[name.slice(1)]
        if (typeof v === 'boolean' || (v && typeof v === 'object' && !(v instanceof Uint8Array))) throw new TypeError('SQLite3 can only bind numbers, strings, bigints, buffers, and null')
        s.bind(i, v ?? null)
      }
      if (next < flat.length) throw new RangeError('Too many parameter values were provided')
      const cols = s.columnCount ? s.getColumnNames([]) : []
      while (s.step()) { if (out.length < limit) { const r = s.get([]); out.push(this.#mode === 'raw' ? r : this.#mode === 'pluck' ? r[0] : Object.fromEntries(cols.map((c: string, i: number) => [c, r[i]]))) } if (out.length >= limit) break }
    } finally { s.reset(true) }
    return out
  }
  all(...a: any[]) { return this.#go(a, Infinity) }
  get(...a: any[]) { return this.#go(a, 1)[0] }
  iterate(...a: any[]) { return this.all(...a)[Symbol.iterator]() }
  run(...a: any[]) {
    const p = this.db.raw.pointer, before = capi.sqlite3_total_changes(p)
    this.#go(a, Infinity)
    return { changes: capi.sqlite3_total_changes(p) === before ? 0 : capi.sqlite3_changes(p), lastInsertRowid: Number(capi.sqlite3_last_insert_rowid(p)) }
  }
}
export default class Database {
  raw: any; #cache = new Map<string, any>(); #depth = 0
  constructor(path: string, _o?: unknown) { this.raw = path === ':memory:' ? new sqlite3.oo1.DB(':memory:', 'c') : new files.OpfsSAHPoolDb('/' + path.replace(/^\/+/, '')) }
  compile(sql: string) {
    let s = this.#cache.get(sql)
    if (s) return s
    if (this.#cache.size > 400) { const [k, o] = this.#cache.entries().next().value!; o.finalize(); this.#cache.delete(k) }
    s = this.raw.prepare(sql); this.#cache.set(sql, s); return s
  }
  prepare(sql: string) { return new Statement(this, sql) }
  exec(sql: string) { this.raw.exec(sql); return this }
  pragma(p: string, o?: { simple?: boolean }) {
    if (/journal_mode/.test(p)) p = 'journal_mode = TRUNCATE' // one connection only: no shared memory in a browser
    const r = this.raw.exec({ sql: `PRAGMA ${p}`, returnValue: 'resultRows', rowMode: 'object' })
    return o?.simple ? r[0] && Object.values(r[0])[0] : r
  }
  get inTransaction() { return this.#depth > 0 }
  transaction(fn: any) {
    const make = (how: string) => (...a: any[]) => {
      const d = this.#depth++, sp = `s${d}`
      this.raw.exec(d ? `SAVEPOINT ${sp}` : `BEGIN ${how}`)
      try { const r = fn(...a); this.raw.exec(d ? `RELEASE ${sp}` : 'COMMIT'); return r }
      catch (e) { try { this.raw.exec(d ? `ROLLBACK TO ${sp}; RELEASE ${sp}` : 'ROLLBACK') } catch {} throw e }
      finally { this.#depth-- }
    }
    return Object.assign(make('DEFERRED'), { immediate: make('IMMEDIATE'), exclusive: make('EXCLUSIVE'), deferred: make('DEFERRED') })
  }
  /** The whole database as a file. */
  bytes(): Uint8Array { return capi.sqlite3_js_db_export(this.raw) }
  /** Opens a file's contents in memory, to look at it before trusting it. */
  static from(bytes: Uint8Array): Database {
    const db = new Database(':memory:'), p = wasm.allocFromTypedArray(bytes)
    db.raw.checkRc(capi.sqlite3_deserialize(db.raw.pointer, 'main', p, bytes.byteLength, bytes.byteLength, capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_RESIZEABLE))
    return db
  }
  close() { for (const s of this.#cache.values()) s.finalize(); this.#cache.clear(); this.raw.close() }
}
