import { check, integer } from '../../core/cards.mjs'
import { cleanTheme } from '../../core/themes.mjs'
import { configFor, outcome } from './rules.mjs'
function convert(old, registry) {
  const cfg = old.game.cfg
  check(cfg.mode === 'offline' && ['throw', 'transfer'].includes(cfg.rules))
  const mode = registry.get('durak.' + (cfg.rules === 'throw' ? 'throw-in' : 'transfer'))
  const config = mode.settings({
    players: Number(cfg.players),
    deck: Number(cfg.deck),
    finish: cfg.finish,
    level: mode.fields.find((f) => f.key === 'level').options.find((x) => x.toLowerCase() === cfg.difficulty),
    delay: Number(cfg.speed ?? 350),
    ...Object.fromEntries((cfg.names || []).map((n, i) => ['name' + i, n])),
  })
  function pick(g) {
    check(g.cfg.mode === 'offline' && g.cfg.rules === cfg.rules)
    const game = { cfg: configFor(config, cfg.rules) }
    for (const k of [
      'hands',
      'deck',
      'trump',
      'trumpCard',
      'discard',
      'out',
      'known',
      'log',
      'round',
      'a',
      'd',
      'phase',
      'turn',
      'limit',
      'passed',
      'taking',
      'done',
      'loser',
    ])
      game[k] = g[k]
    game.table = g.table.map(({ a, b }) => ({ a, b }))
    const state = {
      version: 1,
      key: mode.key,
      hand: 1,
      game,
      config,
      history: game.log,
      undo: [],
      result: outcome(game),
    }
    mode.validate(state)
    return state
  }
  const state = pick(old.game)
  for (const snapshot of (old.undo || []).slice(-50)) {
    try {
      state.undo.push(pick(snapshot.game).game)
    } catch {
      /* Skip incompatible checkpoints. */
    }
  }
  return { state, mode }
}
// Earlier versions persisted the first opponent's default with the setup.
// Only reset that field for future games. Keep played hands and their logs intact.
function neutralSetup(config) {
  if (config?.name1 !== 'Леон') return config
  const setup = { ...config }
  delete setup.name1
  return setup
}

export function migrate(store, registry) {
  const warnings = []
  function copy(key, run) {
    try {
      const raw = store.db.getItem(key)
      if (!raw || store.read('import.' + key, false)) return
      run(JSON.parse(raw))
      store.write('import.' + key, true)
    } catch {
      warnings.push('Не удалось перенести ' + key + '. Исходные данные сохранены.')
    }
  }
  copy('st-durak-theme-v2', (t) => {
    if (!store.read('theme', null)) store.write('theme', cleanTheme(t))
  })
  copy('st-durak-v1', (old) => {
    if (old.stats && !store.read('legacyStats', null)) {
      const { win, loss, draw } = old.stats
      store.write('legacyStats', { win: integer(win, 0), loss: integer(loss, 0), draw: integer(draw, 0) })
    }
    if (old.game?.cfg?.mode !== 'offline') return
    const { mode, state } = convert(old, registry)
    const row = store.load(mode)
    if (!row.rev) {
      store.write('settings.' + mode.key, neutralSetup(state.config))
      store.write(mode.key, { ...row, rev: 1, state })
    }
  })
  try {
    const marker = 'migration.durak.neutralNames'
    if (!store.read(marker, false)) {
      for (const key of ['settings.durak.throw-in', 'settings.durak.transfer']) {
        const previous = store.read(key, null)
        const setup = neutralSetup(previous)
        if (setup !== previous) store.write(key, setup)
      }
      store.write(marker, true)
    }
  } catch {
    warnings.push('Не удалось обновить стандартное имя соперника.')
  }
  return warnings
}
