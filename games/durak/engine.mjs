import { suits, deck, durakId, shuffle } from '../../core/cards.mjs'
export { suits, shuffle }
export const rank = (c) => Number(c.slice(0, -1)),
  suit = (c) => c.slice(-1)
export const label = (c) => (({ 11: 'В', 12: 'Д', 13: 'К', 14: 'Т' })[rank(c)] || rank(c)) + suit(c)
export const clone = (x) => JSON.parse(JSON.stringify(x))
export const cards = (n) => deck(Number(n)).map(durakId)
export const beats = (a, b, t) => (suit(a) === suit(b) ? rank(a) > rank(b) : suit(a) === t)
export function start(cfg, rng = Math.random) {
  const n = Number(cfg.players),
    size = Number(cfg.deck)
  if (![2, 3, 4].includes(n) || ![24, 36, 52].includes(size)) throw Error('Настройки колоды')
  let deck = shuffle(cards(size), rng),
    trumpCard = deck.at(-1),
    hands = Array.from({ length: n }, () => [])
  for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) hands[i].push(deck.shift())
  let trump = suit(trumpCard),
    a = 0,
    best = 99
  hands.forEach((h, i) =>
    h.forEach((c) => {
      if (suit(c) === trump && rank(c) < best) {
        best = rank(c)
        a = i
      }
    }),
  )
  let g = {
    cfg: clone(cfg),
    hands,
    deck,
    trump,
    trumpCard,
    discard: [],
    table: [],
    out: [],
    known: hands.map(() => []),
    log: [],
    round: 1,
    a,
    d: (a + 1) % n,
    phase: 'lead',
    turn: a,
    limit: 6,
    passed: [],
    taking: false,
    done: false,
    loser: null,
  }
  if (!deck.length) g.known[n - 1].push(trumpCard)
  note(g, `Начало: козырь ${label(trumpCard)}, ходит ${name(g, a)}`)
  return g
}
export const name = (g, i) => g.cfg.names?.[i] || (i === 0 ? 'Ты' : `Игрок ${i + 1}`)
const note = (g, s) => {
  g.log.push(s)
  if (g.log.length > 500) g.log.splice(0, g.log.length - 500)
}
const active = (g, i) => !g.out.includes(i)
function next(g, i, skip = -1) {
  for (let k = 1; k <= g.hands.length; k++) {
    let j = (i + k) % g.hands.length
    if (active(g, j) && j !== skip) return j
  }
  return -1
}
function remove(g, i, c) {
  g.hands[i].splice(g.hands[i].indexOf(c), 1)
  g.known[i] = g.known[i].filter((x) => x !== c)
}
function order(g) {
  let a = []
  for (let k = 0; k < g.hands.length; k++) {
    let i = (g.a + k) % g.hands.length
    if (active(g, i) && i !== g.d) a.push(i)
  }
  return a
}
function eligible(g, i) {
  return (
    g.hands[i].length &&
    g.table.length < g.limit &&
    g.hands[i].some((c) => g.table.some((p) => rank(p.a) === rank(c) || (p.b && rank(p.b) === rank(c))))
  )
}
function offer(g, reset = false) {
  if (reset) g.passed = []
  let i = order(g).find((i) => !g.passed.includes(i) && eligible(g, i))
  if (i === undefined) {
    if (g.taking) finish(g, true)
    else if (g.table.some((p) => !p.b)) {
      g.phase = 'defend'
      g.turn = g.d
    } else finish(g, false)
    return
  }
  g.phase = 'throw'
  g.turn = i
}
function endFirst(g, i) {
  if (g.cfg.finish === 'first' && g.hands.length === 2 && !g.deck.length && !g.hands[i].length) {
    g.done = true
    g.loser = 1 - i
    g.out = [i]
    g.phase = 'end'
    note(g, `${name(g, i)} — победа!`)
    return true
  }
  return false
}
function finish(g, take) {
  let oldD = g.d,
    all = g.table.flatMap((p) => (p.b ? [p.a, p.b] : [p.a]))
  if (take) {
    g.hands[oldD].push(...all)
    g.known[oldD] = [...new Set([...g.known[oldD], ...all])]
    note(g, `${name(g, oldD)} берёт ${all.map(label).join(' ')}`)
  } else {
    g.discard.push(...all)
    note(g, 'Бито: ' + all.map(label).join(' '))
  }
  g.table = []
  for (let i of [...order(g), oldD]) {
    let got = 0
    while (g.hands[i].length < 6 && g.deck.length) {
      let c = g.deck.shift()
      g.hands[i].push(c)
      if (c === g.trumpCard) g.known[i].push(c)
      got++
    }
    if (got) note(g, `${name(g, i)} добирает ${got}`)
  }
  if (!g.deck.length) {
    for (let i = 0; i < g.hands.length; i++) if (!g.hands[i].length && !g.out.includes(i)) g.out.push(i)
    let left = g.hands.map((_, i) => i).filter((i) => active(g, i))
    if (left.length <= 1) {
      g.done = true
      g.loser = left[0] ?? null
      g.phase = 'end'
      note(g, left.length ? `Дурак: ${name(g, left[0])}` : 'Ничья — у всех закончились карты')
      return
    }
  }
  g.a = !take && active(g, oldD) ? oldD : next(g, oldD)
  g.d = next(g, g.a)
  g.turn = g.a
  g.limit = Math.min(6, g.hands[g.d].length)
  g.phase = 'lead'
  g.taking = false
  g.passed = []
  g.round++
  note(g, `Раунд ${g.round}: ${name(g, g.a)} → ${name(g, g.d)}`)
}
export const moveCards = (m) => (m.pairs ? m.pairs.map((p) => p.c) : (m.cs ?? (m.c ? [m.c] : [])))
// Maximum bipartite matching. Each card and table target may be used once.
// Offer a few deterministic alternatives rather than factorially many assignments.
function coverBatches(g, h) {
  const targets = g.table.map((p, j) => (p.b ? -1 : j)).filter((j) => j >= 0)
  if (targets.length < 2 || h.length < 2) return []
  const cheap = (a, b) => cost(a, g.trump) - cost(b, g.trump) || a.localeCompare(b)
  const high = (a, b) =>
    (suit(a) === g.trump) - (suit(b) === g.trump) || rank(b) - rank(a) || a.localeCompare(b)
  const orders = [h.slice().sort(cheap), h.slice().sort(high), h.slice().sort((a, b) => cheap(b, a))]
  const out = [],
    seen = new Set()
  for (const hs of orders)
    for (const ts of [targets, targets.slice().reverse()]) {
      const byTarget = new Map()
      function assign(c, visited) {
        for (const j of ts) {
          if (visited.has(j) || !beats(c, g.table[j].a, g.trump)) continue
          visited.add(j)
          if (!byTarget.has(j) || assign(byTarget.get(j), visited)) {
            byTarget.set(j, c)
            return true
          }
        }
        return false
      }
      for (const c of hs) {
        assign(c, new Set())
        if (byTarget.size === targets.length) break
      }
      if (byTarget.size < 2) continue
      const m = {
        type: 'cover',
        pairs: [...byTarget].sort((a, b) => a[0] - b[0]).map(([j, c]) => ({ j, c })),
      }
      const k = key(m)
      if (!seen.has(k)) {
        seen.add(k)
        out.push(m)
      }
    }
  return out
}
export const coverPairs = (m) => m.pairs ?? [{ j: m.j, c: m.c }]
export function coverText(g, m) {
  return coverPairs(m)
    .map((p) => label(p.c) + ' на ' + label(g.table[p.j].a))
    .join(', ')
}
function batches(type, hand, limit) {
  const groups = new Map(),
    out = []
  if (limit < 1) return out
  for (const c of hand) {
    const r = rank(c)
    if (!groups.has(r)) groups.set(r, [])
    groups.get(r).push(c)
  }
  for (const group of groups.values()) {
    for (let mask = 1; mask < 1 << group.length; mask++) {
      const cs = group.filter((_, j) => mask & (1 << j))
      if (cs.length <= limit) out.push(cs.length === 1 ? { type, c: cs[0] } : { type, cs })
    }
  }
  return out
}
export function legal(g) {
  if (g.done) return []
  let i = g.turn,
    h = g.hands[i]
  if (g.phase === 'lead') return batches('attack', h, Math.min(g.limit, g.hands[g.d].length))
  if (g.phase === 'throw')
    return [
      ...batches(
        'throw',
        h.filter((c) => g.table.some((p) => rank(p.a) === rank(c) || (p.b && rank(p.b) === rank(c)))),
        g.limit - g.table.length,
      ),
      { type: 'pass' },
    ]
  let a = []
  g.table.forEach((p, j) => {
    if (!p.b) h.filter((c) => beats(c, p.a, g.trump)).forEach((c) => a.push({ type: 'cover', c, j }))
  })
  if (
    g.cfg.rules === 'transfer' &&
    g.table.length &&
    g.table.every((p) => !p.b && rank(p.a) === rank(g.table[0].a))
  ) {
    let d = next(g, i)
    if (d !== i)
      a.push(
        ...batches(
          'transfer',
          h.filter((c) => rank(c) === rank(g.table[0].a)),
          Math.min(6, g.hands[d].length) - g.table.length,
        ),
      )
  }
  a.push(...coverBatches(g, h), { type: 'take' })
  return a
}
export const key = (a) =>
  a.pairs
    ? `${a.type}:pairs:${a.pairs
        .slice()
        .sort((x, y) => x.j - y.j)
        .map((p) => p.j + '=' + p.c)
        .join(',')}`
    : `${a.type}:${moveCards(a).slice().sort().join(',')}:${a.j ?? ''}`
