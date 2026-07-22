/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#dcebf7',       // Biru pastel pastel gemas, tidak pucat & adem
          sidebar: '#ffffff',
          header: '#4a7c59',   // Diganti otomatis lewat base inline
          active: '#e2f0fd',   // Efek klik cute pastel
          textActive: '#1e6091',
          btn: '#52b788',      // Tombol upload hijau mint ceria
          btnHover: '#40916c'
        }
      }
    },
  },
  plugins: [],
}