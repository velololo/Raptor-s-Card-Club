import { check, integer } from '../../core/cards.mjs'
import { debit, credit } from '../../core/chips.mjs'
export const live = (p) => !p.folded
export const able = (p) => live(p) && p.stack > 0
export const pot = (s) => s.players.reduce((sum, p) => sum + p.total, 0)
export function after(s, seat, predicate) {
  for (let n = 1; n <= s.players.length; n++) {
    const i = (seat + n) % s.players.length
    if (predicate(s.players[i])) return i
  }
  return -1
}
export function put(p, n) {
  p.stack = debit(p.stack, n)
  p.total = credit(p.total, n)
  p.street = credit(p.street, n)
}
export function options(s) {
  const p = s.players[s.actor]
  check(able(p))
  const due = s.price - p.street,
    max = p.stack + p.street
  const min = s.price + s.increment
  const canRaise =
    max > s.price && (p.last === null || s.price - p.last >= s.increment) && s.players.filter(able).length > 1
  const types = ['fold', due > 0 ? 'call' : 'check']
  if (canRaise && max >= min) types.push(s.price ? 'raise' : 'bet')
  if (canRaise || max <= s.price) types.push('allin')
  return { types, min, max, due, call: Math.min(due, p.stack) }
}
export function wager(s, { type, amount }) {
  const p = s.players[s.actor]
  const { types, min, max, call } = options(s)
  check(types.includes(type))
  const before = p.street
  if (type === 'fold') p.folded = true
  if (type === 'call') put(p, call)
  if (type === 'allin') put(p, p.stack)
  if (type === 'raise' || type === 'bet') {
    integer(amount, min, max)
    check(amount % 2 === 0)
    put(p, amount - p.street)
  }
  if (p.street > s.price) {
    s.increment = Math.max(s.increment, p.street - s.price)
    s.price = p.street
  }
  p.last = s.price
  return p.street - before
}
export function nextActor(s, seat) {
  const active = s.players.filter(able)
  if (active.length === 1) {
    // No action into a dry side pot, even with a short big blind.
    s.price = Math.max(...s.players.filter(live).map((p) => p.street))
    return active[0].street < s.price ? s.players.indexOf(active[0]) : -1
  }
  return after(s, seat, (p) => able(p) && (p.last === null || p.street < s.price))
}
