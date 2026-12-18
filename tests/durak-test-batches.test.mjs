import test from 'node:test'
import assert from 'node:assert/strict'
import { legal, step, key, clone } from '../games/durak/engine.mjs'
test('Durak v0.2.8 · test-batches', () => {
  function state(
    hands,
    table = [],
    phase = 'lead',
    turn = 0,
    a = 0,
    d = 1,
    limit = 6,
    rules = 'transfer',
    taking = false,
  ) {
    return {
      cfg: { deck: 36, players: hands.length, rules, finish: 'draw' },
      hands,
      table: table.map((c) => (typeof c === 'string' ? { a: c, b: null } : c)),
      phase,
      turn,
      a,
      d,
      limit,
      trump: '♥',
      deck: [],
      discard: [],
      known: hands.map(() => []),
      out: [],
      passed: [],
      taking,
      done: false,
      round: 1,
      log: [],
    }
  }
  const find = (g, type, cs) => legal(g).find((m) => key(m) === key({ type, cs }))
  function reject(g, m) {
    const before = clone(g)
    assert.throws(() => step(g, m))
    assert.deepEqual(g, before)
  }
  let g = state([
    ['6♣', '6♦', '6♥', '7♣'],
    ['8♣', '8♦', '8♥', '9♣'],
  ])
  assert(find(g, 'attack', ['6♦', '6♣']))
  assert(find(g, 'attack', ['6♦', '6♣', '6♥']))
  reject(g, { type: 'attack', cs: ['6♣', '7♣'] })
  reject(g, { type: 'attack', cs: ['6♣', '6♣'] })
  step(g, { type: 'attack', cs: ['6♦', '6♣'] })
  assert.equal(g.table.length, 2)
  assert.deepEqual(g.hands[0], ['6♥', '7♣'])
  assert.equal(g.turn, 1)
  assert.equal(g.log.length, 1)
  g = state([['6♣', '6♦', '6♥'], ['8♣']])
  assert(!find(g, 'attack', ['6♣', '6♦']))
  g = state(
    [
      ['8♦', '8♣', '7♣', '9♣'],
      ['10♣', '11♣', '12♣'],
    ],
    [{ a: '7♦', b: '8♥' }],
    'throw',
    0,
    0,
    1,
    3,
  )
  assert(find(g, 'throw', ['8♦', '8♣']))
  reject(g, { type: 'throw', cs: ['8♦', '7♣'] })
  step(g, { type: 'throw', cs: ['8♦', '8♣'] })
  assert.equal(g.table.length, 3)
  assert.equal(g.turn, 1)
  g = state(
    [
      ['8♦', '8♣', '7♣'],
      ['10♣', '11♣'],
    ],
    [{ a: '7♦', b: '8♥' }],
    'throw',
    0,
    0,
    1,
    2,
  )
  assert(!find(g, 'throw', ['8♦', '8♣']))
  g = state(
    [
      ['6♦', '6♣', '9♥'],
      ['7♣', '8♣', '9♣'],
    ],
    ['6♠'],
    'defend',
    0,
    1,
    0,
    3,
  )
  assert(find(g, 'transfer', ['6♦', '6♣']))
  step(g, { type: 'transfer', cs: ['6♣', '6♦'] })
  assert.equal(g.d, 1)
  assert.equal(g.turn, 1)
  assert.equal(g.a, 0)
  assert.equal(g.table.length, 3)
  assert.equal(g.limit, 3)
  g = state(
    [
      ['6♦', '6♣', '9♥'],
      ['7♣', '8♣'],
    ],
    ['6♠'],
    'defend',
    0,
    1,
    0,
    3,
  )
  assert(!find(g, 'transfer', ['6♦', '6♣']))
  assert(find(g, 'transfer', ['6♦']))
  g = state(
    [
      ['6♦', '6♣', '9♥'],
      ['7♣', '8♣', '9♣'],
    ],
    ['6♠'],
    'defend',
    0,
    1,
    0,
    3,
    'throw',
  )
  assert(!find(g, 'transfer', ['6♦']))
  g = state(
    [
      ['6♦', '6♣', '9♥'],
      ['7♣', '8♣', '9♣'],
      ['10♣', '11♣', '12♣', '13♣'],
    ],
    ['6♠'],
    'defend',
    0,
    2,
    0,
    3,
  )
  step(g, { type: 'transfer', cs: ['6♦', '6♣'] })
  assert.equal(g.d, 1)
  assert.equal(g.turn, 1)
  g = state(
    [
      ['8♦', '8♣', '9♣'],
      ['10♣', '11♣', '12♣'],
    ],
    [{ a: '7♦', b: '8♥' }],
    'throw',
    0,
    0,
    1,
    3,
    'transfer',
    true,
  )
  step(g, { type: 'throw', cs: ['8♦', '8♣'] })
  assert(g.hands[1].includes('8♦') && g.hands[1].includes('8♣'))
  assert.equal(g.table.length, 0)
  console.log('OK: batch attack, throw, transfer, rank, duplicate, caps, 3-player transfer, taking.')
  // A full defense must reserve the only possible trump cover for the off-suit attack.
  g = state(
    [
      ['12♥', '13♠', '10♣'],
      ['7♣', '8♣'],
    ],
    ['9♥', '9♠'],
    'defend',
    0,
    1,
    0,
    3,
  )
  g.trump = '♦'
  let grouped = legal(g).find((m) => m.pairs?.length === 2)
  assert(grouped)
  assert.deepEqual(grouped.pairs, [
    { j: 0, c: '12♥' },
    { j: 1, c: '13♠' },
  ])
  reject(g, {
    type: 'cover',
    pairs: [
      { j: 0, c: '12♥' },
      { j: 1, c: '12♥' },
    ],
  })
  reject(g, {
    type: 'cover',
    pairs: [
      { j: 0, c: '12♥' },
      { j: 0, c: '13♠' },
    ],
  })
  reject(g, {
    type: 'cover',
    pairs: [
      { j: 0, c: '13♠' },
      { j: 1, c: '12♥' },
    ],
  })
  step(g, grouped)
  assert.deepEqual(g.hands[0], ['10♣'])
  assert(g.discard.includes('12♥') && g.discard.includes('13♠'))
  g = state(
    [
      ['10♥', '10♣', '7♦'],
      ['7♣', '8♣'],
    ],
    ['9♠', '9♥', '9♣'],
    'defend',
    0,
    1,
    0,
    4,
  )
  g.trump = '♥'
  grouped = legal(g).find((m) => m.pairs?.length === 2)
  assert(grouped)
  step(g, grouped)
  assert.equal(g.table.filter((p) => p.b).length, 2)
  assert.equal(g.turn, 0)
  assert.equal(g.phase, 'defend')
  g = state(
    [
      ['10♥', '11♠', '12♣'],
      ['7♣', '8♣'],
    ],
    ['9♠', '9♥'],
    'defend',
    0,
    1,
    0,
    3,
  )
  grouped = legal(g).find((m) => m.pairs?.length === 2)
  assert(grouped)
  assert(grouped.pairs.some((p) => p.c === '11♠') && grouped.pairs.some((p) => p.c === '10♥'))
  console.log('OK: grouped cover, exact matching, invalid duplicates and targets, partial defense.')
})
