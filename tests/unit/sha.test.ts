import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { sha256 } from '../../extension/sha.ts'
test('the extension’s SHA-256 is the usual one, at every length around a block', () => {
  for (let n = 0; n < 200; n++) { const s = 'a₹é'.repeat(n).slice(0, n); expect(sha256(s)).toBe(createHash('sha256').update(s).digest('hex')) }
})
