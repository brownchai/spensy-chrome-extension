import { expect, test } from '@playwright/test'
import { Browser } from './base.ts'

test('Ask AI copies the question with the records, opens the chat, and the panel says what is left', async () => {
  const b = new Browser(); await b.start()
  const p = await b.open()
  await p.getByRole('button', { name: 'Try with sample data' }).click()
  // Adding the sample loads the page again, so wait for that before standing in for the real site.
  await expect(p.getByText('These are sample records')).toBeVisible()
  await p.waitForTimeout(500)
  await p.evaluate(() => { const g = globalThis as any; g.chrome.tabs.create = (x: { url: string }) => { g.chat = x.url } })
  await p.getByRole('button', { name: 'Ask AI' }).click()
  const dialog = p.getByRole('dialog', { name: 'Ask about your money' })
  await dialog.getByRole('button', { name: /^What did .* cost in all\?$/ }).click()
  await dialog.getByRole('button', { name: 'Open Claude' }).click()
  await expect(dialog.getByRole('status')).toContainText('In Claude')
  expect(await p.evaluate(() => (globalThis as any).chat)).toBe('https://claude.ai/new')
  const text = await p.evaluate(() => navigator.clipboard.readText())
  expect(text).toMatch(/^What did .* cost in all\?\n/)
  expect(text).toContain('Asha and Ravi: household records from Spensy')
  // The panel goes on where the full page stopped, and can copy the same question again.
  const panel = await b.open('/', true)
  await expect(panel.getByRole('status').filter({ hasText: 'In Claude' })).toBeVisible()
  await panel.evaluate(() => navigator.clipboard.writeText('something else'))
  await panel.getByRole('button', { name: 'More' }).click()
  await panel.getByRole('menuitem', { name: 'Copy again' }).click()
  await expect.poll(() => panel.evaluate(() => navigator.clipboard.readText())).toBe(text)
  await panel.getByRole('button', { name: 'Ask something else' }).click()
  await expect(panel.getByLabel('Your question')).toHaveValue('')
  // Starting a statement in the full page takes the panel to that.
  await p.bringToFront()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await p.getByRole('button', { name: 'Add statement' }).click()
  await p.getByRole('button', { name: 'Open Claude' }).click()
  await expect(panel.getByRole('status').filter({ hasText: 'attach your statement' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Add statement' })).toHaveAttribute('aria-pressed', 'true')
  await b.stop()
})
