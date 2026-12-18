import { check, integer } from './cards.mjs'
export const difficulty = {
  key: 'level',
  label: 'Сложность',
  options: ['Easy', 'Normal', 'Hard', 'Expert'],
  initial: 'Normal',
}
export const speed = {
  key: 'delay',
  label: 'Темп соперников',
  options: [150, 650, 1400, 2400],
  names: ['Мгновенный', 'Быстрый', 'Обычный', 'Спокойный'],
  initial: 650,
}
export const stack = { key: 'stack', label: 'Стартовый запас', min: 10, max: 100000, initial: 1000 }
export function normalize(fields, input = {}) {
  return Object.fromEntries(
    fields.map((f) => {
      let v = input[f.key] ?? f.initial
      if (f.options) check(f.options.includes(v), 'Неизвестный параметр')
      else if (f.text) {
        check(typeof v === 'string' && v.length <= 32)
        v = v.trim() || f.initial
      } else integer(v, f.min, f.max)
      return [f.key, v]
    }),
  )
}
export class Registry {
  families = new Map()
  modes = new Map()
  add(family) {
    check(!this.families.has(family.id) && family.modes.length > 0)
    this.families.set(family.id, family)
    for (const mode of family.modes) {
      const key = family.id + '.' + mode.id
      check(!this.modes.has(key))
      const settings = (input) => normalize(mode.fields, input)
      const verify = (s) => {
        check(s?.key === key && s.version === 1 && Array.isArray(s.history), 'Несовместимая партия')
        const normalized = settings(s.config)
        check(Object.entries(normalized).every(([k, v]) => s.config[k] === v))
        mode.validate(s)
        return s
      }
      this.modes.set(key, {
        ...mode,
        key,
        family,
        settings,
        create(config, balance) {
          return verify({ ...mode.init(settings(config), balance), key, version: 1 })
        },
        serialize: (s) => JSON.stringify(verify(s)),
        restore: (json) => verify(JSON.parse(json)),
        open: () => family.open?.(mode.id),
        close: () => family.close?.(mode.id),
      })
    }
    return this
  }
  get(key) {
    check(this.modes.has(key), 'Неизвестный режим')
    return this.modes.get(key)
  }
}
