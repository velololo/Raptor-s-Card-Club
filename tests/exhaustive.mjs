import { five } from '../games/poker/evaluator.mjs'
import assert from 'node:assert/strict'
const counts = Array(9).fill(0)
const distinct = new Set()
for (let a = 0; a < 48; a++)
  for (let b = a + 1; b < 49; b++)
    for (let c = b + 1; c < 50; c++)
      for (let d = c + 1; d < 51; d++)
        for (let e = d + 1; e < 52; e++) {
          const rank = five([a, b, c, d, e])
          counts[rank.category]++
          distinct.add(rank.score)
        }
assert.deepEqual(counts, [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40])
assert.equal(distinct.size, 7462)
console.log('OK: 2,598,960 hands, 7,462 distinct values', counts)
