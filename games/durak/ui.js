import { button, card, esc, hand, result } from '../../ui/components.js'
import { legal, moveCards, name, label, coverText, rank } from './engine.mjs'
import { modes } from './rules.mjs'
const verbs = { take: 'Взять', pass: 'Пас', attack: 'Ходить', transfer: 'Перевести', throw: 'Подкинуть' }
function table(s, mode, selected) {
  const g = s.game
  const moves = g.turn === 0 ? legal(g) : []
  const filtered = moves
    .map((m, i) => {
      const cards = moveCards(m)
      if (!selected.every((c) => cards.includes(c)) && cards.length) return ''
      if (m.pairs) return button('Отбить · ' + coverText(g, m), 'move', i, 'group')
      if (cards.length && cards.length !== selected.length) return ''
      return button(
        m.type === 'cover' ? 'Крыть ' + label(g.table[m.j].a) : verbs[m.type],
        'move',
        i,
        cards.length ? 'primary' : '',
      )
    })
    .join('')
  const player = g.hands[0]
    .slice()
    .sort((a, b) => rank(a) - rank(b))
    .map((c) => {
      const active = selected.includes(c)
      const enabled =
        active ||
        moves.some((m) => moveCards(m).includes(c) && selected.every((id) => moveCards(m).includes(id)))
      return card(
        c,
        `data-act="select" data-value="${esc(c)}" aria-pressed="${active}" ${enabled ? '' : 'disabled'}`,
      )
    })
    .join('')
  const opponents = g.hands
    .slice(1)
    .map(
      (
        h,
        i,
      ) => `<div class="seat ${g.turn === i + 1 && !g.done ? 'active' : ''}">${esc(name(g, i + 1))} · ${g.out.includes(i + 1) ? 'Вышел' : h.length}
    <div class="cards mini">${h
      .slice(0, 6)
      .map(() => card(null))
      .join('')}</div></div>`,
    )
    .join('')
  return `<div class="row spread"><span>Раунд ${g.round}</span><span>Колода · ${g.deck.length}　Козырь · ${label(g.trumpCard)}</span></div>
    <div class="felt"><div class="row">${opponents}</div>
    <div class="row middle">${g.table.map((p) => `<div class="pair">${card(p.a)}${p.b ? card(p.b) : ''}</div>`).join('') || '<span>Первый ход раунда</span>'}</div>
    ${result(s) || `<b>${g.turn === 0 ? { lead: 'Ваш ход · выберите карты', throw: 'Подкиньте карты или спасуйте', defend: 'Отбейте карты или возьмите' }[g.phase] : 'Ходит ' + esc(name(g, g.turn))}</b>`}
    <div class="cards">${player}</div></div>
    <div class="actions">${filtered}${selected.length ? button('Снять выбор', 'clear') : ''}
    ${s.undo.length ? button('Отменить ход', 'move', 'undo') : ''}${g.done ? button('Новая партия', 'setup', s.key, 'primary') : ''}</div>
    <details><summary>Бито · ${g.discard.length}</summary>${hand(g.discard)}</details>`
}
export const durak = {
  id: 'durak',
  name: 'Дурак',
  description: 'Отбивайтесь, подкидывайте и избавьтесь от карт раньше соперников.',
  art: ['9♣', 'В♥', 'Т♠'],
  modes,
  table,
  move: (s, v) => (v === 'undo' ? { type: 'undo' } : legal(s.game)[Number(v)]),
}
