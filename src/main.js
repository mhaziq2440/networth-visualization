import './style.css'
import { config } from './config.js'
import { loadPeople } from './data.js'
import { mountGoogleSignIn } from './auth.js'
import { createScene } from './scene.js'

const layoutNames = ['Table', 'Sphere', 'Helix', 'Grid']

const els = {
  scene: document.querySelector('#scene'),
  dataSource: document.querySelector('#data-source'),
  layoutSwitch: document.querySelector('#layout-switch'),
  account: document.querySelector('#account'),
  login: document.querySelector('#login'),
  googleButton: document.querySelector('#google-button'),
  authStatus: document.querySelector('#auth-status'),
  demoButton: document.querySelector('#demo-button'),
  loader: document.querySelector('#loader'),
}

let scene = null
let starting = false

const params = new URLSearchParams(window.location.search)
const autoPreview = params.get('preview') === '1'
const requestedLayout = params.get('layout')
const initialLayout =
  layoutNames.find((name) => name.toLowerCase() === String(requestedLayout).toLowerCase()) ||
  'Table'

function buildLayoutSwitch() {
  els.layoutSwitch.innerHTML = ''
  for (const name of layoutNames) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'layout-button'
    button.textContent = name
    button.dataset.layout = name
    button.addEventListener('click', () => selectLayout(name))
    els.layoutSwitch.appendChild(button)
  }
  selectLayout(initialLayout, false)
}

function selectLayout(name, animate = true) {
  for (const button of els.layoutSwitch.querySelectorAll('.layout-button')) {
    button.classList.toggle('is-active', button.dataset.layout === name)
  }
  if (animate && scene) scene.setLayout(name)
}

function setAuthStatus(message, isError = false) {
  els.authStatus.textContent = message
  els.authStatus.classList.toggle('is-error', isError)
}

function showUser(user) {
  els.account.innerHTML = ''

  const chip = document.createElement('div')
  chip.className = 'user-chip'

  if (user.picture) {
    const image = document.createElement('img')
    image.src = user.picture
    image.alt = user.name || 'Google account'
    image.referrerPolicy = 'no-referrer'
    chip.appendChild(image)
  } else {
    const fallback = document.createElement('span')
    fallback.className = 'avatar-fallback'
    fallback.textContent = (user.name || user.email || '?').slice(0, 2).toUpperCase()
    chip.appendChild(fallback)
  }

  const name = document.createElement('span')
  name.className = 'user-name'
  name.textContent = user.name || user.email || 'Signed in'
  chip.appendChild(name)

  const signOut = document.createElement('button')
  signOut.type = 'button'
  signOut.className = 'icon-button'
  signOut.textContent = 'Sign out'
  signOut.addEventListener('click', () => {
    window.google?.accounts?.id?.disableAutoSelect?.()
    window.location.reload()
  })

  els.account.append(chip, signOut)
}

function enterApp() {
  els.login.classList.add('is-hidden')
}

async function startVisualization({ accessToken = '', allowBundled = false, preview = false } = {}) {
  if (starting) return
  if (scene) {
    enterApp()
    return
  }

  starting = true
  els.loader.classList.remove('is-hidden')
  setAuthStatus('Loading data from the Google Sheet…')

  try {
    const data = await loadPeople({ accessToken, allowBundled })

    if (data.warning) {
      console.warn('[sheet] using bundled data:', data.warning)
      els.dataSource.title = `Google Sheet unavailable: ${data.warning}`
    }

    els.dataSource.textContent = `${data.people.length} people · ${data.source}`
    scene = createScene({ container: els.scene, people: data.people, initialLayout })

    if (preview) showUser({ name: 'Preview mode' })
    enterApp()
    els.loader.classList.add('is-hidden')
    setAuthStatus('')
  } catch (error) {
    els.loader.classList.add('is-hidden')
    setAuthStatus(`Could not load Google Sheet: ${error.message}`, true)
  } finally {
    starting = false
  }
}

async function setupAuth() {
  els.demoButton.addEventListener('click', () => {
    startVisualization({ allowBundled: true, preview: true })
  })

  if (!config.clientId) {
    els.demoButton.hidden = false
    setAuthStatus('Google sign-in is not set up for this deployment.')
    return
  }

  els.demoButton.hidden = true

  try {
    await mountGoogleSignIn({
      clientId: config.clientId,
      container: els.googleButton,
      onSuccess: async ({ user, accessToken }) => {
        showUser(user)
        await startVisualization({ accessToken })
      },
      onError: (error) => {
        setAuthStatus(`Google sign-in failed: ${error.message}`, true)
      },
    })
    setAuthStatus('')
  } catch (error) {
    setAuthStatus(`Google sign-in unavailable: ${error.message}`, true)
  }
}

async function boot() {
  buildLayoutSwitch()
  await setupAuth()

  els.loader.classList.add('is-hidden')

  if (autoPreview) {
    startVisualization({ allowBundled: true, preview: true })
  }
}

boot()
