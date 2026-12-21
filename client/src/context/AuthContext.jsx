import { createContext, useCallback, useEffect, useState } from 'react'
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../services/api'
import { authService } from '../services/authService'

export const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => getStoredToken())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let isMounted = true

    const hydrateSession = async () => {
      const existingToken = getStoredToken()
      if (!existingToken) {
        if (isMounted) setLoading(false)
        return
      }

      try {
        const data = await authService.getCurrentUser()
        if (isMounted) {
          setUser(data.user)
          setToken(existingToken)
        }
      } catch {
        clearStoredToken()
        if (isMounted) {
          setUser(null)
          setToken(null)
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    hydrateSession()
    return () => {
      isMounted = false
    }
  }, [])

  const applySession = useCallback((authResult) => {
    setStoredToken(authResult.token)
    setToken(authResult.token)
    setUser(authResult.user)
  }, [])

  const signup = useCallback(
    async (payload) => {
      const result = await authService.signup(payload)
      applySession(result)
      return result.user
    },
    [applySession]
  )

  const login = useCallback(
    async (payload) => {
      const result = await authService.login(payload)
      applySession(result)
      return result.user
    },
    [applySession]
  )

  const logout = useCallback(() => {
    clearStoredToken()
    setToken(null)
    setUser(null)
  }, [])

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(user && token),
    isAdmin: user?.role === 'admin',
    signup,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
