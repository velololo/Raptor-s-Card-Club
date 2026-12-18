import { check, integer, deck, shuffle, verifyDeck } from '../../core/cards.mjs'
import { units, credit, chips, refill } from '../../core/chips.mjs'
import { rules } from './rules.mjs'
import { after, live, able, put, wager, options, nextActor, pot } from './betting.mjs'
import { settle } from './pots.mjs'
const names = ['Вы', 'Мира', 'Алекс', 'Рита', 'Виктор', 'Лев']
export const verbs = {
  call: 'Колл',
  check: 'Чек',
  bet: 'Ставка',
  raise: 'Рейз',
  fold: 'Пас',
  allin: 'Олл-ин',
}
export const balance = (s) => s.players[0].stack
function init(config, balance) {
  check(config.stack >= 2 * config.small, 'Стек должен покрывать большой блайнд')
  const buy = units(config.stack)
  const players = names.slice(0, config.count).map((name, i) => ({ name, stack: i ? buy : (balance ?? buy) }))
  check(players[0].stack > 0, 'Сначала восстановите фишки')
  const s = { config, players, hand: 0, button: -1 }
  deal(s)
  return s
}
function deal(s, rng) {
  const small = units(s.config.small)
  if (!s.players.slice(1).some((p) => p.stack)) {
    for (const p of s.players.slice(1)) p.stack = units(s.config.stack)
  }
  for (const p of s.players)
    Object.assign(p, {
      start: p.stack,
      hole: [],
      folded: !p.stack,
      street: 0,
      total: 0,
      last: null,
      rank: null,
      aggression: 0,
      calls: 0,
    })
  s.button = after(s, s.button, live)
  const sb = s.players.filter(live).length === 2 ? s.button : after(s, s.button, live)
  const bb = after(s, sb, live)
  Object.assign(s, {
    sb,
    bb,
    stage: 0,
    hand: s.hand + 1,
    result: null,
    board: [],
    burn: [],
    stock: shuffle(deck(), rng),
    increment: 2 * small,
    price: 2 * small,
    history: ['Preflop'],
    pots: [],
    showdown: false,
  })
  rules.deal(s)
  for (const i of [sb, bb]) {
    const p = s.players[i]
    put(p, Math.min(p.stack, i === sb ? small : 2 * small))
    s.history.push(p.name + ' · ' + (i === sb ? 'SB ' : 'BB ') + chips(p.street))
  }
  advance(s, bb)
}
function finish(s) {
  s.actor = -1
  s.showdown = s.players.filter(live).length > 1
  if (s.showdown) {
    s.history.push('Showdown')
    for (const p of s.players.filter(live)) p.rank = rules.evaluate(p.hole, s.board)
  }
  const { awards, pots } = settle(s.players, s.button)
  s.pots = pots
  for (const [i, p] of s.players.entries()) {
    p.stack = credit(p.stack, awards[i])
    if (awards[i]) s.history.push(p.name + ' · получено ' + chips(awards[i]))
  }
  const net = balance(s) - s.players[0].start
  s.result = { net, outcome: net > 0 ? 'wins' : net < 0 ? 'losses' : 'draws', best: s.players[0].rank }
}
function advance(s, seat) {
  while (s.players.filter(live).length > 1) {
    s.actor = nextActor(s, seat)
    if (s.actor >= 0) return
    if (s.stage === rules.streets.length - 1) break
    s.stage++
    rules.reveal(s)
    s.history.push(rules.streets[s.stage])
    for (const p of s.players) {
      p.last = null
      p.street = 0
    }
    s.price = 0
    s.increment = units(s.config.small * 2)
    seat = s.button
  }
  finish(s)
}
export function actions(s) {
  return s.result ? { types: [balance(s) ? 'next' : 'refill'] } : options(s)
}
export function act(s, action, rng) {
  check(actions(s).types.includes(action.type))
  if (action.type === 'refill') {
    s.players[0].stack = refill(balance(s), units(s.config.stack))
    return
  }
  if (action.type === 'next') return deal(s, rng)
  const p = s.players[s.actor],
    before = s.price
  const paid = wager(s, action)
  if (s.price > before) p.aggression++
  else if (paid) p.calls++
  s.history.push(p.name + ' · ' + verbs[action.type] + (paid ? ' ' + chips(p.street) : ''))
  advance(s, s.actor)
}
export function view(s) {
  const { actor, board, stage, button, players, price, config } = s
  return {
    actor,
    board: [...board],
    stage,
    button,
    price,
    level: config.level,
    hole: [...players[actor].hole],
    pot: pot(s),
    legal: options(s),
    players: players.map(({ folded, stack, street, total, calls, aggression }) => ({
      folded,
      stack,
      street,
      total,
      calls,
      aggression,
    })),
  }
}
function validate(s) {
  integer(s.players.length, 2, 6)
  integer(s.stage, 0, 3)
  check(s.players.length === s.config.count && s.board.length === [0, 3, 4, 5][s.stage])
  verifyDeck([...s.stock, ...s.burn, ...s.board, ...s.players.flatMap((p) => p.hole)])
  for (const p of s.players) {
    integer(p.total, 0, p.start)
    integer(p.stack, 0)
    integer(p.street, 0, p.total)
    if (!s.result) check(p.stack + p.total === p.start)
  }
  check(s.result ? s.actor === -1 : able(s.players[s.actor]) && s.price >= s.players[s.actor].street)
}
export const mode = {
  ...rules,
  init,
  act,
  validate,
  balance,
  actions,
  auto: (s) => (s.actor > 0 ? { url: new URL('./worker.js', import.meta.url), input: view(s) } : null),
}
