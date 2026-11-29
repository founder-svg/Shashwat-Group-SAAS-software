/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#FDF7F5',
          100: '#FBECE7',
          200: '#F7D6CB',
          300: '#EFB6A3',
          400: '#DE886D',
          500: '#BD5338', // Shashwat Logo Authentic Terracotta Primary
          600: '#A74229',
          700: '#8A341E',
          800: '#6E2A19',
          900: '#4A1B0E', // Deep Teak Bark
          950: '#2E0F07'
        },
        teak: {
          50: '#FAF6F3',
          100: '#F5ECE4',
          200: '#EBD9C9',
          500: '#A45D3B',
          700: '#7A3F22',
          900: '#3D1C0C'
        }
      }
    },
  },
  plugins: [],
}
