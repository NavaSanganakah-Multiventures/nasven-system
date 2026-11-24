/** @type {import('postcss-load-config').Config} */
// app/globals.css uses Tailwind v4 syntax (@import "tailwindcss",
// @custom-variant), so the v4 plugin is the correct one here.
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};

export default config;
