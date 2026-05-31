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
        primary: {
          50: '#f0f4ff',
          100: '#dbe4ff',
          200: '#bac8ff',
          300: '#91a7ff',
          400: '#748ffc',
          500: '#5c7cfa',
          600: '#4c6ef5',
          700: '#4263eb',
          800: '#3b5bdb',
          900: '#364fc7',
        },
        surface: {
          light: '#ffffff',
          'light-alt': '#f8f9fa',
          dark: '#1a1b1e',
          'dark-alt': '#25262b',
        },
        border: {
          light: '#e9ecef',
          dark: '#373a40',
        },
        text: {
          light: '#212529',
          'light-secondary': '#868e96',
          dark: '#c1c2c5',
          'dark-secondary': '#909296',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
    },
  },
  plugins: [],
}
