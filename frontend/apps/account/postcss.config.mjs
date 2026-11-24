/** @type {import('postcss-load-config').Config} */
// app/globals.css uses Tailwind v4 syntax (@import "tailwindcss"), so the v4
// plugin is the correct one. This app declares its own config instead of
// inheriting the repository root one — portal and admin each shipped a build
// that silently used the wrong plugin before they got their own file.
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};

export default config;
