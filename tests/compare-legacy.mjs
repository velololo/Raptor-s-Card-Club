import { pathToFileURL } from 'node:url'
const original = await import(pathToFileURL(process.argv[2]))
import * as port from '../games/durak/engine.mjs'
import { migrate } from '../games/durak/migration.mjs'
import { durak } from '../games/durak/ui.js'
import { Registry } from '../core/registry.mjs'
import { Storage } from '../core/storage.mjs'
import assert from 'node:assert/strict'
const registry = new Registry().add(durak)
let seed = 12345678,
  n = 0
const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
for (const deck of [24, 36, 52])
  for (const players of [2, 3, 4])
    for (const rules of ['throw', 'transfer'])
      for (const finish of ['draw', 'first']) {
        const game = original.start(
          {
            deck,
            players,
            rules,
            finish,
            names: ['Вы', 'Игрок 2', 'Игрок 3', 'Игрок 4'],
            mode: 'offline',
            difficulty: 'hard',
            speed: 350,
          },
          rng,
        )
        const undo = []
        for (let i = 0; i < 30 && !game.done; i++) {
          if (!game.turn) undo.push({ game: structuredClone(game) })
          original.step(game, original.heuristic(original.view(game), 'normal', rng))
        }
        const raw = JSON.stringify({
          cfg: game.cfg,
          game,
          undo,
          stats: { win: 1, loss: 2, draw: 0 },
          scored: game.done,
        })
        const map = new Map([['st-durak-v1', raw]])
        const db = new Storage({ getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) })
        assert.deepEqual(migrate(db, registry), [])
        const m = registry.get('durak.' + (rules === 'throw' ? 'throw-in' : 'transfer'))
        const s = db.load(m).state
        assert.equal(s.undo.length, undo.length)
        for (let i = 0; i < 300; i++) {
          const { cfg, ...a } = game,
            { cfg: other, ...b } = s.game
          assert.deepEqual(a, b)
          assert.deepEqual(original.legal(game), port.legal(s.game))
          if (game.done) break
          const move = original.heuristic(original.view(game), 'normal', rng)
          port.step(s.game, move)
          original.step(game, move)
          n++
        }
        assert(game.done)
        assert.equal(map.get('st-durak-v1'), raw)
      }
console.log('OK: 36 migrations from original engine; matching actions after migration:', n)
