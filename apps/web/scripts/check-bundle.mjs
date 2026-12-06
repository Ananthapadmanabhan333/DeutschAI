// JavaScript budgets for the built web app (docs/PERFORMANCE.md, PRD X-NFR-01). Run after
// `next build`: sums the gzip size of the scripts each prerendered page loads and fails when a
// page is over its budget. Budgets sit a little above today's sizes, to catch regressions.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const BUDGETS_KB = {
  "index.html": 300, // the landing page: no sign-in client
  "sign-in.html": 400,
  "dashboard.html": 410,
  "progress.html": 410,
  "plans.html": 410,
  "courses/map.html": 410, // the learning map; its 3D loads separately
  "achievements.html": 410, // level, quests, XP history and the leaderboard
  "vocabulary/rooms.html": 410, // the vocabulary rooms; their 3D loads separately
};

const root = fileURLToPath(new URL("../.next/", import.meta.url));
let failed = false;
for (const [page, budget] of Object.entries(BUDGETS_KB)) {
  const html = readFileSync(join(root, "server/app", page), "utf8");
  const scripts = new Set(
    [...html.matchAll(/(?:src|href)="\/_next\/(static\/[^"]+\.js)"/g)].map((m) => m[1]),
  );
  let bytes = 0;
  for (const script of scripts) {
    const file = join(root, script);
    if (existsSync(file)) bytes += gzipSync(readFileSync(file), { level: 9 }).length;
  }
  const kb = Math.round(bytes / 1024);
  const ok = kb <= budget;
  failed ||= !ok;
  console.log(
    `${ok ? "ok  " : "OVER"} ${page.padEnd(16)} ${String(kb).padStart(4)} KB gzip (budget ${budget})`,
  );
}
process.exit(failed ? 1 : 0);
