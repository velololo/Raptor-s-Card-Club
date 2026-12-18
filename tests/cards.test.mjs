import test from 'node:test'
import assert from 'node:assert/strict'
import { five, holdem } from '../games/poker/evaluator.mjs'
import { settle } from '../games/poker/pots.mjs'
test('nine categories in order, wheel and royal', () => {
  let last = 0
  ;[
    [0, 14, 4, 7, 9],
    [0, 13, 4, 7, 9],
    [0, 13, 4, 17, 9],
    [0, 13, 26, 7, 9],
    [12, 0, 1, 2, 16],
    [0, 1, 3, 4, 7],
    [0, 13, 26, 7, 20],
    [0, 13, 26, 39, 9],
    [8, 9, 10, 11, 12],
  ].forEach((cards, i) => {
    const r = five(cards)
    assert.equal(r.category, i)
    assert(r.score > last)
    last = r.score
  })
  assert(five([0, 1, 2, 3, 17]).score > five([12, 0, 1, 2, 16]).score)
})
test('board plays and kicker breaks tie', () => {
  const board = [8, 9, 10, 11, 12]
  assert.equal(holdem([0, 1], board).score, holdem([17, 18], board).score)
  assert(holdem([12, 25], [0, 15, 20, 7, 4]).score > holdem([11, 24], [0, 15, 20, 7, 4]).score)
  assert(five([0, 13, 12, 7, 6]).score > five([0, 13, 11, 7, 6]).score)
})
test('main, side pots, folded chips, odd chip left of dealer and refund', () => {
  const p = (total, score, folded = false) => ({ total, rank: { score }, folded })
  assert.deepEqual(settle([p(20, 3), p(40, 2), p(60, 1), p(40, 4, true)], 0).awards, [80, 60, 20, 0])
  assert.deepEqual(settle([p(10, 3), p(10, 3), p(10, 1)], 0).awards, [14, 16, 0])
})
