/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        heritage: {
          terracotta: {
            DEFAULT: '#C85A32',
            light: '#E27852',
            dark: '#A6431E',
            50: '#FDF7F4',
            100: '#FAF0EB',
          },
          indigo: {
            DEFAULT: '#1A2B4C',
            light: '#2A406C',
            dark: '#101C33',
            900: '#0B1324',
          },
          gold: {
            DEFAULT: '#D4AF37',
            light: '#E5C45B',
            dark: '#AA881E',
            50: '#FDFBEE',
          },
          silk: {
            DEFAULT: '#FAF6F0',
            card: '#FFFDF9',
            dark: '#141E33',
          },
          emerald: '#10B981',
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        serif: ['Cinzel', 'Playfair Display', 'serif'],
      },
      boxShadow: {
        'heritage': '0 10px 30px -10px rgba(200, 90, 50, 0.15)',
        'card-glow': '0 0 25px 0 rgba(212, 175, 55, 0.12)',
        'glass': '0 8px 32px 0 rgba(26, 43, 76, 0.08)',
      },
      backgroundImage: {
        'heritage-pattern': "radial-gradient(#C85A32 0.5px, transparent 0.5px), radial-gradient(#1A2B4C 0.5px, #FAF6F0 0.5px)",
      }
    },
  },
  plugins: [],
}
