/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: '#0f0f11',
          1: '#18181c',
          2: '#222228',
          3: '#2c2c35',
        },
        accent: {
          DEFAULT: '#7c6af7',
          hover: '#6b59e8',
          muted: '#3d3680',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
