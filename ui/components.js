import { rank, suit, cardId } from '../core/cards.mjs'
import { chips } from '../core/chips.mjs'
export const esc = (t) =>
  String(t ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const button = (title, act, value = '', cls = '') =>
  `<button type="button" class="${cls}" data-act="${act}" data-value="${esc(value)}">${esc(title)}</button>`
export function card(id, props = '') {
  if (id === null) return '<span class="card back" aria-label="Закрытая карта"></span>'
  const old = typeof id === 'string'
  const c = old ? cardId(id) : id
  const r = old ? { J: 'В', Q: 'Д', K: 'К', A: 'Т' }[rank(c)] || rank(c) : rank(c)
  const s = suit(c)
  const tag = props ? 'button' : 'span'
  return `<${tag} ${props} class="card ${['♥', '♦'].includes(s) ? 'red' : ''}" aria-label="${r + s}"><strong>${r + s}</strong><b>${s}</b><strong>${r + s}</strong></${tag}>`
}
export const hand = (ids) => `<div class="cards">${ids.map((c) => card(c)).join('')}</div>`
export const money = (n) => chips(n).toLocaleString('ru-RU')
export const number = (val, min, max) =>
  `<input type="number" step="1" min="${min}" max="${max}" inputmode="numeric" id="amount" value="${val}">`
export function select(key, label, values, current, names = values) {
  return `<label>${esc(label)}<select data-key="${key}">${values.map((v, i) => `<option value="${esc(v)}" ${v === current ? 'selected' : ''}>${esc(names[i])}</option>`).join('')}</select></label>`
}
export function fields(mode, c) {
  return mode.fields
    .filter((f) => !f.visible || f.visible(c))
    .map((f) =>
      f.options
        ? select(f.key, f.label, f.options, c[f.key], f.names)
        : `<label>${esc(f.label)}<input data-key="${f.key}" value="${esc(c[f.key])}" ${f.text ? 'maxlength="32"' : `type="number" min="${f.min}" max="${f.max}"`}></label>`,
    )
    .join('')
}
export function result(s) {
  if (!s.result) return ''
  const { outcome, net } = s.result
  return `<h2 class="outcome">${{ wins: 'Победа', draws: 'Ничья', losses: 'Поражение' }[outcome]} ${net ? (net > 0 ? '+' : '−') + money(Math.abs(net)) : ''}</h2>`
}
export function log(s) {
  return `<details id="history"><summary>История · ${s.history.length}</summary><ol reversed>${s.history
    .slice()
    .reverse()
    .map((t) => `<li>${esc(t)}</li>`)
    .join('')}</ol></details>`
}
