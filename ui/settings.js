import { button, hand, select } from './components.js'
import { presets, themeDefault, cleanTheme, readThemeImage } from '../core/themes.mjs'
const colors = { panel: 'Панели', table: 'Стол', accent: 'Акцент', text: 'Текст', button: 'Кнопки' }
export function settings(t) {
  return `<div class="felt preview">${hand([null, 4, 23, 51, null])}</div>
    <div class="form">
    ${select('preset', 'Тема', [...Object.keys(presets), 'custom'], t.preset, ['Классика', 'Готика', 'Бордо', 'Графит', 'Винтаж', 'Своя'])}
    ${select('face', 'Лицевая сторона', ['classic', 'dark', 'vintage'], t.face, ['Классика', 'Тёмная', 'Винтаж'])}
    ${select('back', 'Рубашка', ['ornament', 'cross', 'moon', 'suit'], t.back, ['Орнамент', 'Сетка', 'Луна', 'Масть'])}
    <label>Непрозрачность · ${t.opacity}%<input type="range" min="20" max="100" step="5" data-key="opacity" value="${t.opacity}"></label>
    </div><div class="row swatches">
    ${Object.keys(colors)
      .map((k) => `<label>${colors[k]}<input data-key="${k}" type="color" value="${t[k]}"></label>`)
      .join('')}</div>
    <div class="form">${['bg', 'backImage'].map((k, i) => `<div><label>${i ? 'Изображение рубашки' : 'Изображение фона'}<input type="file" accept="image/png,image/jpeg,image/webp" data-key="${k}"></label>${t[k] ? button('Убрать', 'remove', k) : ''}</div>`).join('')}</div>
    <nav><label class="file">Импорт темы<input type="file" data-key="import" accept=".json"></label>${button('Экспорт темы', 'export') + button('По умолчанию', 'default')}</nav>`
}
export function applyTheme(el, t) {
  for (const k of Object.keys(colors)) el.style.setProperty('--' + k, t[k])
  for (const k of ['bg', 'backImage']) el.style.setProperty('--' + k, t[k] ? 'url("' + t[k] + '")' : 'none')
  el.style.setProperty('--opacity', t.opacity + '%')
  el.dataset.face = t.face
  el.dataset.back = t.back
  el.dataset.image = String(!!t.backImage)
}
export async function changed(t, input) {
  const { key } = input.dataset
  const file = input.files?.[0]
  if (key === 'import') {
    if (!file || file.size > 3000000) throw Error('Выберите JSON до 3 МБ')
    const data = JSON.parse(await file.text())
    if (!data?.panel) throw Error('Неизвестный формат темы')
    return cleanTheme(data)
  }
  if (file) return { ...t, [key]: await readThemeImage(file, key) }
  if (key === 'preset' && presets[input.value]) return { ...t, ...presets[input.value], preset: input.value }
  return cleanTheme({ ...t, [key]: input.value, ...(key in colors ? { preset: 'custom' } : {}) })
}
export function download(t) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(t, null, 2)], { type: 'application/json' }))
  a.download = 'raptors-theme.json'
  a.click()
  URL.revokeObjectURL(a.href)
}
export { themeDefault }
