/** @type {import('postcss-load-config').Config} */
// app/globals.css uses Tailwind v4 syntax (@import "tailwindcss").
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};

export default config;
