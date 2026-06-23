/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50:  '#f0f7e6',
          100: '#dcefc8',
          200: '#b9dea1',
          300: '#8ec972',
          400: '#64b048',
          500: '#4a7c23',
          600: '#3d6b1f',
          700: '#2d5016',
          800: '#1f3a0f',
          900: '#122308',
        },
        bark: {
          50:  '#fdf5ed',
          100: '#f8e8d5',
          200: '#f0ceab',
          300: '#e5ae77',
          400: '#d88a46',
          500: '#c47028',
          600: '#a95a1e',
          700: '#8b4418',
          800: '#6e3314',
          900: '#5c2b12',
        },
        ember: {
          50:  '#fff4ed',
          100: '#ffe6d5',
          200: '#ffc9a0',
          300: '#ffa060',
          400: '#ff7030',
          500: '#f04d12',
          600: '#c4390a',
          700: '#9e2c0a',
        },
        cream: {
          50:  '#fefdfb',
          100: '#faf7f2',
          200: '#f5f0e8',
          300: '#ede4d4',
          400: '#e0d4be',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Georgia', 'serif'],
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
  ],
};
