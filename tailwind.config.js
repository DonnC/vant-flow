/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('./projects/vant-flow/theme/tailwind-preset.cjs')],
  content: [
    "./examples/vant-flow-demo/src/**/*.{html,ts}",
    "./projects/vant-flow/**/*.{html,ts}"
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
