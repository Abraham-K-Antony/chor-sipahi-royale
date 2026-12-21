/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Luckiest Guy"', 'cursive', 'system-ui'],
        sans: ['"Poppins"', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'],
        devanagari: ['"Noto Sans Devanagari"', '"Poppins"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        midnight: '#070815',
        cardDark: '#121428',
        cardBorder: '#24294a',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 18px rgba(250, 204, 21, 0.25)' },
          '50%': { boxShadow: '0 0 32px rgba(250, 204, 21, 0.6)' },
        },
        dealIn: {
          '0%': { opacity: '0', transform: 'translateY(28px) scale(0.88) rotate(-4deg)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1) rotate(0deg)' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.82)' },
          '70%': { transform: 'scale(1.04)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        float: 'float 3.5s ease-in-out infinite',
        shimmer: 'shimmer 2.8s linear infinite',
        pulseGlow: 'pulseGlow 2.2s ease-in-out infinite',
        dealIn: 'dealIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards',
        popIn: 'popIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) forwards',
      },
    },
  },
  plugins: [],
};
