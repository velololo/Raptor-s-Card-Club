import { button, hand, money, number, result } from '../../ui/components.js'
import { modes } from './engine.mjs'
const titles = {
  hit: 'Взять',
  stand: 'Стоп',
  double: 'Удвоить',
  split: 'Разделить',
  bet: 'Раздать',
  refill: 'Восстановить фишки',
}
function table(s, m) {
  const legal = s.phase === 'dealer' ? [] : m.actions(s)
  const score = (cards) => {
    const { total, soft } = m.score(cards)
    return total + (soft ? ' · мягкая' : '')
  }
  const visible = s.phase === 'player' ? [s.dealer[0]] : s.dealer
  const max = Math.floor(s.balance / 2)
  const last = s.lastBet ?? Math.min(25, Math.ceil(s.config.stack / 20))
  const banker = m.id === 'ochko' ? 'Банкир' : 'Дилер'
  return `<div class="row spread"><span>Раздача · ${s.hand}</span><strong>Фишки · ${money(s.balance)}</strong></div>
    <div class="felt">
    ${
      s.dealer.length
        ? `<b>${banker} · ${score(visible)}</b>${hand(s.phase === 'player' ? [...visible, null] : visible)}
    ${result(s)}<div class="row">${s.hands.map((h, i) => `<div class="seat ${s.phase === 'player' && s.index === i ? 'active' : ''}">Рука ${i + 1} · ${score(h.cards)}${hand(h.cards)}Ставка ${money(h.bet)} ${h.message ? ' · ' + h.message + ' · возврат ' + money(h.paid) : ''}</div>`).join('')}</div>`
        : `${hand([null, null])}<h2>Сделайте ставку</h2><span>Выберите число фишек для первой раздачи</span>`
    }</div>
    <div class="actions">${legal.includes('bet') ? `<label>Ставка${number(Math.min(last, max), 1, max)}</label>` : ''}
    ${legal.map((t) => button(titles[t] || banker + ' берёт карту', 'move', t, t === 'stand' ? '' : 'primary')).join('')}</div>`
}
export const twentyOne = {
  id: 'twenty-one',
  name: '21',
  description: 'Наберите больше очков, чем у дилера, и не превысьте 21.',
  art: ['A♦', 'K♠'],
  modes,
  table,
  move: (_, type, amount) => ({ type, amount }),
}
