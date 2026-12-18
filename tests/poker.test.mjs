import test from 'node:test'
import assert from 'node:assert/strict'
import { mode, view } from '../games/poker/engine.mjs'
import { options, wager } from '../games/poker/betting.mjs'
import { decide } from '../games/poker/bots.mjs'
import { Registry } from '../core/registry.mjs'
const m = new Registry().add({ id: 'poker', modes: [mode] }).get('poker.holdem')
test('heads-up, BB option, flop order, rotation, fold and restore', () => {
  let s = m.create({ count: 2 })
  assert.deepEqual([s.button, s.sb, s.bb, s.actor], [0, 0, 1, 0])
  assert.throws(() => m.act(s, { type: 'check' }))
  assert.throws(() => m.act(s, { type: 'raise', amount: 38 }))
  m.act(s, { type: 'call' })
  assert.equal(s.actor, 1)
  m.act(s, { type: 'check' })
  assert.equal(s.actor, 1)
  assert.equal(s.board.length, 3)
  const copy = m.restore(m.serialize(s))
  assert.deepEqual(copy, s)
  m.act(copy, { type: 'bet', amount: 20 })
  m.act(copy, { type: 'fold' })
  assert(!copy.showdown)
  assert.equal(copy.result.net, -20)
  m.act(copy, { type: 'next' })
  assert.equal(copy.button, 1)
  assert.equal(copy.actor, 1)
})
test('short all-ins and cumulative reopening', () => {
  const s = m.create({ count: 4 })
  assert.equal(s.actor, 3)
  wager(s, { type: 'raise', amount: 60 })
  assert.equal(s.increment, 40)
  s.actor = 0
  s.players[0].stack = 78
  wager(s, { type: 'allin' })
  s.actor = 3
  assert.deepEqual(options(s).types, ['fold', 'call'])
  s.actor = 1
  s.players[1].stack = 90
  wager(s, { type: 'allin' })
  s.actor = 3
  assert(options(s).types.includes('raise'))
  assert.equal(options(s).min, 140)
})
test('all-in runout and free refill', () => {
  const s = m.create({ count: 2 })
  m.act(s, { type: 'allin' })
  m.act(s, { type: 'call' })
  assert.equal(s.board.length, 5)
  assert(s.showdown && s.players.every((p) => p.rank))
  assert.equal(s.players[0].stack + s.players[1].stack, 4000)
  if (!s.players[0].stack) m.act(s, { type: 'refill' })
  m.act(s, { type: 'next' })
  assert.equal(s.hand, 2)
})
test('public views only, all difficulties choose legal moves', () => {
  const s = m.create({ count: 2 })
  for (const level of ['Expert', 'Hard', 'Easy', 'Normal']) {
    const v = view(s)
    assert(!('stock' in v) && v.players.every((p) => !('hole' in p)))
    v.level = level
    assert(v.legal.types.includes(decide(v).type))
  }
})
test('random legal hands conserve contributions and stacks', () => {
  let seed = 127
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  for (let count = 2; count <= 6; count++) {
    let s = m.create({ count })
    for (let i = 0; i < 350; i++) {
      const { types, min, max } = m.actions(s)
      const type = types[Math.floor(rng() * types.length)]
      m.act(s, { type, amount: min + 2 * Math.floor(rng() * ((max - min) / 2 + 1)) }, rng)
      m.validate(s)
      if (s.result && type !== 'refill')
        assert.equal(
          s.players.reduce((sum, p) => sum + p.stack - p.start, 0),
          0,
        )
    }
  }
})
test('short big blind cannot force action into a dry pot', () => {
  const s = m.create({ count: 2 })
  m.act(s, { type: 'fold' })
  s.players[0].stack = 6
  m.act(s, { type: 'next' })
  assert.equal(s.bb, 0)
  assert(s.showdown)
  assert.equal(s.pots[0].amount, 12)
  assert.equal(s.pots[1].amount, 4)
  assert(s.pots[1].refund)
})
test('unacted seat can raise following a short all-in', () => {
  const s = m.create({ count: 4 })
  s.players[3].stack = 26
  m.act(s, { type: 'allin' })
  assert.equal(s.actor, 0)
  assert.equal(options(s).min, 46)
  assert.throws(() => m.act(s, { type: 'raise', amount: 44 }))
  m.act(s, { type: 'raise', amount: 46 })
  assert.equal(s.increment, 20)
})
