const prefix = '[RaptorCardClub]'
const title = "Raptor's Card Club"
let session

// Let the click bubble so SillyTavern can dismiss its own wand menu.
async function openClub(event) {
  const current = session
  if (!current || current.opening) return
  const trigger =
    event.currentTarget.id === 'rcc-wand'
      ? document.getElementById('extensionsMenuButton')
      : event.currentTarget
  current.opening = true
  try {
    if (!current.club) {
      // Keep entry points available even if a game module fails to load.
      const { createClub } = await import('./club.js')
      if (current !== session) return
      current.club = createClub()
      console.info(prefix, 'Окно клуба и реестр игр готовы')
    }
    current.club.open(trigger)
  } catch (error) {
    if (current !== session) return
    console.error(prefix, 'Ошибка открытия клуба', error)
    alert(title + ' · ' + error.message)
  } finally {
    current.opening = false
  }
}

function register(state, container, id, classes) {
  if (!container) return false
  if (document.getElementById(id)) return true
  const button = document.createElement('button')
  button.type = 'button'
  button.id = id
  button.className = classes
  const icon = document.createElement('span')
  icon.setAttribute('aria-hidden', 'true')
  if (id === 'rcc-wand') icon.className = 'extensionsMenuExtensionButton'
  icon.textContent = '♠'
  const label = document.createElement('span')
  label.textContent = title
  button.append(icon, label)
  button.addEventListener('click', openClub)
  container.append(button)
  state.buttons.push(button)
  console.info(prefix, 'Кнопка зарегистрирована в #' + container.id)
  return true
}

function mount() {
  const state = session
  if (!state) return
  try {
    const menu = document.getElementById('extensionsMenu')
    const settings =
      document.getElementById('extensions_settings') ?? document.getElementById('extensions_settings2')
    const wandReady = register(state, menu, 'rcc-wand', 'list-group-item flex-container flexGap5')
    const settingsReady = register(state, settings, 'rcc-settings', 'menu_button menu_button_icon')
    if (wandReady && settingsReady) {
      state.observer.disconnect()
      clearTimeout(state.timer)
      console.info(prefix, 'Инициализация завершена')
    }
  } catch (error) {
    console.error(prefix, 'Ошибка регистрации кнопок', error)
    deactivate()
  }
}

export function activate() {
  if (session) return
  try {
    session = { buttons: [], observer: new MutationObserver(mount) }
    // The settings drawer and the asynchronously rendered wand can appear in either order.
    session.observer.observe(document.documentElement, { childList: true, subtree: true })
    session.timer = setTimeout(() => {
      console.warn(prefix, 'Ожидание контейнеров SillyTavern для точек входа')
    }, 5000)
    mount()
  } catch (error) {
    console.error(prefix, 'Ошибка инициализации', error)
    deactivate()
  }
}

export function deactivate() {
  if (!session) return
  const state = session
  session = undefined
  state.observer.disconnect()
  clearTimeout(state.timer)
  for (const button of state.buttons) {
    button.removeEventListener('click', openClub)
    button.remove()
  }
  state.club?.dispose()
}

// Older SillyTavern versions execute the module without running manifest hooks.
if (globalThis.document) activate()
