import test from 'node:test'
import assert from 'node:assert/strict'
import { modes } from '../games/twenty-one/engine.mjs'
import { Registry } from '../core/registry.mjs'
import { Storage } from '../core/storage.mjs'
import { deck } from '../core/cards.mjs'
const registry = new Registry().add({ id: 'twenty-one', modes })
const [bj, o] = [...registry.modes.values()]
function fixed(mode, first, bank, next = []) {
  const s = mode.create({})
  const used = [...first, ...bank, ...next]
  Object.assign(s, {
    phase: 'player',
    hand: 1,
    start: 2000,
    balance: 1980,
    hands: [{ cards: first, bet: 20 }],
    dealer: bank,
    stock: deck(mode.size)
      .filter((c) => !used.includes(c))
      .concat(next.reverse()),
  })
  return s
}
test('soft, hard and fixed values', () => {
  assert.deepEqual(bj.score([12, 4]), { total: 17, soft: true })
  assert.deepEqual(bj.score([12, 4, 8]), { total: 17, soft: false })
  assert.equal(bj.score([12, 25, 11]).total, 12)
  assert.equal(o.score([9, 10, 11, 12]).total, 20)
  assert.equal(o.score([12, 25]).total, 22)
  assert.equal(o.settle({ cards: [12, 25], bet: 2 }, [8, 7])[0], 0)
  assert.equal(bj.draw(bj.score([12, 4]), {}), false)
  assert.equal(bj.draw(bj.score([12, 4]), { soft: 'Берёт' }), true)
  assert.equal(o.draw({ total: 16 }), true)
  assert.equal(o.draw({ total: 17 }), false)
})
test('natural, push, regular 21, split 21 and banker ties', () => {
  const pay = (m, cards, dealer, split = false) => m.settle({ cards, bet: 6, split }, dealer)[0]
  assert.equal(pay(bj, [12, 8], [6, 7, 3]), 15)
  assert.equal(pay(bj, [12, 8], [25, 21]), 6)
  assert.equal(pay(bj, [12, 8], [25, 21], true), 0)
  assert.equal(pay(bj, [12, 8], [8, 7], true), 12)
  assert.equal(pay(o, [12, 8], [25, 21]), 0)
})
test('split, double, stand, dealer, no double settlement', () => {
  const s = fixed(bj, [6, 19], [8, 5], [2, 3, 7])
  for (const type of ['split', 'double', 'stand', 'dealer']) bj.act(s, { type })
  assert.equal(s.balance, 2020)
  assert.equal(s.hands[0].bet, 40)
  assert.throws(() => bj.act(s, { type: 'dealer' }))
  bj.serialize(s)
})
test('split aces locked, resplit other pairs, bust', () => {
  const s = fixed(bj, [12, 25], [8, 5], [9, 10])
  bj.act(s, { type: 'split' })
  assert.equal(s.phase, 'dealer')
  bj.act(s, { type: 'dealer' })
  assert.equal(s.balance, 2040)
  const p = fixed(bj, [6, 19], [8, 5], [32, 3, 45, 2, 1, 0])
  for (let i = 0; i < 3; i++) bj.act(p, { type: 'split' })
  assert.equal(p.hands.length, 4)
  assert(!bj.actions(p).includes('split'))
  const t = fixed(o, [8, 7], [6, 5], [4])
  assert.throws(() => o.act(t, { type: 'double' }))
  o.act(t, { type: 'hit' })
  assert.equal(t.result.net, -20)
})
test('separate snapshots, balances, statistics, reset and damaged data', () => {
  const map = new Map()
  const db = new Storage({ getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) })
  const s = fixed(bj, [8, 7], [6, 9])
  const row = db.commit(bj, db.load(bj), s)
  assert.deepEqual(db.load(bj).state, s)
  assert.throws(() => o.restore(bj.serialize(s)))
  bj.act(s, { type: 'stand' })
  bj.act(s, { type: 'dealer' })
  const done = db.commit(bj, row, s)
  assert.throws(() => db.commit(bj, row, s))
  assert.equal(db.commit(bj, done, s).stats.played, 1)
  assert.equal(db.load(o).stats.played, 0)
  assert.equal(db.load(o).balance, null)
  db.commit(bj, db.load(bj), s, true)
  assert.equal(db.commit(bj, db.load(bj), s).stats.played, 0)
  map.set([...map.keys()][0], '{}')
  assert.throws(() => db.load(bj))
  db.db.setItem = () => {
    throw Error()
  }
  assert.throws(() => db.write('test', 1))
})
test('round trip on each decision and dealer step', () => {
  for (const m of [bj, o]) {
    let s = m.create({})
    for (let i = 0; i < 300; i++) {
      const legal = m.actions(s)
      m.act(s, { type: legal[i % legal.length], amount: 1 })
      s = m.restore(m.serialize(s))
    }
  }
})
test('odd stake blackjack, next wager, half chip refill and repeat protection', () => {
  const s = bj.create({ stack: 10 })
  // Pick exactly the four opening cards using Fisher-Yates indices.
  const draws = [12, 7, 8, 6]
  bj.act(s, { type: 'bet', amount: 3 }, () =>
    draws.length ? (draws.shift() + 0.1) / (48 + draws.length + 1) : 0,
  )
  assert.equal(s.result.net, 9)
  assert.equal(s.balance, 29)
  assert.throws(() => bj.act(s, { type: 'bet', amount: 15 }))
  const next = [8, 12, 5, 21]
  bj.act(s, { type: 'bet', amount: 14 }, () =>
    next.length ? (next.shift() + 0.1) / (48 + next.length + 1) : 0,
  )
  assert.equal(s.balance, 1)
  bj.act(s, { type: 'refill' })
  assert.equal(s.balance, 21)
  assert.throws(() => bj.act(s, { type: 'refill' }))
  bj.serialize(s)
})
