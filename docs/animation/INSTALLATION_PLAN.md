# Installation plan

What to install, where and when, from [TECHNOLOGY_AUDIT.md](TECHNOLOGY_AUDIT.md). Everything
uses **pnpm**, the repository's package manager, inside the app that needs it; nothing goes at
the root. Mobile packages go in through `npx expo install`, so they match Expo SDK 58. No
framework is upgraded.

**Status, 6 December 2026: approved, and the skills and the Stage 2–3 web packages are
installed.** The mobile and Playwright packages wait for their stages.

## What was installed

| What | Version | Where | Verified |
| --- | --- | --- | --- |
| three | 0.187.0 | apps/web dependency | imports; `REVISION` 187 |
| @react-three/fiber | 9.8.2 (`~9.8.2`, because of its React `<19.4` peer range) | apps/web | imports |
| @react-three/drei | 10.7.9 | apps/web | imports |
| motion | 15.0.1 | apps/web | `motion/react` imports |
| gsap, @gsap/react | 3.15.1, 2.1.2 | apps/web | import |
| @types/three | 0.187.0 | apps/web dev dependency | — |

After the install the web types, the 119 web tests, the production build and every bundle
budget were unchanged: nothing imports the packages yet, and 3D will only load lazily.

Notes from the install:
- pnpm's peer warnings are all ESLint plugins in the existing apps; none involve the new
  packages.
- No install scripts were blocked or approved. pnpm's "awaiting approval" notice is about
  the agent skill that the already-installed `expo-sqlite` package ships, and was left
  alone.
- pnpm reports the lockfile passes its supply-chain checks.
- Importing three.js with `require` in plain Node prints a deprecation notice. The app
  imports it as an ES module, so this doesn't affect it.

## 1. Claude Code skills (approved and installed)

These commands come from the brief:

```
npx skills --help
npx skills find "three.js 3D development"
npx skills find "react three fiber"
npx skills find "GSAP animation"
npx skills find "Framer Motion"
npx skills find "Rive animation"
npx skills find "frontend design"
npx skills find "game development"
npx skills find "game UX"
npx skills find "React Native animation"
npx skills find "web performance"
npx skills find "accessibility"
```

1. Read each result's source repository before installing anything.
2. Install only reputable, relevant skills that aren't duplicates, with
   `npx skills add OWNER/REPO --skill NAME -a claude-code`.
3. Check what was installed with `npx skills list`, and confirm the files are under `.claude/`.

The session already has `frontend-design`, `modern-web-guidance` and
`design:accessibility-review`. Search results that duplicate them are skipped.

### Result

The CLI ran as `npx skills@1.10.1` (Vercel Labs), and all 11 searches returned results.

Installed with `npx skills add OWNER/REPO --skill NAME -a claude-code -y`, at project scope
under `.claude/skills/`. `skills-lock.json` pins each one's commit and hash.

