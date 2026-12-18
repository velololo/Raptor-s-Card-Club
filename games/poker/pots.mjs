import { check } from '../../core/cards.mjs'
// Layers include dead money. A single contributor gets back any uncalled chips.
export function settle(players, button) {
  const levels = [...new Set(players.map((p) => p.total))].filter(Boolean).sort((a, b) => a - b)
  const awards = players.map(() => 0)
  let last = 0
  const pots = []
  for (const level of levels) {
    const seats = players
      .map((_, i) => (i + button + 1) % players.length)
      .filter((i) => players[i].total >= level)
    const amount = (level - last) * seats.length
    last = level
    const eligible = seats.filter((i) => !players[i].folded)
    const high = Math.max(...eligible.map((i) => players[i].rank?.score ?? 0))
    const winners =
      seats.length === 1 ? seats : eligible.filter((i) => (players[i].rank?.score ?? 0) === high)
    check(winners.length > 0)
    const base = Math.floor(amount / 2 / winners.length) * 2
    const odd = (amount - base * winners.length) / 2
    winners.forEach((seat, index) => (awards[seat] += base + (index < odd ? 2 : 0)))
    pots.push({ amount, winners, refund: seats.length === 1 })
  }
  return { awards, pots }
}
