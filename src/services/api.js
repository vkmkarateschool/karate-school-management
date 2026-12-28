const API_URL = import.meta.env.VITE_API_URL

async function request(action, params = {}, method = 'GET', body = {}) {
  if (!API_URL) throw new Error('VITE_API_URL is not configured')
  const session = JSON.parse(localStorage.getItem('karate_session') || 'null')
  const payload = { action, ...params, ...body, token: session?.token || '' }

  let response
  if (method === 'GET') {
    const url = new URL(API_URL)
    Object.entries(payload).forEach(([key, value]) => {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
    })
    response = await fetch(url.toString(), { method: 'GET' })
  } else {
    response = await fetch(API_URL, { method: 'POST', body: JSON.stringify(payload) })
  }
  const data = await response.json()
  if (data.error === 'Invalid or expired session') {
    localStorage.removeItem('karate_session')
    window.dispatchEvent(new Event('karate:session-invalid'))
  }
  if (data.error === 'Change your temporary password before continuing') {
    const currentSession = JSON.parse(localStorage.getItem('karate_session') || 'null')
    if (currentSession) {
      currentSession.must_change_password = true
      localStorage.setItem('karate_session', JSON.stringify(currentSession))
    }
    window.dispatchEvent(new Event('karate:password-change-required'))
  }
  if (!response.ok || data.success === false) throw new Error(data.error || 'Request failed')
  return data
}

export const api = {
  login: (username, password, role) => request('login', { username, password, role }, 'POST'),
  get: (action, params) => request(action, params),
  post: (action, body) => request(action, {}, 'POST', body),
}
