import { check, integer } from '../../core/cards.mjs'
import { difficulty } from '../../core/registry.mjs'
import { start, legal, step, view, cards, clone, suit } from './engine.mjs'

const names = ['Вы', 'Игрок 2', 'Игрок 3', 'Игрок 4']
const fields = [
  { key: 'deck', label: 'Колода', options: [24, 36, 52], initial: 36 },
  { key: 'players', label: 'За столом', options: [2, 3, 4], initial: 2 },
  { ...difficulty, initial: 'Hard' },
  {
    key: 'delay',
    label: 'Темп соперников',
    options: [0, 350, 900],
    names: ['Мгновенный', 'Обычный', 'Медленный'],
    initial: 350,
  },
  {
    key: 'finish',
    label: 'Конец партии',
    options: ['draw', 'first'],
    names: ['После розыгрыша', 'Первый без карт'],
    initial: 'draw',
    visible: (c) => c.players === 2,
  },
  ...names.map((initial, i) => ({
    key: 'name' + i,
    label: i ? 'Соперник ' + i : 'Ваше имя',
    initial,
    text: true,
    visible: (c) => i < c.players,
  })),
]
export function configFor(c, rules) {
  return {
    players: c.players,
    deck: c.deck,
    rules,
    finish: c.players === 2 ? c.finish : 'draw',
    names: names.map((_, i) => c['name' + i]).slice(0, c.players),
  }
}
export function outcome(g) {
  return g.done ? { outcome: g.loser === null ? 'draws' : g.loser === 0 ? 'losses' : 'wins' } : null
}
function validateGame(g, c, rules) {
  const available = new Set(cards(c.deck))
  check(available.has(g.trumpCard) && g.trump === suit(g.trumpCard))
  check(g.cfg.rules === rules && g.cfg.deck === c.deck && g.hands.length === c.players)
  const all = [
    ...g.hands.flat(),
    ...g.deck,
    ...g.discard,
    ...g.table.flatMap((p) => (p.b ? [p.a, p.b] : [p.a])),
  ]
  check(all.every((card) => available.delete(card)) && !available.size, 'Нарушен состав колоды')
  check(g.known.length === c.players && g.known.every((h, i) => h.every((card) => g.hands[i].includes(card))))
  for (const seat of [g.a, g.d, g.turn, ...g.out, ...g.passed]) integer(seat, 0, c.players - 1)
  check(g.a !== g.d && g.table.length <= integer(g.limit, 1, 6))
  check(Array.isArray(g.log) && g.log.every((line) => typeof line === 'string'))
  check(g.done ? g.phase === 'end' : ['lead', 'defend', 'throw'].includes(g.phase) && legal(g).length)
}
function build(rules) {
  return {
    id: rules === 'throw' ? 'throw-in' : 'transfer',
    name: rules === 'throw' ? 'Подкидной' : 'Переводной',
    fields,
    init(config) {
      const game = start(configFor(config, rules))
      return { game, config, hand: 1, history: game.log, undo: [] }
    },
    isUndo: (before, after) =>
      before.undo.length === after.undo.length + 1 &&
      JSON.stringify(before.undo.at(-1)) === JSON.stringify(after.game),
    act(s, action) {
      if (action.type === 'undo') {
        check(s.undo.length)
        s.game = s.undo.pop()
      } else {
        const previous = s.game.turn === 0 ? clone(s.game) : null
        step(s.game, action)
        if (previous) {
          s.undo.push(previous)
          if (s.undo.length > 50) s.undo.shift()
        }
      }
      s.result = outcome(s.game)
      s.history = s.game.log
    },
    auto: (s) =>
      s.game.done || s.game.turn === 0
        ? null
        : {
            url: new URL('./worker.js', import.meta.url),
            input: { view: view(s.game), level: s.config.level.toLowerCase() },
          },
    validate(s) {
      validateGame(s.game, s.config, rules)
      check(s.result?.outcome === outcome(s.game)?.outcome && Array.isArray(s.undo))
    },
    help: (c) => [
      'Избавьтесь от карт. В колоде ' +
        c.deck +
        ' карт, от ' +
        (15 - c.deck / 4) +
        ' до туза. У каждого из ' +
        c.players +
        ' игроков по шесть карт. Нижняя карта задаёт козырь. Первым ходит обладатель младшего козыря, при отсутствии козырей — первый игрок.',
      'Выберите одну или несколько карт одного достоинства. Защитник кроет каждую старшей картой той же масти или козырем против некозырной. Можно выбрать предложенный групповой отбой.',
      ...(rules === 'transfer'
        ? [
            'До первого отбоя можно перевести атаку одной или несколькими картами того же достоинства, если у следующего игрока достаточно карт.',
          ]
        : []),
      'Подкидывают по достоинствам на столе, в том числе после объявления взятия. Не больше шести атак и числа карт защитника. После отбоя ходит защитник, после взятия — следующий за ним. Добор до шести начинается с атакующего, защитник последний.',
      c.players === 2 && c.finish === 'first'
        ? 'После исчерпания колоды первый без карт сразу побеждает.'
        : 'После исчерпания колоды последний с картами проигрывает. Если после розыгрыша карты закончились у всех, это ничья.',
    ],
  }
}
export const modes = ['throw', 'transfer'].map(build)
