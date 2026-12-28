/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: '#17352d',
        forest: '#235b48',
        moss: '#e6efe8',
        cream: '#faf9f5',
        coral: '#e98869'
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui'] },
      boxShadow: { soft: '0 14px 45px rgba(27, 59, 47, .08)' }
    }
  },
  plugins: []
};
