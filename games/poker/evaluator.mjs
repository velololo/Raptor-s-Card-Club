import { value, suit, check } from '../../core/cards.mjs'
const names = [
  'Старшая карта',
  'Пара',
  'Две пары',
  'Тройка',
  'Стрит',
  'Флеш',
  'Фулл-хаус',
  'Каре',
  'Стрит-флеш',
]
export function five(cards) {
  check(cards.length === 5)
  const values = cards.map(value).sort((a, b) => b - a)
  const counts = new Map()
  for (const n of values) counts.set(n, (counts.get(n) || 0) + 1)
  const keys = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a))
  const flush = cards.every((c) => suit(c) === suit(cards[0]))
  const straight =
    keys.length === 5 && (keys[0] - keys[4] === 4 ? keys[0] : keys[0] === 14 && keys[1] === 5 ? 5 : 0)
  const a = counts.get(keys[0]),
    b = counts.get(keys[1])
  const category =
    straight && flush
      ? 8
      : a === 4
        ? 7
        : a === 3 && b === 2
          ? 6
          : flush
            ? 5
            : straight
              ? 4
              : a === 3
                ? 3
                : a === 2 && b === 2
                  ? 2
                  : a === 2
                    ? 1
                    : 0
  const order = straight ? [straight] : keys
  let score = category
  for (let i = 0; i < 5; i++) score = score * 15 + (order[i] ?? 0)
  const label = category === 8 && straight === 14 ? 'Роял-флеш' : names[category]
  return { category, score, label, cards }
}
export function holdem(hole, board) {
  const all = hole.concat(board)
  check(hole.length === 2 && board.length >= 3 && board.length <= 5)
  let best
  for (let i = 0; i < all.length - 4; i++)
    for (let j = i + 1; j < all.length - 3; j++)
      for (let k = j + 1; k < all.length - 2; k++)
        for (let l = k + 1; l < all.length - 1; l++)
          for (let m = l + 1; m < all.length; m++) {
            const result = five([all[i], all[j], all[k], all[l], all[m]])
            if (!best || best.score < result.score) best = result
          }
  return best
}