function validCover(g, m) {
  if (
    g.done ||
    g.phase !== 'defend' ||
    m?.type !== 'cover' ||
    !Array.isArray(m.pairs) ||
    m.pairs.length < 2 ||
    m.pairs.length > 6
  )
    return false
  const ps = m.pairs
  return (
    ps.every(
      (p) =>
        p &&
        Number.isInteger(p.j) &&
        g.table[p.j] &&
        !g.table[p.j].b &&
        g.hands[g.turn].includes(p.c) &&
        beats(p.c, g.table[p.j].a, g.trump),
    ) &&
    new Set(ps.map((p) => p.j)).size === ps.length &&
    new Set(ps.map((p) => p.c)).size === ps.length
  )
}
function resolveMove(g, m) {
  if (g.done || !m || typeof m !== 'object') return null
  const h = g.hands[g.turn],
    type = m.type
  if (type === 'cover') {
    if (g.phase !== 'defend') return null
    if (m.pairs) return validCover(g, m) ? { type, pairs: m.pairs.map((p) => ({ j: p.j, c: p.c })) } : null
    return Number.isInteger(m.j) &&
      g.table[m.j] &&
      !g.table[m.j].b &&
      h.includes(m.c) &&
      beats(m.c, g.table[m.j].a, g.trump)
      ? { type, j: m.j, c: m.c }
      : null
  }
  if (type === 'take') return g.phase === 'defend' ? { type } : null
  if (type === 'pass') return g.phase === 'throw' ? { type } : null
  if (!['attack', 'throw', 'transfer'].includes(type)) return null
  if (m.pairs) return null
  const cs = m.cs ?? (m.c ? [m.c] : [])
  if (
    !Array.isArray(cs) ||
    cs.length < 1 ||
    cs.length > 4 ||
    new Set(cs).size !== cs.length ||
    cs.some((c) => !h.includes(c) || rank(c) !== rank(cs[0]))
  )
    return null
  let cap = 0
  if (type === 'attack' && g.phase === 'lead') cap = Math.min(g.limit, g.hands[g.d].length)
  if (
    type === 'throw' &&
    g.phase === 'throw' &&
    g.table.some((p) => rank(p.a) === rank(cs[0]) || (p.b && rank(p.b) === rank(cs[0])))
  )
    cap = g.limit - g.table.length
  if (
    type === 'transfer' &&
    g.phase === 'defend' &&
    g.cfg.rules === 'transfer' &&
    g.table.length &&
    g.table.every((p) => !p.b && rank(p.a) === rank(g.table[0].a)) &&
    rank(cs[0]) === rank(g.table[0].a)
  ) {
    const d = next(g, g.turn)
    if (d !== g.turn && d >= 0) cap = Math.min(6, g.hands[d].length) - g.table.length
  }
  return cs.length <= cap
    ? cs.length === 1
      ? { type, c: cs[0] }
      : { type, cs: h.filter((c) => cs.includes(c)) }
    : null
}
export function step(g, m) {
  m = resolveMove(g, m)
  if (!m) throw Error('Недопустимый ход')
  let i = g.turn,
    cs = moveCards(m)
  for (const c of cs) remove(g, i, c)
  const verbs = {
    attack: 'ходит',
    throw: 'подкидывает',
    cover: 'отбивает',
    transfer: 'переводит',
    take: 'объявляет взятие',
    pass: 'пас',
  }
  note(
    g,
    `${name(g, i)}: ${verbs[m.type]}${m.type === 'cover' ? ' ' + coverText(g, m) : cs.length ? ' ' + cs.map(label).join(' ') : ''}`,
  )
  if (m.type === 'attack' || m.type === 'throw') {
    g.table.push(...cs.map((c) => ({ a: c, b: null })))
    if (endFirst(g, i)) return g
    if (g.taking) offer(g, true)
    else {
      g.phase = 'defend'
      g.turn = g.d
    }
  } else if (m.type === 'cover') {
    for (const p of coverPairs(m)) g.table[p.j].b = p.c
    if (endFirst(g, i)) return g
    if (g.table.some((p) => !p.b)) {
      g.phase = 'defend'
      g.turn = g.d
    } else offer(g, true)
  } else if (m.type === 'transfer') {
    g.table.push(...cs.map((c) => ({ a: c, b: null })))
    g.a = i
    g.d = next(g, i)
    g.limit = Math.min(6, g.hands[g.d].length)
    if (endFirst(g, i)) return g
    g.turn = g.d
    g.passed = []
  } else if (m.type === 'take') {
    g.taking = true
    offer(g, true)
  } else if (m.type === 'pass') {
    g.passed.push(i)
    offer(g)
  }
  return g
}
export function view(g, i = g.turn) {
  return {
    cfg: clone(g.cfg),
    hand: g.hands[i].slice(),
    counts: g.hands.map((h) => h.length),
    known: clone(g.known),
    trump: g.trump,
    trumpCard: g.trumpCard,
    deckCount: g.deck.length,
    discard: g.discard.slice(),
    table: clone(g.table),
    out: g.out.slice(),
    a: g.a,
    d: g.d,
    turn: i,
    phase: g.phase,
    limit: g.limit,
    passed: g.passed.slice(),
    taking: g.taking,
    round: g.round,
    actions: legal(g),
  }
}
function cost(c, t) {
  return rank(c) + (suit(c) === t ? 22 : 0)
}
export function heuristic(v, level = 'normal', rng = Math.random) {
  let moves = v.actions
  if (level === 'easy') return moves[Math.floor(rng() * moves.length)]
  let counts = {}
  v.hand.forEach((c) => (counts[rank(c)] = (counts[rank(c)] || 0) + 1))
  let left = v.counts[v.d],
    end = v.deckCount === 0
  function value(m) {
    let cs = moveCards(m),
      c = cs[0],
      k = cs.length ? cs.reduce((sum, c) => sum + cost(c, v.trump), 0) / cs.length : 0,
      bonus = (cs.length - 1) * (end ? 9 : 4)
    if (m.type === 'cover')
      return (
        55 -
        k +
        (end ? 8 : 0) +
        bonus +
        (cs.length > 1 && cs.length === v.table.filter((p) => !p.b).length ? 5 : 0)
      )
    if (m.type === 'transfer') return 53 - k + (end ? 9 : 0) + bonus
    if (m.type === 'take') return v.table.length === 1 && !end ? 19 : 2
    if (m.type === 'pass') return end ? 3 : 20
    if (m.type === 'attack' || m.type === 'throw') {
      let x = 42 - k + (counts[rank(c)] - 1) * 3
      x += bonus
      if (end) x += cs.some((c) => suit(c) === v.trump) ? 5 : 0
      if (v.taking) x += 35
      if (m.type === 'throw' && !end && cs.some((c) => suit(c) === v.trump) && !v.taking) x -= 18
      if (left === 1 && end) x += 10
      return x
    }
    return 0
  }
  let best = moves[0],
    bestValue = -Infinity
  for (const m of moves) {
    const v = value(m)
    if (v > bestValue) {
      best = m
      bestValue = v
    }
  }
  return best
}
export function sample(v, rng) {
  let hs = v.counts.map((_, i) => (i === v.turn ? v.hand.slice() : v.known[i].slice()))
  let reserved = new Set([...hs.flat(), ...v.discard, ...v.table.flatMap((p) => (p.b ? [p.a, p.b] : [p.a]))])
  let bottom = v.deckCount ? v.trumpCard : null
  if (bottom) reserved.add(bottom)
  let pool = shuffle(
    cards(Number(v.cfg.deck)).filter((c) => !reserved.has(c)),
    rng,
  )
  for (let i = 0; i < hs.length; i++) while (hs[i].length < v.counts[i]) hs[i].push(pool.shift())
  let deck = pool
  if (bottom) deck.push(bottom)
  if (deck.length !== v.deckCount || hs.flat().some((c) => !c)) throw Error('sample')
  return {
    cfg: clone(v.cfg),
    hands: hs,
    deck,
    trump: v.trump,
    trumpCard: v.trumpCard,
    discard: v.discard.slice(),
    table: clone(v.table),
    out: v.out.slice(),
    known: clone(v.known),
    log: [],
    round: v.round,
    a: v.a,
    d: v.d,
    turn: v.turn,
    phase: v.phase,
    limit: v.limit,
    passed: v.passed.slice(),
    taking: v.taking,
    done: false,
    loser: null,
  }
}
export function choose(v, level = 'normal', rng = Math.random) {
  if (!['hard', 'expert'].includes(level) || v.actions.length < 2) return heuristic(v, level, rng)
  let trials = level === 'expert' ? 24 : 8,
    base = heuristic(v, 'normal', rng),
    scores = v.actions.map(() => 0)
  try {
    for (let k = 0; k < trials; k++) {
      let s = sample(v, rng)
      for (let j = 0; j < v.actions.length; j++) {
        let g = clone(s)
        step(g, v.actions[j])
        for (let z = 0; z < 65 && !g.done; z++) step(g, heuristic(view(g), 'normal', rng))
        let i = v.turn
        scores[j] += g.done
          ? g.loser === i
            ? -1
            : g.loser === null
              ? 0.35
              : 1
          : g.out.includes(i)
            ? 1
            : Math.max(
                -0.8,
                Math.min(
                  0.8,
                  (g.hands.reduce((a, h) => a + h.length, 0) / g.hands.length - g.hands[i].length) / 8,
                ),
              )
      }
    }
    return v.actions
      .map((m, j) => [m, scores[j] + (key(m) === key(base) ? 0.03 : 0)])
      .sort((a, b) => b[1] - a[1])[0][0]
  } catch {
    return base
  }
}
