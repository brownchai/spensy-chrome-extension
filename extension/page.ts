// Runs first in every page of the extension. One open page carries the engine; the others ask it. When that page closes, another takes over.
import type { Local } from '../web/src/local.ts'
import { recall, remember } from './store.ts'

declare const chrome: any
/** The change may have been saved, or not: the engine went away before it answered. Never send it again. */
class Lost extends Error { final = true }

interface Waiting { message: any; done: (m: any) => void; fail: (e: Error) => void; /** Sent to this engine. */ to?: string }
const page = crypto.randomUUID(), channel = new BroadcastChannel('spensy'), waiting = new Map<string, Waiting>(), listeners = new Set<() => void>()
let engine: string | undefined, broken: string | undefined

const send = (w: Waiting) => { w.to = engine; channel.postMessage(w.message) }
const request = (message: any) => new Promise<any>((done, fail) => {
  if (broken) return fail(new Error(broken))
  const id = crypto.randomUUID(), w: Waiting = { message: { ...message, id, page }, done, fail }
  waiting.set(id, w)
  if (engine) send(w)
})
channel.onmessage = ({ data: m }) => {
  if (m.kind === 'ready') {
    if (m.engine === engine) return
    engine = m.engine; broken = undefined
    for (const [id, w] of waiting) {
      const safe = w.message.method === 'GET' || ['status', 'copies', 'file'].includes(w.message.what)
      if (!w.to || safe) send(w); else { waiting.delete(id); w.fail(new Lost('No answer came.')) }
    }
  }
  if (m.kind === 'broken') { broken = m.message; for (const [id, w] of waiting) { waiting.delete(id); w.fail(new Error(m.message)) } }
  if (m.kind === 'answer' || m.kind === 'done') { const w = waiting.get(m.id); if (w) { waiting.delete(m.id); w.done(m) } }
  if ((m.kind === 'changed' && m.by !== page) || m.kind === 'saved') listeners.forEach(f => f())
  if (m.kind === 'replaced') { location.hash = '#/'; location.reload() }
}
channel.postMessage({ kind: 'hello' })
navigator.locks.request('spensy-engine', () => new Promise(() => {
  const w = new Worker(new URL('./engine.ts', import.meta.url), { type: 'module' })
  w.onerror = e => channel.onmessage!({ data: { kind: 'broken', message: e.message || 'Spensy could not start.' } } as MessageEvent)
}))
let win: number | undefined
if (typeof chrome !== 'undefined') chrome.windows?.getCurrent().then((w: { id: number }) => { win = w.id })
navigator.storage.persist().catch(() => {})

const allowed = async (folder: any) => await folder.requestPermission({ mode: 'readwrite' }) === 'granted'
const local: Local = {
  panel: document.documentElement.hasAttribute('data-panel'),
  ask: async (path, { method = 'GET', headers = {}, body }) => {
    const m = await request({ kind: 'ask', path, method, headers, body })
    return new Response(m.body, { status: m.status, headers: { 'content-type': m.type ?? 'text/plain' } })
  },
  run: async (what, arg) => { const m = await request({ kind: 'do', what, arg }); if (m.error) throw new Error(m.error); return m.value },
  chooseFolder: async () => {
    let folder
    try { folder = await (window as any).showDirectoryPicker({ id: 'spensy-backups', mode: 'readwrite', startIn: 'documents' }) }
    catch (e) { if ((e as Error).name === 'AbortError') return false; throw e }
    if (!await allowed(folder)) return false
    await remember('folder', folder); await remember('folder-at', undefined); await remember('folder-error', undefined)
    await local.run('save')
    return true
  },
  resumeFolder: async () => { const f = await recall<any>('folder'); if (!f || !await allowed(f)) return false; await local.run('save'); return true },
  openTab: path => { const url = new URL(`/index.html#${path}`, location.href).href; if (typeof chrome !== 'undefined' && chrome.tabs) chrome.tabs.create({ url }); else window.open(url) },
  openChat: url => {
    // The panel first: it may only open right after a click. Where it cannot, the answer can be pasted in Spensy's own page.
    if (win !== undefined) chrome.sidePanel?.open?.({ windowId: win })?.catch(() => {})
    chrome.tabs.create({ url })
  },
  onChange: f => { listeners.add(f); return () => { listeners.delete(f) } }
}
;(globalThis as any).spensyLocal = local
