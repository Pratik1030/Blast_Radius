import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../utils/constants.js'

const canUseStorage = () => {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage)
  } catch {
    return false
  }
}

export const getStoredToken = () => {
  if (!canUseStorage()) return null
  return window.localStorage.getItem(TOKEN_STORAGE_KEY)
}

export const getStoredUser = () => {
  if (!canUseStorage()) return null
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export const setStoredSession = (token, user) => {
  if (!canUseStorage()) return
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
  }
  if (user) {
    // Store non-secret display fields only.
    const safeUser = {
      id: user.id,
      name: user.name || '',
      email: user.email || '',
      role: user.role || '',
      tenantId: user.tenantId || '',
    }
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(safeUser))
  }
}

export const clearStoredSession = () => {
  if (!canUseStorage()) return
  window.localStorage.removeItem(TOKEN_STORAGE_KEY)
  window.localStorage.removeItem(USER_STORAGE_KEY)
}
