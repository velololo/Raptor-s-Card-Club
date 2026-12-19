import { Registry } from './core/registry.mjs'
import { Storage } from './core/storage.mjs'
import { Scheduler } from './core/scheduler.mjs'
import { cleanTheme } from './core/themes.mjs'
import { durak } from './games/durak/ui.js'
import { migrate } from './games/durak/migration.mjs'
import { poker } from './games/poker/ui.js'
import { twentyOne } from './games/twenty-one/ui.js'
import { button, esc, log } from './ui/components.js'
import { lobby, setup, stats, help, picker, familyPicker } from './ui/lobby.js'
import { settings, applyTheme, changed, themeDefault, download } from './ui/settings.js'

export const registry = new Registry().add(durak).add(poker).add(twentyOne)

export function createClub() {
  const host = document.createElement('div')
  host.id = 'rcc-host'
  const root = host.attachShadow({ mode: 'open' })
  root.innerHTML = `<link rel="stylesheet" href="${new URL('./ui/club.css', import.meta.url).href}">
    <dialog aria-label="Raptor's Card Club"><header></header><aside role="alert" hidden></aside><main></main></dialog>`
  root
    .querySelector('link')
    .addEventListener('error', () => console.error('[RaptorCardClub] Не удалось загрузить ui/club.css'))
  const $ = (q) => root.querySelector(q)
  const dialog = $('dialog'),
    main = $('main'),
    scheduler = new Scheduler()
  if (typeof dialog.showModal !== 'function') throw Error('Браузер не поддерживает dialog.showModal()')
  document.body.append(host)
  let returnFocus
  let store,
    theme,
    page,
    mode,
    config,
    row,
    selected = [],
    preferences
  const warn = (message) => {
    $('aside').textContent = message
    $('aside').hidden = !message
  }
  function load(m) {
    try {
      return store.load(m)
    } catch (e) {
      return { error: e.message }
    }
  }
  function saveTheme(t) {
    store.write('theme', t)
    theme = t
    render()
  }
  function closeTable() {
    scheduler.cancel()
    if (page === 'table') mode.close()
    selected = []
    page = null
  }
  function familyMode(id) {
    let saved
    try {
      saved = store.read('family.' + id, {})
    } catch {
      saved = {}
    }
    const f = registry.families.get(id)
    return id + '.' + (f.modes.find((x) => x.id === saved.mode) ?? f.modes[0]).id
  }
  function go(next, key) {
    closeTable()
    warn('')
    if (key) {
      mode = registry.get(key)
      row = load(mode)
      if (row.error && next !== 'repair') next = 'repair'
      try {
        config = mode.settings(store.read('settings.' + key, {}))
      } catch {
        config = mode.settings({})
        warn('Настройки режима повреждены. Выбраны стандартные значения.')
      }
    }
    page = next
    if (page === 'table') mode.open()
    main.scrollTop = 0
    render()
    if (page === 'table') schedule()
  }
  function render() {
    applyTheme(dialog, theme)
    const home = page === 'home'
    const title = {
      home: 'THE RAPTOR CONSPIRACY',
      theme: 'Оформление',
      stats: 'Статистика',
      setup: 'Настройка партии',
      help: 'Правила игр',
      repair: 'Восстановление',
      table: mode?.name,
    }[page]
    $('header').innerHTML =
      `${home ? '<span class="mark">♠</span>' : button('‹ Клуб', 'home')}<strong>${esc(title)}</strong>${button('×', 'close', '', 'close')}`
    $('.close').setAttribute('aria-label', 'Закрыть')
    const scroll = main.scrollTop
    const opened = [...main.querySelectorAll('details')].map((d) => d.open)
    main.className = page
    if (home) main.innerHTML = lobby(registry, load)
    if (page === 'setup') main.innerHTML = setup(registry, mode, config, row)
    if (page === 'theme') main.innerHTML = settings(theme)
    if (page === 'repair')
      main.innerHTML = `<p>${esc(row.error)}</p>${button('Удалить повреждённое сохранение', 'remove-save', mode.key)}`
    if (page === 'help' || page === 'stats')
      main.innerHTML = `<div class="form">${familyPicker(registry, mode) + picker(registry, mode)}</div>${page === 'help' ? help(mode, config) : stats(mode, row, store.read('legacyStats', null))}`
    if (page === 'table') {
      const s = row.state
      main.innerHTML =
        mode.family.table(s, mode, selected) +
        `<p class="last" aria-live="polite">${esc(s.history.at(-1))}</p>${log(s)}<details><summary>Правила</summary>${help(mode, s.config)}</details>
        <nav>${button('Настроить игру', 'setup', mode.key)}</nav>`
      main.querySelectorAll('details').forEach((d, i) => (d.open = !!opened[i]))
    }
    main.scrollTop = scroll
  }
  function schedule() {
    const s = row.state
    const job = mode.auto(s)
    if (!job) return
    const failed = () => {
      warn('Не удалось выполнить ход соперника. Можно повторить ход.')
      main.insertAdjacentHTML('beforeend', button('Повторить', 'retry'))
    }
    scheduler.defer(
      s.config.delay,
      (action) => {
        try {
          play(action ?? job.action)
        } catch (e) {
          failed()
          warn(e.message)
        }
      },
      job.url ? job : null,
      failed,
    )
  }
  function play(action) {
    const state = structuredClone(row.state)
    mode.act(state, action)
    row = store.commit(mode, row, state)
    if (row.state.undo?.length < state.undo?.length)
      warn('Недостаточно места. Партия сохранена с сокращённой историей отмены.')
    scheduler.cancel()
    selected = []
    render()
    schedule()
  }
  function preferencesFor(m) {
    store.write('family.' + m.family.id, { mode: m.id })
    preferences = { last: m.key }
    store.write('club', preferences)
  }
  function click(act, v) {
    warn('')
    switch (act) {
      case 'close':
        closeTable()
        dialog.close()
        return
      case 'home':
      case 'theme':
        return go(act)
      case 'help':
      case 'stats':
        return go(act, preferences.last)
      case 'family':
        return go('setup', familyMode(v))
      case 'setup':
      case 'repair':
        return go(act, v)
      case 'resume':
        preferencesFor(registry.get(v))
        return go('table', v)
      case 'start': {
        if (row.state && !confirm('Заменить сохранение «' + mode.name + '» новой партией?')) return
        const state = mode.create(config)
        preferencesFor(mode)
        store.write('settings.' + mode.key, state.config)
        store.commit(mode, row, state)
        return go('table', mode.key)
      }
      case 'select':
        selected = selected.includes(v) ? selected.filter((c) => c !== v) : [...selected, v]
        return render()
      case 'clear':
        selected = []
        return render()
      case 'move': {
        if (v !== 'undo' && mode.auto(row.state)) return
        const input = $('#amount')
        const action = mode.family.move(row.state, v, input?.valueAsNumber)
        return play(action)
      }
      case 'retry':
        return go('table', mode.key)
      case 'reset':
        if (confirm('Сбросить статистику режима «' + mode.name + '»?')) {
          row = store.commit(mode, row, row.state, true)
          render()
        }
        return
      case 'remove-save':
        if (
          load(mode).error &&
          confirm('Удалить повреждённые данные режима вместе со статистикой и балансом?')
        ) {
          store.removeDamaged(v)
          go('home')
        }
        return
      case 'export':
        return download(theme)
      case 'default':
        return saveTheme(themeDefault)
      case 'remove':
        return saveTheme({ ...theme, [v]: '' })
    }
  }
  root.addEventListener('click', (event) => {
    const b = event.target.closest('button[data-act]')
    if (!b) return
    try {
      click(b.dataset.act, b.dataset.value)
    } catch (e) {
      warn(e.message)
    }
  })
  root.addEventListener('change', async (event) => {
    const input = event.target,
      k = input.dataset.key
    if (!k) return
    try {
      if (page === 'theme') {
        const updated = await changed(theme, input)
        if (page === 'theme' && dialog.open) saveTheme(updated)
      } else if (k === 'family' || k === 'mode') {
        const key = k === 'family' ? familyMode(input.value) : input.value
        if (page === 'setup') preferencesFor(registry.get(key))
        go(page, key)
      } else if (page === 'setup') {
        const field = mode.fields.find((f) => f.key === k)
        config[k] = field.text || typeof field.initial === 'string' ? input.value : Number(input.value)
        if (field.options) render()
      }
    } catch (e) {
      warn(e.message)
    }
  })
  dialog.addEventListener('cancel', closeTable)
  dialog.addEventListener('keydown', (e) => e.stopPropagation())
  dialog.addEventListener('close', () => {
    if (dialog.open) return
    closeTable()
    returnFocus?.focus()
    returnFocus = null
  })
  function open(trigger) {
    if (dialog.open) return
    returnFocus = trigger
    store = new Storage(localStorage)
    const warnings = migrate(store, registry)
    try {
      theme = cleanTheme(store.read('theme', themeDefault))
    } catch {
      theme = themeDefault
      warnings.push('Тема повреждена, применена классическая.')
    }
    try {
      preferences = store.read('club', {})
    } catch {
      preferences = {}
    }
    if (!registry.modes.has(preferences.last)) preferences.last = registry.modes.keys().next().value
    go('home')
    warn(warnings.join(' '))
    dialog.showModal()
  }
  function dispose() {
    closeTable()
    dialog.close()
    host.remove()
  }
  return { open, dispose }
}
