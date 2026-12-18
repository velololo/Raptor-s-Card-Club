import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step, legal, view, choose, heuristic, cards, rank, suit } from '../games/durak/engine.mjs'
test('Durak v0.2.8 · test', () => {
  function invariant(g) {
    let all = [
      ...g.hands.flat(),
      ...g.deck,
      ...g.discard,
      ...g.table.flatMap((p) => (p.b ? [p.a, p.b] : [p.a])),
    ]
    assert.equal(all.length, Number(g.cfg.deck))
    assert.equal(new Set(all).size, all.length)
    assert.deepEqual([...all].sort(), cards(g.cfg.deck).sort())
    for (let i = 0; i < g.hands.length; i++) for (let c of g.known[i]) assert(g.hands[i].includes(c))
    if (!g.done) {
      assert(g.table.length <= g.limit)
      assert(legal(g).length)
      assert(!g.out.includes(g.turn))
    }
  }
  let seed = 0xd00a
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  let games = 0,
    complete = 0,
    actions = 0,
    max = 0
  for (let deck of [24, 36, 52])
    for (let players of [2, 3, 4])
      for (let rules of ['transfer', 'throw'])
        for (let finish of ['draw', 'first'])
          for (let k = 0; k < 20; k++) {
            let g = start({ deck, players, rules, finish }, rng)
            invariant(g)
            let j = 0
            for (; j < 2500 && !g.done; j++) {
              let v = view(g)
              assert(!('hands' in v))
              assert(!('deck' in v))
              step(g, heuristic(v, k % 2 ? 'normal' : 'easy', rng))
              invariant(g)
            }
            games++
            actions += j
            max = Math.max(max, j)
            if (g.done) complete++
          }
  for (let i = 0; i < 9; i++) {
    let g = start({ deck: [24, 36, 52][i % 3], players: 2 + (i % 3), rules: 'transfer', finish: 'draw' }, rng)
    for (let j = 0; j < 12 && !g.done; j++) {
      step(g, choose(view(g), j % 2 ? 'expert' : 'hard', rng))
      invariant(g)
    }
  }
  console.log({ games, complete, actions, max, rolloutSmoke: 9 })
  assert.equal(games, complete)
})
