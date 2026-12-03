/**
 * The light/dark switch. A single round control that swaps a sun for a moon.
 * 40px target (expands the 18px glyph's hit area), visible focus ring, and a
 * press animation that changes opacity/scale without shifting layout bounds.
 */
import { Moon, Sun } from 'lucide-react'

import { useTheme } from '../store/theme'

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const mode = useTheme((s) => s.mode)
  const toggle = useTheme((s) => s.toggle)
  const isDark = mode === 'dark'

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border border-hairline
                  bg-surface text-slate transition hover:border-carrot hover:text-carrot-dark
                  active:scale-95 ${className}`}
    >
      {isDark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </button>
  )
}
