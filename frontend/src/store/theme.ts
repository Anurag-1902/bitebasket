/**
 * Light / dark appearance.
 *
 * First visit follows the operating system (`prefers-color-scheme`) and keeps
 * tracking it live, so someone whose Mac flips to dark at sunset sees the app
 * follow — the behaviour Apple's dark-mode guidance asks for. The moment the
 * user picks a side with the toggle, that choice is persisted and wins from
 * then on. The class is applied to <html>; every colour token keys off it.
 */
import { create } from 'zustand'

type Mode = 'light' | 'dark'

const KEY = 'bitebasket.theme'
const query = '(prefers-color-scheme: dark)'

function systemPrefersDark(): boolean {
  return window.matchMedia?.(query).matches ?? false
}

function stored(): Mode | null {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : null
}

function apply(mode: Mode): void {
  const root = document.documentElement
  root.classList.toggle('dark', mode === 'dark')
  root.style.colorScheme = mode
}

interface ThemeState {
  mode: Mode
  /** True while still mirroring the OS (the user hasn't chosen a side yet). */
  followSystem: boolean
  setMode: (mode: Mode) => void
  toggle: () => void
}

const initialStored = stored()
const initialMode: Mode = initialStored ?? (systemPrefersDark() ? 'dark' : 'light')

export const useTheme = create<ThemeState>((set, get) => ({
  mode: initialMode,
  followSystem: initialStored === null,
  setMode: (mode) => {
    apply(mode)
    localStorage.setItem(KEY, mode)
    set({ mode, followSystem: false })
  },
  toggle: () => get().setMode(get().mode === 'dark' ? 'light' : 'dark'),
}))

// Keep the class in sync with the store on load. The inline script in
// index.html has already set it to avoid a flash; this just agrees with it.
apply(initialMode)

// Mirror live OS changes until the user commits to a choice of their own.
window.matchMedia?.(query).addEventListener('change', (event) => {
  if (useTheme.getState().followSystem) {
    const mode: Mode = event.matches ? 'dark' : 'light'
    apply(mode)
    useTheme.setState({ mode })
  }
})
