/** @type {import('tailwindcss').Config} */

// Every colour is driven by a CSS variable (a space-separated RGB triple)
// defined in src/index.css, so the same class name resolves to the light
// value under :root and the dark value under .dark. Components never see a
// hex code; they ask for a role (bg, surface, carrot, danger) and the theme
// decides. This is the token-driven theming the design review calls for:
// one source of truth, both appearances, and alpha support via <alpha-value>.
const token = (v) => `rgb(var(${v}) / <alpha-value>)`

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: token('--c-bg'), //        page background (base)
        sand: token('--c-surface-2'), //  secondary / sunken surfaces
        surface: token('--c-surface'), // cards and elevated surfaces
        carrot: {
          DEFAULT: token('--c-primary'), // primary accent
          dark: token('--c-primary-strong'),
          light: token('--c-primary-soft'),
        },
        leaf: {
          DEFAULT: token('--c-leaf'), //   vegetarian, success, confirmed
          light: token('--c-leaf-soft'),
        },
        ink: token('--c-text'), //        main text
        slate: token('--c-text-muted'), // secondary text
        hairline: token('--c-border'), // borders and dividers
        chilli: token('--c-danger'), //   non-vegetarian, failure
        warn: {
          DEFAULT: token('--c-warn'), //  warning text
          soft: token('--c-warn-soft'), // warning surface
          line: token('--c-warn-line'), // warning border
          solid: token('--c-warn-solid'),
        },
        danger: {
          soft: token('--c-danger-soft'), // danger surface
          line: token('--c-danger-line'), // danger border
        },
      },
      fontFamily: {
        sans: ['Inter', 'DM Sans', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgb(var(--c-shadow) / 0.04), 0 8px 24px -12px rgb(var(--c-shadow) / 0.12)',
        lift: '0 2px 4px rgb(var(--c-shadow) / 0.06), 0 18px 36px -16px rgb(var(--c-shadow) / 0.22)',
      },
      borderRadius: {
        card: '18px',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-480px 0' },
          '100%': { backgroundPosition: '480px 0' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.35s ease-out both',
        shimmer: 'shimmer 1.4s linear infinite',
      },
    },
  },
  plugins: [],
}
