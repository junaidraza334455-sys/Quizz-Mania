/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'quiz-purple': '#46178f',
        'quiz-blue': '#1368ce',
        'quiz-red': '#e21b3c',
        'quiz-green': '#26890c',
        'quiz-yellow': '#ffa602',
      },
      animation: {
        'bounce-short': 'bounce 1s infinite 2',
      }
    },
  },
  plugins: [],
}