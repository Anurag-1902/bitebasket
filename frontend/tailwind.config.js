/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // The whole palette lives here, named by role rather than by hue,
        // so a component never hardcodes a hex value.
        cream: '#FFFDF8',      // page background
        sand: '#F9F4EC',       // secondary surfaces
        carrot: {
          DEFAULT: '#E8793E',  // primary accent
          dark: '#D16528',
          light: '#FBEEE5',
        },
        leaf: {
          DEFAULT: '#507A58',  // vegetarian, success, confirmed
          light: '#EAF1EB',
        },
        ink: '#252525',        // main text
        slate: '#757575',      // secondary text
        hairline: '#EAE7E1',   // borders
        chilli: '#C0392B',     // non-vegetarian, failure
      },
      fontFamily: {
        sans: ['Inter', 'DM Sans', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(37,37,37,0.04), 0 8px 24px -12px rgba(37,37,37,0.12)',
        lift: '0 2px 4px rgba(37,37,37,0.06), 0 18px 36px -16px rgba(37,37,37,0.22)',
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
