export const suits = ['♠', '♥', '♦', '♣']
export const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']
export function check(condition, message = 'Недопустимый ход') {
  if (!condition) throw new Error(message)
}
export function integer(n, low, high = Number.MAX_SAFE_INTEGER) {
  check(Number.isSafeInteger(n) && n >= low && n <= high, 'Число вне допустимого диапазона')
  return n
}
// One integer per physical card. Additional packs get disjoint IDs.
export const suit = (c) => suits[Math.floor(c / 13) % 4]
export const value = (c) => (c % 13) + 2
export const rank = (c) => ranks[c % 13]
export const label = (c) => rank(c) + suit(c)
export function deck(size = 52, packs = 1) {
  check([24, 36, 52].includes(size))
  return Array.from({ length: 52 * integer(packs, 1, 8) }, (_, i) => i).filter(
    (c) => value(c) > 14 - size / 4,
  )
}
export function shuffle(cards, rng = Math.random) {
  const result = [...cards]
  for (let i = result.length - 1; i > 0; i--) {
    const j = integer(Math.floor(rng() * (i + 1)), 0, i)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
export function verifyDeck(cards, size = 52, packs = 1) {
  const expected = new Set(deck(size, packs))
  check(cards.every((c) => expected.delete(c)) && !expected.size, 'Нарушен состав колоды')
}
// Preserve the existing string IDs at the Durak save boundary.
export const durakId = (c) => value(c) + suit(c)
export const cardId = (str) => 13 * suits.indexOf(str.slice(-1)) + Number(str.slice(0, -1)) - 2
