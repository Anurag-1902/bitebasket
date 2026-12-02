/**
 * The only place in the frontend that knows a network address.
 *
 * Everything goes through the API Gateway on one origin. The browser has no
 * idea there are six services behind it, which is exactly what the gateway
 * is for: if a service moves, is split, or is renamed, nothing in this
 * folder changes.
 */
import axios, { AxiosError } from 'axios'

const TOKEN_KEY = 'bitebasket.token'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
})

/* The token is read from storage per request rather than captured once, so
 * a login in another tab is picked up without a reload. */
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

/** Called by the auth store when a 401 means the session is really gone. */
let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status
    // A 401 on a request we sent a token with means the token is dead.
    if (status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY)
      onUnauthorized?.()
    }
    return Promise.reject(error)
  },
)

export function storeToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export function readToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

/**
 * Turn an axios error into one sentence a customer can read.
 *
 * The services return `detail` as either a string or a list of strings (the
 * catalogue sends a list when several basket lines are rejected at once),
 * and the gateway adds its own messages for 502, 503 and 504. All of it
 * ends up here.
 */
export function errorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error ? error.message : fallback
  }

  if (error.code === 'ECONNABORTED') {
    return 'That took too long. Please try again.'
  }
  if (!error.response) {
    return 'Cannot reach BiteBasket. Is the API gateway running on port 8000?'
  }

  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail

  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    const parts = detail.map((entry) =>
      typeof entry === 'string'
        ? entry
        : ((entry as { msg?: string })?.msg ?? JSON.stringify(entry)),
    )
    return parts.join('. ')
  }
  if (error.response.status === 403) return 'You do not have permission to do that.'
  if (error.response.status === 404) return 'That could not be found.'
  return fallback
}
