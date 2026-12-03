/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#0B1220', 800: '#111C35', 700: '#1a2a4d' },
        electric: '#2563EB', cyan: { DEFAULT: '#06B6D4' }, violet: { DEFAULT: '#7C3AED' },
        canvas: '#F5F7FC',
      },
      fontFamily: { sans: ['Inter', 'Cairo', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: { soft: '0 1px 2px rgba(11,18,32,.04), 0 8px 24px -8px rgba(11,18,32,.10)' },
    },
  },
  plugins: [],
}
