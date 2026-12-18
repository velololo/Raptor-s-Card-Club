import { button, hand, money, number, result } from '../../ui/components.js'
import { chips, units } from '../../core/chips.mjs'
import { mode, verbs } from './engine.mjs'
import { pot } from './betting.mjs'
function table(s, m) {
  function seat(p, i) {
    const show = i === 0 || p.rank
    return `<div class="seat ${s.actor === i ? 'active' : ''} ${p.folded ? 'folded' : ''}"><b>${s.button === i ? 'Ⓓ ' : ''}${p.name} ${i === s.sb ? '· SB' : i === s.bb ? '· BB' : ''}</b> · ${money(p.stack)}
      ${hand(show ? p.hole : p.hole.map(() => null))}
      ${p.folded ? (p.start ? 'Пас' : 'Вне игры') : p.rank?.label || (!p.stack ? 'Олл-ин' : 'Ставка') + ' · ' + money(p.street)}</div>`
  }
  const { types, min, max, call } = s.actor > 0 ? { types: [] } : m.actions(s)
  const raise = types.includes('bet') || types.includes('raise')
  const labels = {
    ...verbs,
    next: 'Следующая раздача',
    refill: 'Восстановить фишки',
    call: 'Колл · ' + money(call ?? 0),
  }
  return `<div class="row spread"><span>№ ${s.hand} · ${s.showdown ? 'Showdown' : m.streets[s.stage]}</span><b>Банк · ${money(pot(s))}</b><span>Ставка · ${money(s.price)}</span></div>
    <div class="felt poker"><div class="row opponents">${s.players.map((p, i) => (i ? seat(p, i) : '')).join('')}</div>
    ${hand(s.board)}${result(s) || `<b>${s.actor === 0 ? 'Ваш ход' : 'Ходит ' + s.players[s.actor].name}</b>`}
    ${seat(s.players[0], 0)}</div>
    ${s.pots.map((p, i) => `<div>${p.refund ? 'Возврат' : i ? 'Побочный банк' : 'Основной банк'} · ${money(p.amount)} → ${p.winners.map((j) => s.players[j].name).join(', ')}</div>`).join('')}
    <div class="actions">${raise ? `<label>Ставка до${number(chips(min), chips(min), chips(max))}</label>` : ''}
    ${types.map((t) => button(labels[t], 'move', t, ['call', 'check', 'next', 'refill'].includes(t) ? 'primary' : '')).join('')}</div>`
}
export const poker = {
  id: 'poker',
  name: 'Покер',
  description: 'Соберите лучшую пятёрку или заберите банк блефом.',
  art: ['A♠', 'A♥'],
  modes: [mode],
  table,
  move: (_, type, amount) => ({ type, amount: ['bet', 'raise'].includes(type) ? units(amount) : undefined }),
}
