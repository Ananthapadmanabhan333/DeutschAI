/** Writes the generated token CSS into the apps. `--check` fails if a file is out of date. */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { nativeCss, nativeTailwindTokens, webCss } from "../src/css.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
export const targets: [string, () => string][] = [
  ["apps/web/src/app/tokens.css", webCss],
  ["apps/admin/src/app/tokens.css", webCss],
  ["apps/mobile/src/global.css", nativeCss],
  ["apps/mobile/tailwind.tokens.json", nativeTailwindTokens],
];

const check = process.argv.includes("--check");
let stale = 0;
for (const [path, render] of targets) {
  const file = resolve(root, path);
  const next = render();
  let current = "";
  try {
    current = readFileSync(file, "utf8");
  } catch {
    // missing file counts as stale
  }
  if (current === next) continue;
  if (check) {
    console.error(`${path} is out of date. Run pnpm tokens:generate.`);
    stale += 1;
  } else {
    writeFileSync(file, next);
    console.log(`wrote ${path}`);
  }
}
process.exit(stale ? 1 : 0);
