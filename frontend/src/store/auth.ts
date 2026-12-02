/**
 * Who is signed in.
 *
 * The JWT is the only thing persisted. The user object is refetched on load
 * from `/auth/me`, so a stale name or a role that changed server-side can
 * never linger in local storage.
 */
import { create } from 'zustand'

import { api, clearToken, readToken, setUnauthorizedHandler, storeToken } from '../lib/api'
import type { AuthResponse, User } from '../types'

interface AuthState {
  user: User | null
  token: string | null
  /** True until the stored token has been checked once. */
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  register: (input: {
    full_name: string
    email: string
    phone?: string
    password: string
  }) => Promise<User>
  logout: () => void
  restore: () => Promise<void>
  isAdmin: () => boolean
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  token: readToken(),
  loading: true,

  login: async (email, password) => {
    const { data } = await api.post<AuthResponse>('/auth/login', { email, password })
    storeToken(data.access_token)
    set({ user: data.user, token: data.access_token, loading: false })
    return data.user
  },

  register: async (input) => {
    const { data } = await api.post<AuthResponse>('/auth/register', input)
    storeToken(data.access_token)
    set({ user: data.user, token: data.access_token, loading: false })
    return data.user
  },

  logout: () => {
    clearToken()
    set({ user: null, token: null, loading: false })
  },

  restore: async () => {
    const token = readToken()
    if (!token) {
      set({ user: null, token: null, loading: false })
      return
    }
    try {
      const { data } = await api.get<User>('/auth/me')
      set({ user: data, token, loading: false })
    } catch {
      // Expired or tampered-with token: start clean rather than half signed in.
      clearToken()
      set({ user: null, token: null, loading: false })
    }
  },

  isAdmin: () => get().user?.role === 'ADMIN',
}))

// Any 401 from any request drops the session, so the UI cannot sit there
// showing a signed-in header while every call fails.
setUnauthorizedHandler(() => {
  useAuth.setState({ user: null, token: null, loading: false })
})
