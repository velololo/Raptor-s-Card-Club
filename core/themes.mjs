const presets = {
  classic: { panel: '#18231f', table: '#315a43', accent: '#c2a575', text: '#f3eee1', button: '#273a31' },
  gothic: { panel: '#201923', table: '#382738', accent: '#c5a779', text: '#f4e9d8', button: '#392c3a' },
  wine: { panel: '#29191c', table: '#592d36', accent: '#d9ad88', text: '#f8e9dd', button: '#472a32' },
  graphite: { panel: '#20232a', table: '#333a46', accent: '#a9b9d1', text: '#f0f2f7', button: '#343944' },
  vintage: { panel: '#e0d1b5', table: '#b5a180', accent: '#806041', text: '#30261d', button: '#c7b492' },
}
const themeDefault = {
  ...presets.classic,
  preset: 'classic',
  face: 'classic',
  back: 'ornament',
  opacity: 100,
  bg: '',
  backImage: '',
}
const imageOK = (x) =>
  typeof x === 'string' &&
  x.length <= 1400000 &&
  /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x)
function cleanTheme(t) {
  let r = { ...themeDefault }
  for (let k of ['panel', 'table', 'accent', 'text', 'button'])
    if (/^#[0-9a-f]{6}$/i.test(t?.[k])) r[k] = t[k]
  for (let [k, allowed] of Object.entries({
    preset: [...Object.keys(presets), 'custom'],
    face: ['classic', 'dark', 'vintage'],
    back: ['ornament', 'cross', 'moon', 'suit'],
  }))
    if (allowed.includes(t?.[k])) r[k] = t[k]
  if (Number.isFinite(Number(t?.opacity))) r.opacity = Math.max(20, Math.min(100, Number(t.opacity)))
  for (let k of ['bg', 'backImage']) if (imageOK(t?.[k])) r[k] = t[k]
  return r
}
async function readThemeImage(file, k) {
  if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 25000000)
    throw Error('Выбери PNG, JPG или WebP до 25 МБ')
  const img = await createImageBitmap(file)
  try {
    const max = k === 'bg' ? 1100 : 500,
      scale = Math.min(1, max / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.width * scale))
    canvas.height = Math.max(1, Math.round(img.height * scale))
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    const value = canvas.toDataURL('image/webp', 0.78)
    if (!imageOK(value)) throw Error('Изображение не удалось сжать')
    return value
  } finally {
    img.close()
  }
}
export { presets, themeDefault, cleanTheme, readThemeImage }
