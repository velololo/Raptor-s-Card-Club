import { button, esc, fields, select, money } from './components.js'
export function modesOf(family, registry) {
  return family.modes.map((m) => registry.get(family.id + '.' + m.id))
}
function illustration(family) {
  return `<span class="art" aria-hidden="true"><i></i>${family.art.map((v, i) => `<span class="print ${['♥', '♦'].includes(v.at(-1)) ? 'red' : ''}" style="--n:${i - (family.art.length - 1) / 2}"><small>${esc(v)}</small><b>${esc(v.at(-1))}</b><small>${esc(v)}</small></span>`).join('')}${family.id === 'poker' ? '<em>♦</em><em>♣</em>' : ''}</span>`
}
export function lobby(registry, load) {
  return `<section class="hero"><div class="ornament">♦　♠　♦</div>
    <h1>Raptor’s Card Club</h1><p>Выберите игру</p></section>
    <div class="families">${Array.from(registry.families.values(), (f) => {
      const modes = modesOf(f, registry)
      return `<section class="family"><button class="family-open" data-act="family" data-value="${f.id}">
      ${illustration(f)}<span class="caption"><strong>${esc(f.name)} <span>›</span></strong>
      <span class="modes">${modes.map((m) => esc(m.name)).join(' · ')}</span>
      <span class="desc">${esc(f.description)}</span></span></button>
      ${modes
        .map((m) => {
          const row = load(m)
          if (row.error) return button('Повреждённые данные · ' + m.name, 'repair', m.key)
          return row.state
            ? button((row.state.result ? 'Итог' : 'Продолжить') + ' · ' + m.name, 'resume', m.key)
            : ''
        })
        .join('')}</section>`
    }).join('')}</div>
    <nav>${button('Оформление', 'theme') + button('Статистика', 'stats') + button('Правила игр', 'help')}</nav>`
}
export const picker = (registry, m) =>
  select(
    'mode',
    'Режим',
    modesOf(m.family, registry).map((t) => t.key),
    m.key,
    m.family.modes.map((t) => t.name),
  )
export const familyPicker = (registry, m) =>
  select(
    'family',
    'Игра',
    [...registry.families.keys()],
    m.family.id,
    [...registry.families.values()].map((f) => f.name),
  )
export function help(m, config) {
  return `<section class="help"><h2>${esc(m.name)}</h2>${m
    .help(config)
    .map((t) => `<p>${esc(t)}</p>`)
    .join('')}</section>`
}
export function setup(registry, m, c, row) {
  return `<div class="split"><div><h2>${esc(m.family.name)}</h2>
    <div class="form">${picker(registry, m)}${fields(m, c)}</div>
    <div class="actions">${row.state ? button('Продолжить', 'resume', m.key) : ''}${button('Новая партия', 'start', '', 'primary')}</div>
    ${m.balance ? `<p class="muted">${row.balance !== null ? 'На столе ' + money(row.balance) + '. ' : ''}Новая партия начинает игру с указанным запасом. Фишки бесплатны и не имеют денежной стоимости.</p>` : ''}</div>
    ${help(m, c)}</div>`
}
export function stats(m, row, legacy) {
  const x = row.stats
  const lines = [
    ['Завершено', x.played],
    ['Победы', x.wins],
    ['Поражения', x.losses],
    ['Ничьи', x.draws],
    ['Процент побед', x.played ? ((100 * x.wins) / x.played).toFixed(1) + '%' : '—'],
    ['Серия побед', x.streak],
    ['Лучшая серия', x.longest],
    ...(m.balance
      ? [
          ['Выиграно фишек', money(x.won)],
          ['Проиграно фишек', money(x.lost)],
          ['Лучшая комбинация', x.best?.label ?? '—'],
        ]
      : []),
  ]
  return `<dl>${lines.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${button('Сбросить статистику режима', 'reset')}
    ${legacy && m.family.id === 'durak' ? `<p>Архив v0.2.8 · все режимы<br>Победы ${legacy.win} · поражения ${legacy.loss} · ничьи ${legacy.draw}</p>` : ''}`
}
