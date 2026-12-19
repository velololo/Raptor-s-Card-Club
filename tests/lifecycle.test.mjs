import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registry, createClub } from '../club.js'
import { Storage } from '../core/storage.mjs'
import { twentyOne } from '../games/twenty-one/ui.js'
import { heuristic, view, start } from '../games/durak/engine.mjs'
import { Scheduler } from '../core/scheduler.mjs'
import { cleanTheme, presets } from '../core/themes.mjs'

test('manifest entry, lifecycle hooks and production registry load with exact paths', async () => {
  const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url)))
  const entry = await import('../' + manifest.js)
  for (const hook of ['activate', 'enable', 'disable', 'delete']) {
    assert.equal(typeof entry[manifest.hooks[hook]], 'function')
  }
  assert.equal(typeof createClub, 'function')
  assert.deepEqual(
    [...registry.modes.keys()],
    ['durak.throw-in', 'durak.transfer', 'poker.holdem', 'twenty-one.blackjack', 'twenty-one.ochko'],
  )
})

function storage() {
  const values = new Map()
  return new Storage({ getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) })
}
test('switch five tables and reload them in reverse', () => {
  const store = storage()
  const snapshots = new Map()
  for (const mode of registry.modes.values()) {
    mode.open()
    const state = mode.create({})
    if (mode.family === twentyOne) mode.act(state, { type: 'bet', amount: 3 })
    snapshots.set(mode.key, mode.serialize(state))
    store.commit(mode, store.load(mode), state)
    mode.close()
  }
  assert.equal(snapshots.size, 5)
  for (const [key, snapshot] of [...snapshots].reverse()) {
    const m = registry.get(key)
    const s = store.load(m).state
    assert.equal(m.serialize(s), snapshot)
    assert(m.family.table(s, m, []).length)
    assert.throws(() => m.restore(snapshot.replace('"version":1', '"version":2')))
    for (const [other, json] of snapshots) if (other !== key) assert.throws(() => m.restore(json))
  }
})
test('finish, undo, replay and start another game without losing previous result', () => {
  const store = storage()
  const m = registry.get('durak.transfer')
  const initial = m.create({ deck: 24, level: 'Normal' })
  let seed = 5
  initial.game = start(
    initial.game.cfg,
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32,
  )
  initial.history = initial.game.log
  let row = store.commit(m, store.load(m), initial)
  function finish() {
    for (let i = 0; i < 2000 && !row.state.result; i++) {
      const s = structuredClone(row.state)
      m.act(s, heuristic(view(s.game)))
      row = store.commit(m, row, s)
    }
    assert(row.state.result)
    assert.equal(row.stats.played, 1)
  }
  finish()
  const s = m.restore(m.serialize(row.state))
  m.act(s, { type: 'undo' })
  row = store.commit(m, row, s)
  assert.equal(row.stats.played, 0)
  assert.equal(row.state.game.turn, 0)
  finish()
  row = store.commit(m, row, m.create({}))
  assert.equal(row.stats.played, 1)
})
test('worker terminated and its queued answer ignored after navigation', async (t) => {
  let worker,
    terminated = false,
    received = false
  class WorkerMock {
    constructor() {
      worker = this
    }
    postMessage() {}
    terminate() {
      terminated = true
    }
  }
  const original = globalThis.Worker
  globalThis.Worker = WorkerMock
  t.after(() => {
    globalThis.Worker = original
  })
  const scheduler = new Scheduler()
  scheduler.defer(0, () => (received = true), { input: {} }, assert.fail)
  await new Promise((resolve) => setTimeout(resolve, 10))
  scheduler.cancel()
  worker.onmessage({ data: 5 })
  assert(terminated && !received)
})
test('presets, safe colors, data images only, bounds', () => {
  assert.equal(Object.keys(presets).length, 5)
  const t = cleanTheme({
    bg: 'url(bad)',
    panel: 'invalid',
    opacity: 120,
    backImage: 'data:image/png;base64,AAAA',
  })
  assert.equal(t.bg, '')
  assert.equal(t.panel, presets.classic.panel)
  assert.equal(t.opacity, 100)
  assert(t.backImage)
})
test('quota fallback preserves latest checkpoints and never mutates prior save on failure', () => {
  const db = storage(),
    m = registry.get('durak.throw-in'),
    s = m.create({})
  s.undo = Array.from({ length: 6 }, () => s.game)
  const write = db.db.setItem
  db.db.setItem = (k, v) => {
    if (JSON.parse(v).data.state.undo.length > 2) throw new DOMException('Full', 'QuotaExceededError')
    write(k, v)
  }
  const row = db.commit(m, db.load(m), s)
  assert.equal(row.state.undo.length, 2)
  assert.equal(s.undo.length, 6)
  db.db.setItem = () => {
    throw new DOMException('Full', 'QuotaExceededError')
  }
  assert.throws(() => db.commit(m, row, s))
  assert.deepEqual(db.load(m), row)
})
