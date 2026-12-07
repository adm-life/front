import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf9',
          100: '#d7f5ec',
          200: '#b0ead9',
          300: '#7ed9c1',
          400: '#45c0a3',
          500: '#12a183',
          600: '#0e7c66',
          700: '#0b6353',
          800: '#0a4f44',
          900: '#084138',
        },
        accent: {
          50: '#fdf9ef',
          100: '#faf0d7',
          200: '#f3ddaa',
          300: '#e9c46a',
          400: '#ddb04a',
          500: '#c99a2e',
          600: '#a97c20',
          700: '#855f1c',
          800: '#6b4b1c',
          900: '#5a3f1c',
        },
        ink: {
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
        },
        canvas: '#f6f8f7',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Inter', 'ui-sans-serif', 'sans-serif'],
      },
      borderRadius: {
        card: '14px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,.06), 0 8px 24px -12px rgba(15,23,42,.12)',
        float: '0 12px 40px -12px rgba(15,23,42,.25)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up .25s ease-out both',
      },
    },
  },
  plugins: [],
} satisfies Config
