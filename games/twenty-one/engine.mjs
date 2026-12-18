import { check, integer, deck, shuffle, verifyDeck } from '../../core/cards.mjs'
import { units, credit, debit, refill, chips } from '../../core/chips.mjs'
import { stack, speed } from '../../core/registry.mjs'
import { blackjack } from './rules/blackjack.mjs'
import { ochko } from './rules/ochko.mjs'

export function build(r) {
  const total = (cards) => r.score(cards).total
  const init = (config, balance) => ({
    config,
    balance: balance ?? units(config.stack),
    phase: 'bet',
    hands: [],
    dealer: [],
    stock: [],
    history: [],
    hand: 0,
    index: 0,
  })
  function actions(s) {
    if (['bet', 'end'].includes(s.phase)) return s.balance < 2 ? ['refill'] : ['bet']
    if (s.phase === 'dealer') return ['dealer']
    const h = s.hands[s.index]
    return ['hit', 'stand', ...(s.balance >= h.bet ? r.extras(h, s.hands.length) : [])]
  }
  function finish(s) {
    let best = null
    for (const h of s.hands) {
      const [paid, message] = r.settle(h, s.dealer)
      h.message = message
      h.paid = paid
      s.balance = credit(s.balance, paid)
      const n = total(h.cards)
      if (!r.bust(n) && (!best || n > best.score)) best = { score: n, label: String(n) }
      if (r.natural(h.cards, h.split)) best = { score: 22, label: 'Blackjack' }
      s.history.push(message + ' · возврат ' + chips(paid))
    }
    const net = s.balance - s.start
    s.result = { net, best, outcome: net > 0 ? 'wins' : net < 0 ? 'losses' : 'draws' }
    s.phase = 'end'
  }
  function advance(s) {
    while (s.index < s.hands.length) {
      const h = s.hands[s.index]
      if (!h.closed && total(h.cards) < 21) return
      s.index++
    }
    if (s.hands.every((h) => r.bust(total(h.cards)))) finish(s)
    else s.phase = 'dealer'
  }
  function act(s, { type, amount }, rng = Math.random) {
    check(actions(s).includes(type))
    if (type === 'refill') {
      s.topUp = refill(Math.floor(s.balance / 2), units(s.config.stack))
      s.balance = credit(s.balance, s.topUp)
      return
    }
    if (type === 'bet') {
      const bet = units(integer(amount, 1, Math.floor(s.balance / 2)))
      const stock = shuffle(deck(r.size, r.packs(s.config)), rng)
      const cards = [],
        dealer = []
      for (let i = 0; i < r.initial; i++) {
        cards.push(stock.pop())
        dealer.push(stock.pop())
      }
      Object.assign(s, {
        hand: s.hand + 1,
        lastBet: amount,
        topUp: 0,
        start: s.balance,
        balance: debit(s.balance, bet),
        phase: 'player',
        hands: [{ cards, bet }],
        index: 0,
        stock,
        dealer,
        history: ['Ставка · ' + amount],
        result: null,
      })
      if (r.natural(cards) || r.natural(dealer)) finish(s)
      else advance(s)
      return
    }
    if (type === 'dealer') {
      if (r.draw(r.score(s.dealer), s.config)) {
        s.dealer.push(s.stock.pop())
        s.history.push('Добор соперника · ' + total(s.dealer))
      }
      if (!r.draw(r.score(s.dealer), s.config)) finish(s)
      return
    }
    const h = s.hands[s.index]
    if (type === 'double' || type === 'split') s.balance = debit(s.balance, h.bet)
    if (type === 'split') {
      const second = { cards: [h.cards.pop()], bet: h.bet }
      for (const part of [h, second]) {
        part.split = true
        part.closed = r.lockSplit(part.cards[0])
        part.cards.push(s.stock.pop())
      }
      s.hands.splice(s.index + 1, 0, second)
    } else {
      if (type === 'double') h.bet = credit(h.bet, h.bet)
      if (type !== 'stand') h.cards.push(s.stock.pop())
      h.closed = type !== 'hit'
    }
    s.history.push(
      ['Взять', 'Стоп', 'Удвоение', 'Разделение'][['hit', 'stand', 'double', 'split'].indexOf(type)] +
        ' · ' +
        total(h.cards),
    )
    advance(s)
  }
  function validate(s) {
    integer(s.balance, 0)
    check(['bet', 'player', 'dealer', 'end'].includes(s.phase) && !!s.result === (s.phase === 'end'))
    if (s.phase === 'bet') return check(!s.hands.length && !s.stock.length && !s.dealer.length)
    integer(s.hands.length, 1, 4)
    if (s.phase === 'player') integer(s.index, 0, s.hands.length - 1)
    verifyDeck([...s.stock, ...s.dealer, ...s.hands.flatMap((h) => h.cards)], r.size, r.packs(s.config))
    const bets = s.hands.reduce((a, h) => a + integer(h.bet, 2), 0)
    check(s.balance === s.start + (s.result?.net ?? -bets) + (s.topUp ?? 0))
  }
  return {
    ...r,
    fields: [...r.fields, stack, speed],
    init,
    act,
    validate,
    actions,
    balance: (s) => s.balance,
    auto: (s) => (s.phase === 'dealer' ? { action: { type: 'dealer' } } : null),
  }
}
export const modes = [blackjack, ochko].map(build)
