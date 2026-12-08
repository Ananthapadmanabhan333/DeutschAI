# Technology audit for 3D, animation and gamification

Stage 1 of the 3D, animation and gamification programme, 6 December 2026. It records what the
repository already has, so later stages build on it rather than around it. Nothing was
installed while writing this audit: every version below was read from the lockfile, the
installed packages or the npm registry's metadata.

## Tools on this machine

| Tool | Version | Note |
| --- | --- | --- |
| Node.js | 24.19.0 | the repository requires 24 or later; the brief asks for 22.20 or later |
| npm | 11.17.0 | used only for `npm view` (registry metadata) |
| pnpm | 12.15.0 | **the package manager** (`packageManager` in package.json, pnpm-lock.yaml) |
| Docker Desktop | fails to start | shows an error dialog and stops the engine. Local Supabase and the API can't run, which blocks backend and persistence testing. |

## Repository

A pnpm and Turborepo monorepo:

| Part | Stack |
| --- | --- |
| `apps/web` (learner app) | Next.js 16.5, React 19.3, App Router with Cache Components, Tailwind 4.3, TanStack Query 5, shadcn/ui, `tw-animate-css` 1.4 |
| `apps/admin` | the same stack as web |
| `apps/mobile` | Expo SDK 58 (`expo` ~58.1.1), React Native 0.88.1, React 19.3, Expo Router, NativeWind 4.2 (Tailwind 3.4), Playfair Display and Inter |
| `packages/design-tokens` | one token source generating CSS for all three apps; 73 WCAG contrast tests |
| `packages/ui`, `packages/domain`, `packages/api-client` | shared components, domain logic, the typed API client |
| `backend` | FastAPI, SQLAlchemy, Alembic, Postgres (Supabase), Redis |

## Animation already in place

| Where | What |
| --- | --- |
| Web | CSS transitions and Tailwind utilities, `tw-animate-css` for dialogs and menus, the SVG `ProgressRing` with a stroke transition, `prefers-reduced-motion` turning every animation and transition off globally (`globals.css`). There is no JavaScript animation library. |
| Mobile | `react-native-reanimated` 4.7.1, `react-native-worklets` 0.13.0 and `react-native-gesture-handler` 3.3 are **already installed**, at the versions Expo SDK 58 pins. |
| Neither app | three.js, React Three Fiber, Motion, GSAP, Lottie, Rive, Zustand or Playwright |

## Performance limits that constrain the design

`apps/web/scripts/check-bundle.mjs` fails CI when a page's **initially loaded** JavaScript
(gzip) is over its budget. Chunks loaded later with `next/dynamic` don't count.

| Page | Now | Budget | Headroom |
| --- | --- | --- | --- |
| Landing (`/`) | 294 KB | 300 KB | 6 KB |
| Sign-in | 378 KB | 400 KB | 22 KB |
| Dashboard | 404 KB | 410 KB | 6 KB |
| Progress | 393 KB | 410 KB | 17 KB |
| Plans | 397 KB | 410 KB | 13 KB |

What this means:
- Any 3D scene must be a lazily loaded chunk; three.js alone is about 150–180 KB gzip.
- A JavaScript animation library on the dashboard's first load would put it over budget.
  Dashboard motion has to be CSS, a few hundred bytes of our own code, or loaded after first
  paint.

## Gamification already built (backend `engagement` module, docs/MOTIVATION.md)

| Brief asks for | Exists today |
| --- | --- |
| XP from verified events, never trusted from the client | **Yes.** XP is worked out on the server from activity counts in the learner's own records (lessons, exercises, reviews, texts, speech, mocks). It is weighted towards producing German, with daily caps on quick recognition work (`rules.py`). The client never sends XP. |
| Timezone-aware daily streak, recovery rules | **Yes.** It uses the learner's time zone, with two free streak freezes a month; offline work counts on the day it was done. |
| Weekly view, streak calendar | **Yes.** The last seven days with goal met, frozen or partial are on the dashboard (web and mobile). |
| Achievements (lesson, vocabulary, writing, speaking, exams, consistency) | **Yes, as milestones.** `achievements` and `user_achievements` tables; new ones are announced once. |
| XP transaction history | **No.** XP is recalculated from activity on every request, and nothing per transaction is stored. |
| Levels | **No.** |
| Daily and weekly quests | **No.** MOTIVATION.md lists weekly quests as P1. |
| Leaderboards | **No, deliberately.** The ethical-design checklist says "no leagues or leaderboards (leagues are P1, opt-in when built)". |
| Rewards (themes, decorations, collections) | **No.** |

