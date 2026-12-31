import type { Hono } from 'hono'
import { setSetting, type DB } from '../server/db.ts'
import { addMonths, lastDay } from '../shared/report.ts'
import { localDate } from './backup.ts'

/** An invented household: this month so far and the four before it. It goes in the way real records do, through the app's own requests. */
export async function addSample(db: DB, app: Hono) {
  const ask = async (method: string, path: string, body: object) => {
    const r = await app.fetch(new Request(`http://spensy/api${path}`, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }))
    if (!r.ok) throw new Error((await r.json()).error)
    return r.json()
  }
  const today = localDate(), month = today.slice(0, 7), months = [-4, -3, -2, -1, 0].map(n => addMonths(month, n))
  setSetting(db, 'sample', '1')
  await ask('POST', '/setup', { people: [{ name: 'Asha', account: 'HDFC Bank' }, { name: 'Ravi', account: 'SBI' }] })
  type R = [day: number, amount: number, payee: string, description: string, kind: string, extra?: string, who?: string, account?: string]
  const card = 'HDFC Credit Card'
  const monthly = (i: number): R[] => [
    [1, 95000, 'Salary', 'Monthly pay', 'income', 'salary'], [1, 88000, 'Salary', 'Monthly pay', 'income', 'salary', 'Ravi', 'SBI'],
    [3, 32000, 'Rent', 'Flat rent', 'expense', 'house'], [5, 15000, 'Zerodha', 'Monthly investment', 'investment'], [6, 1180 + i * 145, 'BESCOM', 'Electricity', 'expense', 'house'],
    [2, 649, 'Netflix', 'Subscription', 'expense', 'dining_and_entertainment', 'Asha', card], [9, 999, 'Airtel', 'Internet', 'expense', 'house', 'Ravi', 'SBI'],
    [4, 2340 + i * 210, 'BigBasket', 'Groceries', 'expense', 'house', 'Asha', card], [13, 1890 - i * 95, 'BigBasket', 'Groceries', 'expense', 'house', 'Asha', card], [22, 2115, 'Zepto', 'Groceries', 'expense', 'house', 'Ravi', 'SBI'],
    [7, 640 + i * 60, 'Zomato', 'Dinner', 'expense', 'dining_and_entertainment', 'Asha', card], [12, 1450, 'Toit', 'Friday out', 'expense', 'dining_and_entertainment', 'Ravi', 'SBI'], [19, 520 + i * 85, 'Swiggy', 'Lunch', 'expense', 'dining_and_entertainment', 'Asha', card],
    [8, 380, 'Uber', 'Cab', 'expense', 'travel', 'Asha', card], [16, 415 + i * 20, 'Uber', 'Cab', 'expense', 'travel', 'Ravi', 'SBI'], [11, 1500, 'Cult', 'Badminton court', 'expense', 'hobbies', 'Ravi', 'SBI'],
    [18, 2499 - i * 230, 'Myntra', 'Clothes', 'expense', 'shopping', 'Asha', card], [10, 20000, 'Ravi', 'Share of the rent', 'transfer', 'between_us']
  ]
  const goa: R[] = [[14, 11840, 'IndiGo', 'Flights to Goa', 'expense', 'travel', 'Asha', card], [20, 14200, 'Casa Vagator', 'Hotel in Goa', 'expense', 'travel', 'Asha', card], [21, 3260, 'Gunpowder', 'Dinner in Goa', 'expense', 'dining_and_entertainment', 'Ravi', 'SBI'], [22, 1800, 'Scooter hire', 'Two days in Goa', 'expense', 'travel', 'Ravi', 'SBI']]
  const other: R[] = [[15, 5499, 'Croma', 'Headphones', 'expense', 'shopping', 'Asha', card], [24, 5499, 'Croma', 'Headphones returned', 'refund', 'shopping', 'Asha', card]]
  const transactions = months.flatMap((m, i) => [...monthly(i), ...(i === 2 ? goa : []), ...(i === 1 ? other : [])]
    .map(([day, amount, payee, description, kind, extra, person = 'Asha', account = 'HDFC Bank']) => ({
      date: `${m}-${String(day).padStart(2, '0')}`, amount, payee, description, kind, person, account,
      ...(kind === 'income' || kind === 'transfer' ? { subkind: extra } : extra ? { category: extra } : {})
    }))).filter(t => t.date <= today && t.date <= lastDay(t.date.slice(0, 7)))
  const { id } = await ask('POST', '/imports', { name: 'Sample', data: { transactions } })
  const rows = db.prepare('SELECT id FROM import_rows WHERE batch_id = ?').pluck().all(id) as number[]
  await ask('POST', `/imports/${id}/commit`, { rows })
  const trip = await ask('POST', '/chapters', { name: 'Goa' }) as { id: number }
  const ids = db.prepare("SELECT id FROM transactions WHERE description LIKE '%Goa%'").pluck().all() as string[]
  await ask('PATCH', '/transactions', { ids, patch: { collection_id: trip.id } })
  await ask('PUT', `/goals/${month}`, { goals: [{ type: 'limit', category_id: null, amount: 62000 }, { type: 'limit', category_id: 'dining_and_entertainment', amount: 5000 }, { type: 'invest', category_id: null, amount: 15000 }] })
}
