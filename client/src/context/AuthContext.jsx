import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getMeRequest, loginRequest, registerRequest } from '../api/authApi.js'
import { setUnauthorizedHandler } from '../api/client.js'
import {
  clearStoredSession,
  getStoredToken,
  getStoredUser,
  setStoredSession,
} from '../api/tokenStore.js'
import { AuthContext } from './authContextObject.js'

const mergeUserProfile = (serverUser, cachedUser) => {
  const matchesCached =
    cachedUser &&
    serverUser?.id &&
    String(cachedUser.id) === String(serverUser.id)

  return {
    id: serverUser?.id || '',
    tenantId: serverUser?.tenantId || '',
    role: serverUser?.role || 'member',
    name: matchesCached ? cachedUser.name || '' : '',
    email: matchesCached ? cachedUser.email || '' : '',
  }
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient()
  const [token, setToken] = useState(() => getStoredToken())
  const [user, setUser] = useState(() =>
    getStoredToken() ? getStoredUser() : null
  )
  const [isInitializing, setIsInitializing] = useState(() =>
    Boolean(getStoredToken())
  )

  const clearSession = useCallback(() => {
    clearStoredSession()
    setToken(null)
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  useEffect(() => {
    setUnauthorizedHandler(clearSession)
    return () => setUnauthorizedHandler(null)
  }, [clearSession])

  useEffect(() => {
    const existingToken = getStoredToken()
    if (!existingToken) return undefined

    let active = true

    getMeRequest()
      .then((serverUser) => {
        if (!active) return
        const merged = mergeUserProfile(serverUser, getStoredUser())
        setStoredSession(existingToken, merged)
        setUser(merged)
        setToken(existingToken)
      })
      .catch(() => {
        if (!active) return
        clearStoredSession()
        setToken(null)
        setUser(null)
        queryClient.clear()
      })
      .finally(() => {
        if (active) setIsInitializing(false)
      })

    return () => {
      active = false
    }
  }, [queryClient])

  const login = useCallback(
    async ({ email, password }) => {
      const result = await loginRequest({ email, password })
      queryClient.clear()
      setStoredSession(result.token, result.user)
      setToken(result.token)
      setUser(result.user)
      return result.user
    },
    [queryClient]
  )

  const register = useCallback(
    async ({ name, email, password, organizationName }) => {
      const result = await registerRequest({
        name,
        email,
        password,
        organizationName,
      })
      queryClient.clear()
      setStoredSession(result.token, result.user)
      setToken(result.token)
      setUser(result.user)
      return result.user
    },
    [queryClient]
  )

  const logout = useCallback(() => {
    clearSession()
  }, [clearSession])

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token && user),
      isInitializing,
      login,
      register,
      logout,
    }),
    [token, user, isInitializing, login, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
