import { value } from '../../../core/cards.mjs'
import { payout } from '../../../core/chips.mjs'
function score(cards) {
  let total = 0,
    aces = 0
  for (const card of cards) {
    const n = value(card)
    if (n === 14) {
      total++
      aces++
    } else total += Math.min(n, 10)
  }
  const soft = aces > 0 && total <= 11
  return { total: total + (soft ? 10 : 0), soft }
}
function natural(cards, split = false) {
  return !split && cards.length === 2 && score(cards).total === 21
}
export const blackjack = {
  id: 'blackjack',
  name: 'Blackjack',
  size: 52,
  packs: (c) => c.packs,
  initial: 2,
  fields: [
    { key: 'packs', label: 'Число колод', options: [1, 2, 4, 6, 8], initial: 1 },
    { key: 'soft', label: 'Дилер на мягких 17', options: ['Стоит', 'Берёт'], initial: 'Стоит' },
  ],
  score,
  natural,
  bust: (n) => n > 21,
  extras(hand, count) {
    if (hand.cards.length !== 2) return []
    const moves = ['double']
    if (count < 4 && value(hand.cards[0]) === value(hand.cards[1])) moves.push('split')
    return moves
  },
  lockSplit: (card) => value(card) === 14,
  draw: ({ total, soft }, config) => total < 17 || (soft && total === 17 && config.soft === 'Берёт'),
  settle(hand, dealer) {
    const { cards, bet, split } = hand
    const a = score(cards).total,
      b = score(dealer).total
    if (a > 21) return [0, 'Перебор']
    if (natural(cards, split) && !natural(dealer)) return [payout(bet, 3, 2), 'Blackjack']
    if (natural(dealer) && !natural(cards, split)) return [0, 'Blackjack дилера']
    if (a === b) return [bet, 'Push']
    return b > 21 || a > b ? [payout(bet), 'Победа'] : [0, 'Поражение']
  },
  help: (c) => [
    'Наберите больше дилера, не превышая 21. Колод по 52 карты — ' +
      c.packs +
      '. Цифры по номиналу, J, Q, K дают 10, туз даёт 1 или 11.',
    'По две карты каждому, у дилера одна закрыта. Сначала проверяются натуральные комбинации. Берите карты или остановитесь. Дилер добирает до 17, на мягких 17 (туз за 11) ' +
      c.soft.toLowerCase() +
      '. Свыше 21 — проигрыш.',
    'Две карты одного ранга можно разделить с дополнительной ставкой, до четырёх рук. Разделённые тузы получают по одной карте без дальнейших действий. На первых двух картах любой другой руки можно удвоить ставку и взять ровно одну карту.',
    'Ставка в целых фишках. Победа оплачивается 1 к 1, равенство возвращает ставку. Туз и десятка или фигура в исходной паре дают натуральный blackjack, старше обычных 21, с прибылью 3 к 2. После разделения он невозможен.',
  ],
}
