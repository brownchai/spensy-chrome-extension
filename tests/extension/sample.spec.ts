import { expect, test } from '@playwright/test'
import { ask, Browser, run } from './base.ts'

const b = new Browser()
test.beforeAll(() => b.start())
test.afterAll(() => b.stop())
test('sample records can be tried, are never backed up, and go away again', async () => {
  const p = await b.open()
  await p.getByRole('button', { name: 'Try with sample data' }).click()
  await expect(p.getByText('These are sample records')).toBeVisible()
  const go = (path: string) => p.goto(p.url().replace(/#.*/, `#${path}`))
  for (const path of ['/transactions', '/matches', '/goals', '/recurring', '/reports', '/flow', '/chapters', '/import']) { await go(path); await expect(p.getByRole('heading', { level: 1 })).toBeVisible() }
  await go('/chapters'); await expect(p.getByText('Goa').first()).toBeVisible()
  await go('/transactions'); await expect(p.getByText('BigBasket').first()).toBeVisible()
  expect((await ask(p, '/transactions')).count).toBeGreaterThan(70)
  expect(await run(p, 'status')).toMatchObject({ sample: true, folder: { state: 'none' } })
  await expect(run(p, 'sample')).rejects.toThrow('already has records')
  await p.getByRole('button', { name: 'Start with my own' }).click()
  await p.getByRole('button', { name: 'Remove the sample' }).click()
  await expect(p.getByRole('heading', { name: 'Welcome to Spensy' })).toBeVisible()
  // Never for real records.
  await ask(p, '/setup', 'POST', { people: [{ name: 'Asha', account: 'HDFC' }] })
  await expect(run(p, 'clearSample')).rejects.toThrow('your own records')
})