| Skill | Source | Why |
| --- | --- | --- |
| gsap-react | greensock/gsap-skills (GSAP's own organisation, MIT) | `useGSAP` and cleanup in React |
| gsap-scrolltrigger | greensock/gsap-skills | the landing page's scroll timeline |
| gsap-performance | greensock/gsap-skills | transforms, batching, avoiding layout thrash |
| threejs-react-three-fiber | CloudAI-X/threejs-skills (MIT) | Fiber and Drei patterns: frame loop, loading, adaptive performance |
| threejs-performance | CloudAI-X/threejs-skills | draw calls, instancing, memory |
| accessibility | addyosmani/web-quality-skills (MIT) | WCAG 2.2 checks. The skills.sh audit rated it "Safe" (Gen), 0 alerts (Socket), "Low Risk" (Snyk). |
| performance | addyosmani/web-quality-skills | loading and rendering performance |

Before installing, each skill's `SKILL.md` was read and scanned for shell commands, installs
and instructions to ignore the user. The only install lines were documentation examples
(`npm install gsap`, an optional axe CLI). The installed folders contain Markdown only, and
`npx skills list` shows all seven for Claude Code. They load when a new Claude Code session
starts, so the session that installed them still had the copies it read while reviewing.

Not installed:
- **frontend-design:** duplicates the one in this session.
- **The Rive skills:** few installs, and Rive isn't used.
- **The general and Roblox game-development skills:** off topic.
- **The React Native animation skills:** under 700 installs, little review; Reanimated's own
  docs are used instead.
- **`vercel-labs/json-render`'s react-three-fiber skill:** it's about that project's renderer.
- **`web-quality-audit`:** it runs a bundled shell script.
- **The duplicate accessibility skills.**

## 2. Packages, by stage

The plan is to install only what the next stage uses, so nothing sits unused.

| Stage | App | Command | Why |
| --- | --- | --- | --- |
| 2–3 | web | `pnpm --filter @deutschai/web add three @react-three/fiber@~9.8.2 @react-three/drei` | The 3D landing scene and learning world. Fiber is pinned below 9.9 because of its React `<19.4` peer range. |
| 2–3 | web | `pnpm --filter @deutschai/web add -D @types/three` | Types for three.js. |
| 2 | web | `pnpm --filter @deutschai/web add motion` | UI transitions: lesson questions, flashcard flips, celebrations. Use `LazyMotion` and `m` with `domAnimation`, loaded off the dashboard's first paint. |
| 3 | web | `pnpm --filter @deutschai/web add gsap @gsap/react` | Only for the landing page's scroll-driven camera timeline. If Motion's `useScroll` covers it, GSAP is dropped. |
| 9 | mobile | `npx expo install expo-haptics` | Haptic feedback for answers, level-ups and achievements. |
| 9 | mobile | `npx expo install expo-gl`, then `pnpm --filter @deutschai/mobile add three @react-three/fiber@~9.8.2` | Only if a device test shows 3D on an average Android phone is worth it; otherwise mobile keeps 2D Reanimated scenes. |
| 11 | web | `pnpm --filter @deutschai/web add -D @playwright/test`, then `pnpm exec playwright install chromium` | Browser tests. Only Chromium (about 150 MB), not every browser. |

Already installed, so not reinstalled: `react-native-reanimated` 4.7.1,
`react-native-worklets` 0.13.0 and `react-native-gesture-handler` 3.3 on mobile.

## 3. Not installed, and why

| Package | Reason |
| --- | --- |
| `@react-three/postprocessing` | Bloom and depth of field cost too much GPU time on average Android phones and laptops. Lighting and colour do the same work. |
| `lottie-react`, `@rive-app/react-webgl2` | There are no Lottie or Rive files, and these would be two more animation engines. Revisit when a designer supplies `.json` or `.riv` assets. |
| `@use-gesture/react` | Flashcard swipes can use pointer events directly; Motion's drag covers the rest. |
| `zustand` | TanStack Query holds server state, and the few pieces of local UI state (quality level, sound on or off) fit in React context. Install only if the 3D world's state outgrows context. |
| `@react-three/gltfjsx` | Only useful once real GLB models exist. Run it with `npx` when needed rather than as a dependency. |

## 4. Assets (approval needed for each download)

| Kind | Plan |
| --- | --- |
| 3D | Low-poly German architecture authored in code: gabled houses, half-timbering, a church tower and a station, built from three.js primitives with canvas-drawn textures. That means no downloads, no licence risk and a small payload. Blender (an MCP server is available) can author GLB models later. Any downloaded model is approved per file and recorded in ASSET_MANIFEST.md with its licence. |
| Sound | Short tones synthesised with the Web Audio API: correct answer, XP and level-up. No audio files, off by default, with a setting to turn them on. |
| Photos | The three approved Unsplash photos already in `apps/web/public/photos` are reused as static fallbacks. |

## 5. Configuration changes expected

| Where | Change |
| --- | --- |
| `apps/web/next.config.ts` | Add `three` to `transpilePackages` only if the build requires it. The content security policy already allows `blob:` and `data:` images; WebGL needs no change. |
| `apps/web/scripts/check-bundle.mjs` | No budget is raised. 3D stays in lazy chunks, and if a page goes over, the code is changed rather than the budget. |
| `apps/web/public/assets/{3d,textures,audio,images}` | Created only when the first asset of that kind is added. |
| `.github/workflows/ci.yml` | A Playwright job in stage 11, if browser tests are added. |
