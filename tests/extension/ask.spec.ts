import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { Browser } from './base.ts'

test('Ask AI saves the records, copies the prompt, opens the chat, and the panel says what is left', async () => {
  const b = new Browser(); await b.start()
  const p = await b.open()
  await p.getByRole('button', { name: 'Try with sample data' }).click()
  // Adding the sample loads the page again, so wait for that before standing in for the real site.
  await expect(p.getByText('These are sample records')).toBeVisible()
  await p.waitForTimeout(500)
  await p.evaluate(() => { const g = globalThis as any; g.chrome.tabs.create = (x: { url: string }) => { g.chat = x.url } })
  await p.getByRole('button', { name: 'Ask AI' }).click()
  const dialog = p.getByRole('dialog', { name: 'Ask AI about your spending' })
  // Who will see it is said before anything leaves Spensy.
  await expect(dialog.getByText('The company behind the chat will see everything in the file.')).toBeVisible()
  const [file] = await Promise.all([p.waitForEvent('download'), dialog.getByRole('button', { name: 'Open Claude' }).click()])
  expect(file.suggestedFilename()).toMatch(/^Spensy records \d{4}-\d\d-\d\d\.txt$/)
  const text = readFileSync(await file.path(), 'utf8')
  expect(text).toContain('Asha and Ravi: household records from Spensy')
  const prompt = await p.evaluate(() => navigator.clipboard.readText())
  expect(text.split('\n')[Number(/skiprows=(\d+)/.exec(prompt)![1])]).toMatch(/^date,spending,amount,/)
  expect(await p.evaluate(() => (globalThis as any).chat)).toBe('https://claude.ai/new')
  await expect(dialog.getByText('The file is saved and the prompt is copied.')).toBeVisible()
  const panel = await b.open('/', true)
  await expect(panel.getByRole('heading', { name: 'Ask AI about your spending' })).toBeVisible()
  // Starting a statement in the full page takes the panel to those steps.
  await dialog.getByRole('button', { name: 'Done' }).click()
  await p.bringToFront()
  await p.getByRole('button', { name: 'Copy the prompt and open Claude' }).click()
  await expect(panel.getByRole('button', { name: 'Copied' })).toBeVisible()
  await expect(panel.getByRole('heading', { name: 'Add a statement' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Ask AI' })).toBeVisible()
  await b.stop()
})
