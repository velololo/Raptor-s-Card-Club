import assert from 'node:assert/strict'
import test from 'node:test'
import { Registry } from '../core/registry.mjs'
import { Storage } from '../core/storage.mjs'
import { start, legal, step } from '../games/durak/engine.mjs'
import { modes } from '../games/durak/rules.mjs'
import { migrate } from '../games/durak/migration.mjs'
const registry = new Registry().add({ id: 'durak', modes })
function fixture(mode = 'offline') {
  const game = start({
    rules: 'throw',
    deck: '36',
    players: '2',
    mode,
    difficulty: 'easy',
    speed: '350',
    names: ['A', 'B'],
  })
  game.privateField = 'omit-me'
  const undo = [{ game: structuredClone(game) }]
  step(game, legal(game)[0])
  const data = new Map([
    ['st-durak-v1', JSON.stringify({ game, undo, stats: { win: 3, loss: 2, draw: 1 } })],
    ['st-durak-theme-v2', JSON.stringify({ panel: '#123456', face: 'dark', backImage: 'https://invalid' })],
  ])
  const db = new Storage({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) })
  return { game, db, data }
}
test('legacy offline save, theme, totals and checkpoint', () => {
  const { db, data, game } = fixture()
  const original = data.get('st-durak-v1')
  assert.deepEqual(migrate(db, registry), [])
  const m = registry.get('durak.throw-in')
  const s = db.load(m).state
  assert.deepEqual(s.game.deck, game.deck)
  assert.deepEqual(s.game.hands, game.hands)
  assert(!JSON.stringify(s).includes('omit-me'))
  assert.equal(db.read('theme').panel, '#123456')
  assert.equal(db.read('theme').backImage, '')
  assert.equal(db.read('legacyStats').win, 3)
  m.act(s, { type: 'undo' })
  assert.equal(s.game.log.length, 1)
  db.commit(m, db.load(m), s)
  migrate(db, registry)
  assert.deepEqual(db.load(m).state, s)
  assert.equal(data.get('st-durak-v1'), original)
})
test('unrelated and damaged saves skipped', () => {
  const { db } = fixture('other')
  migrate(db, registry)
  assert.equal(db.load(registry.get('durak.throw-in')).state, null)
  const bad = fixture()
  bad.data.set('st-durak-v1', '{')
  assert.equal(migrate(bad.db, registry).length, 1)
})
