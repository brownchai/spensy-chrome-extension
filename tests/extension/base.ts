import { chromium, expect, type BrowserContext, type Page } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

/** A Chrome of its own with the built extension in it, and nothing else: an empty profile in a temporary folder. */
export class Browser {
  dir = mkdtempSync(join(tmpdir(), 'spensy-extension-'))
  context!: BrowserContext
  id = ''
  problems: string[] = []
  async start() {
    this.context = await chromium.launchPersistentContext(this.dir, {
      channel: 'chrome', headless: true, viewport: { width: 1280, height: 900 }, acceptDownloads: true,
      ignoreDefaultArgs: ['--disable-extensions'], args: ['--enable-unsafe-extension-debugging'], permissions: ['clipboard-read', 'clipboard-write']
    })
    const browser = await this.context.browser()!.newBrowserCDPSession()
    this.id = (await browser.send('Extensions.loadUnpacked' as never, { path: resolve('dist/extension') } as never) as { id: string }).id
    this.context.on('page', p => this.watch(p))
  }
  private watch(p: Page) {
    p.on('pageerror', e => this.problems.push(e.message))
    p.on('console', m => { if (m.type() === 'error') this.problems.push(m.text()) })
    p.on('request', r => { if (!/^(chrome-extension|blob|data):/.test(r.url())) this.problems.push(`asked the internet: ${r.url()}`) })
  }
  async open(path = '/', panel = false) {
    const p = await this.context.newPage()
    if (panel) await p.setViewportSize({ width: 380, height: 800 })
    await p.goto(`chrome-extension://${this.id}/${panel ? 'panel' : 'index'}.html#${path}`)
    return p
  }
  async restart() { await this.context.close(); await this.start() }
  async stop() { await this.context.close(); rmSync(this.dir, { recursive: true, force: true }); expect(this.problems).toEqual([]) }
}
/** A request to the engine, without the screen. */
export const ask = <T = any>(p: Page, path: string, method = 'GET', body?: unknown): Promise<T> => p.evaluate(async ([path, method, body]) => {
  const r = await (globalThis as any).spensyLocal.ask(`/api${path}`, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
  return r.json()
}, [path, method, body] as const)
export const run = <T = any>(p: Page, task: string, arg?: unknown): Promise<T> => p.evaluate(([t, a]) => (globalThis as any).spensyLocal.run(t, a), [task, arg] as const)

export async function setUp(p: Page) {
  await p.getByLabel('Your name').fill('Asha')
  await p.getByLabel('Your main bank account').fill('HDFC Bank')
  await p.getByRole('button', { name: 'Start' }).click()
}
export const rows = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ date: `2026-03-${String(1 + (i + from) % 28).padStart(2, '0')}`, amount: 100 + i + from, payee: `Shop ${i + from}`, kind: 'expense', category: 'shopping' }))
export const answer = (transactions: object[], more: object = {}) => `Here is your statement.\n\n\`\`\`json\n${JSON.stringify({ name: 'HDFC, March', person: 'Asha', account: 'HDFC Bank', ...more, transactions }, null, 2)}\n\`\`\`\n\nI was unsure about nothing.`
