// Colours, type scale, radii and fonts come from @deutschai/design-tokens
// (tailwind.tokens.json is generated: run `pnpm tokens:generate`).
const tokens = require("./tailwind.tokens.json");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: tokens.colors,
      fontSize: tokens.fontSize,
      borderRadius: tokens.borderRadius,
      fontFamily: tokens.fontFamily,
    },
  },
  plugins: [],
};
