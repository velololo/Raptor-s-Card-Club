import { check, integer } from './cards.mjs'
const prefix = 'raptors-card-club.v1.'
export function blankStats() {
  return { played: 0, wins: 0, losses: 0, draws: 0, streak: 0, longest: 0, won: 0, lost: 0, best: null }
}
function record(stats, result) {
  const { outcome, net = 0, best } = result
  check(['wins', 'losses', 'draws'].includes(outcome))
  stats.played++
  stats[outcome]++
  stats.streak = outcome === 'wins' ? stats.streak + 1 : 0
  stats.longest = Math.max(stats.longest, stats.streak)
  stats.won += Math.max(0, net)
  stats.lost += Math.max(0, -net)
  if (best && (!stats.best || best.score > stats.best.score)) stats.best = best
}
// Integrity marker for accidental edits/truncation, not an authentication scheme.
function checksum(text) {
  let hash = 0
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 31) + text.charCodeAt(i)) | 0
  return hash
}
export class Storage {
  constructor(db) {
    this.db = db
  }
  read(key, fallback) {
    const raw = this.db.getItem(prefix + key)
    if (raw === null) return fallback
    try {
      const box = JSON.parse(raw)
      check(box.v === 1 && box.key === key && checksum(JSON.stringify(box.data)) === box.sum)
      return box.data
    } catch {
      throw Error('Данные повреждены или несовместимы · ' + key)
    }
  }
  write(key, data) {
    try {
      this.db.setItem(prefix + key, JSON.stringify({ v: 1, key, data, sum: checksum(JSON.stringify(data)) }))
    } catch (cause) {
      throw Error('Не удалось сохранить данные. Проверьте доступ и свободное место в браузере.', { cause })
    }
  }
  load(mode) {
    const row = this.read(mode.key, { rev: 0, state: null, balance: null, stats: blankStats() })
    integer(row.rev, 0)
    for (const k of Object.keys(blankStats())) if (k !== 'best') integer(row.stats[k], 0)
    check(row.stats.played === row.stats.wins + row.stats.losses + row.stats.draws)
    if (row.balance !== null) integer(row.balance, 0)
    if (row.state) {
      row.state = mode.restore(JSON.stringify(row.state))
      check((mode.balance?.(row.state) ?? null) === row.balance)
    }
    return row
  }
  // One atomic browser write commits the snapshot, balance and hand result together.
  commit(mode, previous, state, reset = false) {
    const current = this.load(mode)
    check(current.rev === previous.rev, 'Партия изменилась в другой вкладке. Откройте её заново.')
    const row = { ...current, rev: current.rev + 1, state, balance: mode.balance?.(state) ?? null }
    if (state) mode.serialize(state)
    if (reset) {
      row.stats = blankStats()
      delete row.beforeResult
    } else if (
      current.state?.result &&
      !state?.result &&
      current.beforeResult &&
      mode.isUndo?.(current.state, state)
    ) {
      row.stats = current.beforeResult
      delete row.beforeResult
    } else if (state?.result && (!current.state?.result || current.state.hand !== state.hand)) {
      if (mode.isUndo) row.beforeResult = { ...row.stats }
      record(row.stats, state.result)
    }
    if (!state?.result) delete row.beforeResult
    for (;;) {
      try {
        this.write(mode.key, row)
        return row
      } catch (error) {
        const undo = row.state?.undo
        if (error.cause?.name !== 'QuotaExceededError' || !undo || undo.length <= 2) throw error
        row.state = { ...row.state, undo: undo.slice(-Math.max(2, Math.floor(undo.length / 2))) }
      }
    }
  }
  removeDamaged(key) {
    this.db.removeItem(prefix + key)
  }
}
