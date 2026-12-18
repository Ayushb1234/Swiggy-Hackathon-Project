/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        campus: {
          orange: '#ff5a1f',
          cream: '#fff1e8',
          ink: '#202124',
          muted: '#737681',
          line: '#eee9e5',
          canvas: '#fffaf6',
        },
      },
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        display: ['Manrope', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 18px 50px rgba(32, 24, 18, 0.08)',
      },
    },
  },
  plugins: [],
};
