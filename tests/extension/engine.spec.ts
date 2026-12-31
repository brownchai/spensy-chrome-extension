import { expect, test, type Page } from '@playwright/test'
import { ask, Browser, rows, setUp } from './base.ts'

const b = new Browser()
test.describe.configure({ mode: 'serial' })
test.beforeAll(() => b.start())
test.afterAll(() => b.stop())
const go = (p: Page, path: string) => p.goto(p.url().replace(/#.*/, `#${path}`))
const total = async (p: Page) => (await ask(p, '/transactions')).count
let p: Page

test('5,000 payments go in and every page opens', async () => {
  p = await b.open(); await setUp(p)
  await expect(p.getByText('See where your money goes')).toBeVisible()
  const { id } = await ask(p, '/imports', 'POST', { name: 'Big', data: { person: 'Asha', account: 'HDFC Bank', transactions: rows(5000) } })
  const { rows: held } = await ask(p, `/imports/${id}`)
  const from = Date.now()
  expect(await ask(p, `/imports/${id}/commit`, 'POST', { rows: held.map((r: { id: number }) => r.id) })).toEqual({ added: 5000 })
  expect(Date.now() - from).toBeLessThan(10_000)
  for (const path of ['/', '/transactions', '/matches', '/review', '/import', '/goals', '/recurring', '/reports', '/flow', '/chapters', '/investments', '/settings']) {
    await go(p, path); await p.reload()
    await expect(p.getByRole('heading', { level: 1 })).toBeVisible()
  }
})
test('Back closes a sheet and not the page, and filters stay in the address', async () => {
  await go(p, '/transactions?q=Shop+42'); await p.reload()
  await expect(p.getByText('Shop 42', { exact: true }).first()).toBeVisible()
  await expect(p.getByText('Shop 41', { exact: true })).toHaveCount(0)
  await p.getByRole('button', { name: 'Add transaction' }).click()
  await expect(p.getByRole('dialog')).toBeVisible()
  await p.goBack()
  await expect(p.getByRole('dialog')).toHaveCount(0)
  expect(p.url()).toContain('#/transactions?q=Shop+42')
  await p.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Chapters' }).click()
  await expect(p.getByRole('heading', { name: 'Chapters', level: 1 })).toBeVisible()
  await p.goBack()
  await expect(p.getByText('Shop 42', { exact: true }).first()).toBeVisible()
})
test('when the page with the engine closes, another carries on', async () => {
  const q = await b.open('/chapters')
  await expect(q.getByRole('heading', { level: 1 })).toBeVisible()
  await p.close()
  expect(await ask(q, '/chapters', 'POST', { name: 'Goa' })).toMatchObject({ id: 1 })
  await expect(q.getByText('Goa')).toBeVisible()
  p = q
})
test('a change without an answer is never sent twice, and says so', async () => {
  const other = await b.open()
  await expect(other.getByRole('heading', { level: 1 })).toBeVisible()
  // Another engine reports for duty while the change is on its way: the first one may or may not have saved it.
  const said = await other.evaluate(async () => {
    const local = (globalThis as any).spensyLocal
    const sent = local.ask('/api/chapters', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"name":"Once"}' })
    new BroadcastChannel('spensy').postMessage({ kind: 'ready', engine: 'another' })
    return sent.then(() => 'answered', (e: any) => `${e.message} final:${e.final}`)
  })
  expect(['answered', 'No answer came. final:true']).toContain(said)
  await expect.poll(async () => (await ask(p, '/chapters')).filter((c: { name: string }) => c.name === 'Once').length).toBe(1)
  await other.close()
})
test('everything is still there after Chrome was closed', async () => {
  const before = await total(p)
  expect(before).toBe(5000)
  await b.restart()
  p = await b.open('/chapters')
  await expect(p.getByText('Goa')).toBeVisible()
  expect(await total(p)).toBe(before)
})
