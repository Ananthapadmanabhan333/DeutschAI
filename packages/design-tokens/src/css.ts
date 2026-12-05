import { hexToRgb } from "./contrast.ts";
import { fonts, motion, radius, shadows, themes, typeScale, type ThemeColors } from "./tokens.ts";

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const HEADER =
  "/* Generated from @deutschai/design-tokens. Do not edit: run `pnpm tokens:generate`. */";

function block(selector: string, colors: ThemeColors, format: (hex: string) => string): string {
  const lines = Object.entries(colors).map(([k, v]) => `  --${kebab(k)}: ${format(v)};`);
  return `${selector} {\n${lines.join("\n")}\n}`;
}

/** CSS for the Next.js apps (Tailwind 4). Dark mode follows the `.dark` class set by next-themes. */
export function webCss(): string {
  const names = Object.keys(themes.light).map(kebab);
  const theme = names.map((n) => `  --color-${n}: var(--${n});`).join("\n");
  const radii = Object.entries(radius)
    .map(([k, v]) => `  --radius-${k}: ${v === 9999 ? "9999px" : `${v / 16}rem`};`)
    .join("\n");
  const shadow = Object.entries(shadows)
    .map(([k, v]) => `  --shadow-${k}: ${v};`)
    .join("\n");
  return [
    HEADER,
    // Lowercase hex, as Prettier writes it, so formatting never makes the file look stale.
    block(":root", themes.light, (v) => v.toLowerCase()),
    block(".dark", themes.dark, (v) => v.toLowerCase()),
    `@theme inline {\n${theme}\n${radii}\n${shadow}\n  --ease-standard: ${motion.easing};\n}`,
    "",
  ].join("\n\n");
}

/**
 * The mobile app's global.css for NativeWind 4 (Tailwind 3). Colours are space-separated RGB
 * channels so Tailwind can apply opacity (`bg-primary/10`).
 */
export function nativeCss(): string {
  const rgb = (hex: string) => hexToRgb(hex).join(" ");
  return [
    HEADER,
    "@tailwind base;\n@tailwind components;\n@tailwind utilities;",
    block(":root", themes.light, rgb),
    block(".dark:root", themes.dark, rgb),
    "",
  ].join("\n\n");
}

/** Theme values for the mobile tailwind.config.js (Tailwind 3), as JSON. */
export function nativeTailwindTokens(): string {
  const colors = Object.fromEntries(
    Object.keys(themes.light).map((k) => [kebab(k), `rgb(var(--${kebab(k)}) / <alpha-value>)`]),
  );
  const fontSize = Object.fromEntries(
    Object.entries(typeScale).map(([k, v]) => [
      k,
      [`${v.size}px`, `${Math.round(v.size * v.lineHeight)}px`],
    ]),
  );
  const borderRadius = Object.fromEntries(
    Object.entries(radius).map(([k, v]) => [k, v === 9999 ? "9999px" : `${v}px`]),
  );
  const fontFamily = {
    sans: [fonts.native.regular],
    medium: [fonts.native.medium],
    semibold: [fonts.native.semibold],
    bold: [fonts.native.bold],
    heading: [fonts.native.headingSemibold],
    "heading-bold": [fonts.native.headingBold],
  };
  return `${JSON.stringify({ colors, fontSize, borderRadius, fontFamily }, null, 2)}
`;
}
