# Animation architecture

How motion, 3D, sound and gamification fit into the existing apps. Rules first, then the parts
each later stage builds on. Grounded in [TECHNOLOGY_AUDIT.md](TECHNOLOGY_AUDIT.md).

## Rules

1. **Use the lightest tool that works:**
   - **CSS** for hovers, entrances, rings and bars.
   - **Motion** (`LazyMotion` with `m`) for layout and presence: question changes, card
     flips, celebrations.
   - **GSAP** only for the landing page's scroll timeline.
   - **React Three Fiber** only where real 3D teaches something or sets the scene: the landing
     page, the learning world and vocabulary rooms.
2. **3D never blocks a page.** Every canvas is a `next/dynamic` chunk with `ssr: false`. A
   static fallback, a photo or the illustrated town, is shown first and stays if WebGL is
   missing, the device is slow or the user prefers reduced motion. No canvas loads on the
   dashboard's first paint.
3. **One canvas per screen.** Use `frameloop="demand"` and render only on interaction, camera
   moves or a short ambient loop. Rendering stops when the tab is hidden or the canvas is off
   screen, and everything is disposed on unmount.
4. **Quality levels:** low, medium or high, chosen from the device (`navigator.hardwareConcurrency`,
   `deviceMemory`, a short frame-time sample) and adjustable in Settings. Low means no shadows,
   pixel ratio 1 and fewer props.
5. **Reduced motion is respected everywhere.** The global CSS already turns animation off.
   Motion uses `useReducedMotion`, and 3D cameras cut instead of glide.
6. **Same timing everywhere:** use the token durations and easings (120–320 ms for UI,
   500–700 ms for progress) and one celebration timing.
7. **Rewards come only from the server.** The client shows XP, levels, quests and
   achievements that the API calculated from checked learning events; it never sends a reward
   amount.

## Shared parts (built in stage 2)

| Part | Where | What |
| --- | --- | --- |
| Motion presets | `apps/web/src/lib/motion.ts` | Durations (`fast`, `base`, `slow`, `progress`, `celebrate`) and the easing curve from the design tokens, in seconds; transitions; variants `fadeUp`, `slide` (direction-aware), `pop` (spring) and `flip`; `stagger()`; `prefersReducedMotion()`. Imports only Motion's types. |
| `useCountUp` | `apps/web/src/lib/use-count-up.ts` | A number that counts from its previous value with `requestAnimationFrame`. It shows the value at once on first render and under reduced motion. |
| Device preferences | `apps/web/src/lib/device-preferences.ts` | `sceneQuality` (auto, off, low, medium, high) and `sound` (off, on), saved in localStorage and read with `usePreference`. Sound is off by default. |
| `quality` | `apps/web/src/components/three/quality.ts` | `detectQuality` from cores, memory, data saver and touch; `resolveQuality` with the learner's choice; `qualitySettings` per level; `hasWebGL`. No three.js import. |
| `SceneHost` | `apps/web/src/components/three/scene-host.tsx` | The single entry to 3D. Shows the fallback first; loads the scene module (`load`) only near the viewport and only with WebGL and 3D on; fades the fallback out after the first drawn frame; pauses when off screen or the tab is hidden; returns to the fallback if the scene throws or WebGL is lost. `data-scene-state` is `fallback`, `loading`, `ready` or `failed`. |
| `SceneCanvas` | `apps/web/src/components/three/scene-canvas.tsx` | The Fiber `Canvas` every scene uses: the level's pixel ratio, shadows and antialiasing, no tone mapping (true brand colours), `demand`/`always`/`never` frame loop, the first-frame report and context-loss handling. |
| Procedural architecture | `apps/web/src/components/three/architecture/` | `geometry.ts`: pure, seeded builders for houses (optionally half-timbered), a church, a station, trees and a street layout, merged into a lit `body` and an unlit `glow` geometry. `kit.tsx`: `House`, `Church`, `Station`, `Tree`, `Town`, `Ground`, `TownLights`. `palette.ts`: brand-based colours. |
| Sound | `apps/web/src/lib/feedback.ts` | `playCue("correct" \| "xp" \| "levelUp")`: Web Audio tones, only when sound is on. |
| Settings | `apps/web/src/components/account/motion-sound-settings.tsx` | The "Motion and sound" section of Settings: 3D level (Automatic, Full detail, Balanced, Light, Off) and sound (Off, On). |
| Mobile | `apps/mobile/src/lib/motion.ts` | Reanimated timing and spring presets with the same durations and curve, all following the device's reduce-motion setting. `expo-haptics` comes in stage 9. |