Idempotence and anti-abuse come built in. XP is a pure function of completed, server-checked
work, so a resubmitted event can't earn twice, and a learner can't post XP.

## Claude Code skills available now

- **In this session:** `frontend-design`, `modern-web-guidance`, `design:accessibility-review`,
  `design:design-system`, `superpowers:test-driven-development`,
  `superpowers:systematic-debugging` and others, through installed plugins.
- **In `~/.claude/skills`:** `avoid-ai-writing`.
- **In the project's `.claude/skills`:** none.
- **In the project's `.claude/skills`, since the approved installs:** thirteen verified skills from the
  `skills` CLI (Vercel Labs): `gsap-react`, `gsap-scrolltrigger`, `gsap-performance`
  (`greensock/gsap-skills`); `threejs-react-three-fiber`, `threejs-performance`,
  `threejs-animation`, `threejs-interaction`, `threejs-lighting` (`CloudAI-X/threejs-skills`);
  `accessibility`, `performance` (`addyosmani/web-quality-skills`); `game-ui-ux`
  (`gamedev-skills/awesome-gamedev-agent-skills`); `expo-animation` (`expo/skills`); and
  `review-animations` (`emilkowalski/skills`). See `INSTALLATION_PLAN.md` and `skills-lock.json`.

## Candidate packages (registry metadata, 6 December 2026)

| Package | Latest | Licence | Peer requirements | Fits this repo |
| --- | --- | --- | --- | --- |
| three | 0.187.0 | MIT | none | yes |
| @react-three/fiber | 9.8.2 | MIT | react and react-dom `>=19 <19.4`, three `>=0.156`, react-native `>=0.78`, expo `>=43` | **yes, with a cap:** React 19.3 fits, but a later move to React 19.4 must wait for a newer Fiber |
| @react-three/drei | 10.7.9 | MIT | react ^19, fiber ^9 | yes (web; only some components work on React Native) |
| @react-three/postprocessing | 3.2.2 | MIT | fiber `>=9.7` | yes, but not recommended (GPU cost) |
| motion | 15.0.1 | MIT | react 18 or 19 | yes |
| gsap, @gsap/react | 3.15.1, 2.1.2 | GSAP Standard "no charge" licence (commercial use allowed) | react `>=17` | yes |
| lottie-react | 3.1.2 | MIT | react 18 or 19 | yes, but we have no Lottie files |
| @rive-app/react-webgl2 | 4.42.0 | MIT | react 16–19 | yes, but we have no Rive files |
| @use-gesture/react | 10.3.1 | MIT | react `>=16.8` | yes |
| zustand | 5.1.0 | MIT | react `>=18` | yes; TanStack Query already holds server state |
| @playwright/test | 1.65.2 | Apache-2.0 | none | yes; the browser binaries are a separate download of a few hundred MB |
| expo-haptics, expo-gl | 58.0.8, 58.0.4 (SDK 58 pins) | MIT | Expo SDK 58 | yes, with `npx expo install` |

## Risks found

1. **No way to test persistence.** Docker can't start, so the gamification migrations and
   APIs can't be run against a database here, only unit-tested.
2. **Budgets are almost full.** See above: 3D must be lazy, and dashboard motion must stay
   light.
3. **No licensed 3D, Rive, Lottie or audio assets** exist in the repository. Every visual asset
   has to be authored in code (procedural geometry, Web Audio tones), made in Blender, or
   downloaded with approval and a recorded licence.
4. **Leaderboards conflict with a recorded product decision** (no comparison with other
   learners unless opt-in). The plan keeps them opt-in, pseudonymous and off by default.
5. **No physical-device testing yet:** Android was checked only up to the welcome screen, and
   iOS is not built. 3D on mobile can't be called done without a device.
6. **The Fiber React cap:** `@react-three/fiber` 9.8 requires React below 19.4. Pin it, and
   check before any React upgrade.
