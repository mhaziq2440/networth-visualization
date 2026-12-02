const GIS_SRC = 'https://accounts.google.com/gsi/client'
const SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
].join(' ')

let loader

function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google)
  if (loader) return loader

  loader = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SRC}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google))
      existing.addEventListener('error', () => reject(new Error('Google script failed')))
      return
    }
    const script = document.createElement('script')
    script.src = GIS_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve(window.google)
    script.onerror = () => reject(new Error('Google script failed'))
    document.head.appendChild(script)
  })

  return loader
}

async function fetchProfile(accessToken) {
  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!response.ok) throw new Error(`Google profile responded ${response.status}`)
  const profile = await response.json()
  return {
    name: profile.name || profile.email || 'Google user',
    email: profile.email || '',
    picture: profile.picture || '',
  }
}

function googleButton() {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'google-signin'
  button.innerHTML = `
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.4-11.3-8.1l-6.5 5C9.6 39.5 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.2 4.3-4.1 5.7l6.2 5.2C36.9 39.4 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
    </svg>
    <span>Sign in with Google</span>
  `
  return button
}

export async function mountGoogleSignIn({ clientId, container, onSuccess, onError }) {
  if (!clientId) throw new Error('No Google client ID configured')
  const google = await loadGis()

  const button = googleButton()
  const label = button.querySelector('span')
  container.replaceChildren(button)

  const tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPES,
    include_granted_scopes: true,
    callback: async (response) => {
      if (response.error) {
        label.textContent = 'Sign in with Google'
        button.disabled = false
        onError?.(new Error(response.error_description || response.error))
        return
      }
      try {
        const user = await fetchProfile(response.access_token)
        await onSuccess({ user, accessToken: response.access_token })
      } catch (error) {
        onError?.(error)
      } finally {
        label.textContent = 'Sign in with Google'
        button.disabled = false
      }
    },
    error_callback: (error) => {
      label.textContent = 'Sign in with Google'
      button.disabled = false
      onError?.(new Error(error.message || error.type || 'Google sign-in failed'))
    },
  })

  button.addEventListener('click', () => {
    label.textContent = 'Connecting…'
    button.disabled = true
    tokenClient.requestAccessToken({ prompt: 'consent' })
  })

  return tokenClient
}
