import { deck, shuffle, value, suit } from '../../core/cards.mjs'
import { holdem } from './evaluator.mjs'

function strength([a, b]) {
  const x = value(a),
    y = value(b)
  if (x === y) return 0.54 + x * 0.032
  return (x + y) / 34 + (suit(a) === suit(b) ? 0.09 : 0) + (Math.abs(x - y) <= 2 ? 0.05 : 0)
}
// Rejection sample stronger starting ranges for players who raised or called.
function equity(v, others, count, rng) {
  const unseen = deck().filter((c) => !v.hole.includes(c) && !v.board.includes(c))
  let wins = 0
  for (let i = 0; i < count; i++) {
    const pool = shuffle(unseen, rng)
    const holes = others.map((p) => {
      for (let j = 0; j < 4; j++) {
        const pair = pool.slice(-2)
        if (strength(pair) > Math.min(0.72, 0.26 + 0.16 * p.aggression + 0.045 * p.calls) || rng() < 0.22)
          break
        pool.unshift(...pool.splice(-2))
      }
      return pool.splice(-2)
    })
    const board = v.board.concat(pool.slice(0, 5 - v.board.length))
    const hero = holdem(v.hole, board).score
    const ranks = holes.map((h) => holdem(h, board).score)
    if (hero >= Math.max(...ranks)) wins += 1 / (1 + ranks.filter((x) => x === hero).length)
  }
  return wins / count
}
export function decide(v, rng = Math.random) {
  const { actor, level, players, legal, stage } = v
  const others = players.filter((p, i) => !p.folded && i !== actor)
  const { types, min, max, call } = legal
  const loose = actor % 3 === 1
  const pressure = others.reduce((a, p) => a + p.aggression, 0)
  const odds = call / (v.pot + call)
  const late = actor === v.button
  const deep = ['Hard', 'Expert'].includes(level)
  let score = deep
    ? equity(v, others, level === 'Expert' ? 220 : 55, rng)
    : stage
      ? Math.min(0.98, 0.15 + holdem(v.hole, v.board).category * 0.16 + strength(v.hole) * 0.16)
      : strength(v.hole) * 0.8
  score += (late ? 0.05 : 0) + (loose ? 0.04 : -0.025) - pressure * (deep ? 0.008 : 0.03)
  if (level === 'Easy') score += (rng() - 0.5) * 0.8
  const bluff = rng() < ((loose ? 0.12 : 0.04) * (late ? 1.5 : 1)) / (1 + pressure + stage * 0.15)
  if (!bluff && call && score < odds + (deep ? 0.015 : 0.09)) return { type: 'fold' }
  if (bluff || score > 0.68 - stage * 0.025) {
    const type = types.find((x) => x === 'bet' || x === 'raise')
    if (type) return { type, amount: Math.min(max, min + 2 * Math.floor(v.pot * (loose ? 0.33 : 0.18))) }
    if (types.includes('allin') && score > 0.8) return { type: 'allin' }
  }
  return { type: call ? 'call' : 'check' }
}
