import { expect, startApp, test } from './base.ts'

startApp('welcome')

test('a new person sets up Spensy, adds a payment and imports a file', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Welcome to Spensy' })).toBeVisible()
  await page.getByLabel('Your name').fill('Asha')
  await page.getByLabel('Your main bank account').fill('HDFC Bank')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByText('See where your money goes')).toBeVisible()

  for (const path of ['/transactions', '/matches', '/review', '/goals', '/recurring', '/reports', '/flow', '/chapters', '/investments']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
  await page.goto('/import')
  await page.getByRole('button', { name: 'Add statement' }).click()
  await page.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Copy for another chat' }).click()
  await expect(page.getByText('In your chat')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('- Asha: HDFC Bank')
  await page.getByRole('button', { name: 'Close' }).click()
  const file = { person: 'Asha', account: 'HDFC Credit Card', transactions: [{ date: '2026-03-02', amount: 640.5, payee: 'Zomato', kind: 'expense', category: 'dining_and_entertainment' }] }
  await page.getByLabel('Import file').setInputFiles({ name: 'march.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })
  await page.getByRole('button', { name: /^Add 1/ }).click()
  await page.goto('/')
  await expect(page.getByRole('main').getByText('Zomato').first()).toBeVisible()

  await page.goto('/settings')
  await page.getByRole('button', { name: 'Add a second person' }).click()
  await page.getByLabel('Name').fill('Ravi')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Accounts of Ravi' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add a second person' })).toHaveCount(0)
})
