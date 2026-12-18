import test from 'node:test'
import assert from 'node:assert/strict'
import { deck, shuffle, verifyDeck } from '../core/cards.mjs'
import { chips, units, debit, credit, payout, refill } from '../core/chips.mjs'
import { Scheduler } from '../core/scheduler.mjs'
test('physical cards and shuffle', () => {
  for (const size of [24, 36, 52])
    for (const packs of [1, 2, 8]) {
      const all = deck(size, packs)
      const mixed = shuffle(all, () => 0)
      assert.equal(new Set(mixed).size, size * packs)
      assert.notDeepEqual(mixed, all)
      verifyDeck(mixed, size, packs)
      mixed[0] = mixed[1]
      assert.throws(() => verifyDeck(mixed, size, packs))
    }
})
test('exact payouts, limits and free refill', () => {
  assert.equal(chips(payout(units(3), 3, 2)), 7.5)
  assert.equal(refill(0, 20), 20)
  for (const f of [() => debit(3, 4), () => credit(1, -1), () => payout(3, 3, 2), () => refill(1, 20)])
    assert.throws(f)
})
test('changing tables cancels pending action', async () => {
  const s = new Scheduler()
  let count = 0
  s.defer(1, () => count++)
  s.defer(1, () => count++)
  s.cancel()
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(count, 0)
})
