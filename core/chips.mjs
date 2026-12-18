import { integer, check } from './cards.mjs'
// The smallest chip is 0.5. All internal accounting is integral.
export const chips = (n) => integer(n, 0) / 2
export const units = (n) => integer(n * 2, 0, 2000000000)
export function debit(balance, amount) {
  integer(balance, 0)
  return balance - integer(amount, 0, balance)
}
export function credit(balance, amount) {
  return integer(integer(balance, 0) + integer(amount, 0), 0)
}
export function payout(stake, numerator = 1, denominator = 1) {
  integer(denominator, 1)
  return credit(stake, integer(stake * integer(numerator, 0), 0) / denominator)
}
export function refill(balance, stack) {
  check(balance === 0)
  return integer(stack, 1)
}
