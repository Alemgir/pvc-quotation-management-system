/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./App.{js,ts,jsx,tsx}",        // root App dosyası
    "./src/**/*.{js,ts,jsx,tsx}",   // src altındaki tüm dosyalar
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
