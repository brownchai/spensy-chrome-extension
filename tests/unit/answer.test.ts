import { expect, test } from 'vitest'
import { readAnswer } from '../../shared/answer.ts'
import { review, stage } from '../../server/imports.ts'
import { setup } from './helpers.ts'

const row = (n: number, o = {}) => ({ date: '2026-03-02', amount: n, payee: `Shop {${n}} "quoted"`, kind: 'expense', ...o })
const file = (o = {}) => ({ name: 'March', person: 'Asha', account: 'Axis Bank', transactions: [row(1), row(2)], ...o })
const block = (x: unknown) => '```json\n' + JSON.stringify(x, null, 2) + '\n```'

test('finds the file in an answer, with or without words around it', () => {
  const f = file()
  expect(readAnswer(JSON.stringify(f))).toEqual(f)
  expect(readAnswer(`\uFEFFHere {as asked} is the "file":\n${block(f)}\nI skipped {nothing}.`)).toEqual(f)
  expect(readAnswer(`An open bracket { in the words\n${block(f)}`)).toEqual(f)
  expect(readAnswer(JSON.stringify(f, null, 2).replaceAll('  ', '\u00A0 '))).toEqual(f)
})
test('joins the parts of a long statement, and each row keeps the account of its part', () => {
  const x = readAnswer(`${block(file())}\nPart 2:\n${block(file({ account: 'HDFC Credit Card', check: { rows: 4 }, transactions: [row(3), row(4, { account: 'SBI Bank' })] }))}`) as any
  expect(x.transactions.map((t: any) => [t.amount, t.account])).toEqual([[1, 'Axis Bank'], [2, 'Axis Bank'], [3, 'HDFC Credit Card'], [4, 'SBI Bank']])
  expect(x.check).toEqual({ rows: 4 })
})
test('refuses an answer that is cut off, damaged, empty, or not one at all', () => {
  const whole = block(file())
  for (const cut of [whole.slice(0, -20), whole.slice(0, 60), `${whole}\n${whole.slice(0, -30)}`, whole.replace('"amount": 1,', '"amount": 1,,')]) expect(() => readAnswer(cut)).toThrow('cut off or damaged')
  expect(() => readAnswer('  \n')).toThrow('nothing here yet')
  for (const other of ['I cannot read this PDF.', '{"a": 1}', '[1, 2]', '{{{{']) expect(() => readAnswer(other)).toThrow('No transactions were found')
})
test('holds the rows against the totals that the statement prints', () => {
  const db = setup(), fit = (check?: object | null) => review(db, stage(db, file({ check }), 'x')).fit
  expect(fit()).toBeNull()
  expect(fit(null)).toBeNull()
  expect(fit({ rows: 2, debits: 3, credits: 0 })).toEqual({ checked: true, rows: null, total: null })
  expect(fit({ rows: 3, debits: null })).toEqual({ checked: false, rows: { expected: 3, found: 2 }, total: null })
  expect(fit({ debits: 2.1, credits: 1.2 })).toEqual({ checked: true, rows: null, total: { expected: 330, found: 300 } })
  expect(() => fit({ rows: 'two' })).toThrow('could not be opened')
})