### Decisions made in stage 2

- **Decorative and working scenes differ under reduced motion.** A decorative scene (the
  landing hero) keeps its still picture. A scene people use to get somewhere (the learning
  world) passes `decorative={false}` and still loads, with camera moves cut and no ambient
  motion, because hiding it would hide part of the app.
- **A scene is a module with a default export** taking `SceneProps`. `SceneHost` keeps one
  lazy component per module for the life of the page.
- **Two draw calls per town.** Buildings are merged with vertex colours; lit windows and
  clocks go in a separate unlit geometry so they glow at dusk without bloom.
- **Fiber's own context loss is not a failure.** Fiber forces the WebGL context lost when it
  disposes a canvas after unmount. `SceneCanvas` ignores a loss after unmount; without this,
  turning 3D off and on again left the scene marked as failed (found in the browser check).

## Stages and what each adds

| Stage | Adds | Depends on |
| --- | --- | --- |
| 2 | **Done.** The shared parts above, with tests for the presets, count-up, quality selection, preferences, sound, `SceneHost` and the architecture builders | the installs in INSTALLATION_PLAN.md |
| 3 | The landing hero scene: an evening German town with a castle on the hill, a slow camera drift, a scroll-driven camera path and the photo fallback | `SceneHost`, the architecture parts |
| 4 | Dashboard motion: count-up XP, ring fills, streak flame, card hover lift, staggered entrance. CSS and `useCountUp` only, within the 410 KB budget. | presets |
| 5 | The learning world: five level districts (A1 village, A2 city, B1 cultural, B2 professional, C1 academic), each a scene with lesson hotspots, unlocked from real course progress (`/v1/progress/lessons`) | `SceneHost`, architecture parts, stage 10's level and unlock data |
| 6 | The gamification UI: XP history, level, quests, achievements, opt-in leaderboard | stage 10's APIs |
| 7 | Vocabulary rooms (kitchen, restaurant, city): selectable objects showing the word, article, plural, meaning, example and audio from `/v1/vocabulary`, with "Study" adding the word to spaced-repetition review | `SceneHost`, the vocabulary API |
| 8 | AI tutor presence, typing and streaming entrances, a live speaking waveform (Web Audio analyser), the exam countdown and the results transition | presets |
| 9 | Mobile: Reanimated presets, haptics, a 2D world map, flashcard swipe; 3D only if a device test passes | Expo installs |
| 10 | Backend: an XP ledger, levels, quests, an opt-in leaderboard and rewards (below) | — |
| 11 | Playwright checks (reduced motion, fallback, keyboard), a memory check after leaving scenes, the budgets | everything |

## Gamification on the server (stage 10)

The rules already in `engagement/rules.py` remain the only way XP is earned. New parts extend
them rather than replace them:

| Part | How it is calculated | Stored |
| --- | --- | --- |
| XP ledger | One row per learner, day and source (`lessons`, `writing` and so on), recalculated from activity counts. It is unique on (user, day, source), so reprocessing updates the row instead of adding one. | `xp_ledger` (audit history) |
| Levels | A fixed curve over total XP (for example level *n* needs 50·n² XP), worked out from the ledger | nothing new |
| Quests | Daily and weekly definitions, such as "review 30 cards" or "write one text", checked against the same activity counts. Completion grants a fixed XP bonus once per period, with a unique key on (user, quest, period). | `quest_definitions`, `quest_progress` |
| Leaderboard | Opt-in, off by default, pseudonymous display names, weekly XP from the ledger only, within a learner's group or friends; reportable and excluded when the anti-abuse caps trip | `leaderboard_membership`, privacy setting on the profile |
| Rewards | Themes and profile decorations unlocked by levels and achievements, never sold | `reward_definitions`, `user_rewards` |

Every write is idempotent and audited, and every endpoint is validated. The client reads
results; it never posts amounts.
