/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          500: '#5b6df5',
          600: '#4658e8',
          700: '#3948c7',
          950: '#171d3b',
        },
      },
      boxShadow: {
        panel: '0 20px 60px -28px rgba(31, 41, 79, 0.22)',
      },
    },
  },
  plugins: [],
};
