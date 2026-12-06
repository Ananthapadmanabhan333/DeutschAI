# Performance guide

How the 3D and animation work stays fast, and the numbers to check a change against. The
rules come from [ANIMATION_ARCHITECTURE.md](ANIMATION_ARCHITECTURE.md); this page holds the
measurements.

## Bundle budgets

`pnpm --filter @deutschai/web check:bundle` fails CI when a page's initially loaded
JavaScript (gzip) passes its budget. 3D code never counts against it, because it only loads
in a separate chunk once a scene is about to appear.

| Page | Before stage 1 | After stage 2 | After stage 3 | After stage 4 | After stage 5 | Budget |
| --- | --- | --- | --- | --- | --- | --- |
| Landing (`/`) | 294 KB | 294 KB | 296 KB | 296 KB | 296 KB | 300 KB |
| Sign-in | 378 KB | 378 KB | 379 KB | 379 KB | 378 KB | 400 KB |
| Dashboard | 404 KB | 404 KB | 404 KB | 405 KB | 405 KB | 410 KB |
| Progress | 393 KB | 393 KB | 393 KB | 393 KB | 393 KB | 410 KB |
| Plans | 397 KB | 397 KB | 398 KB | 398 KB | 398 KB | 410 KB |
| Learning map (`/courses/map`) | | | | | 394 KB | 410 KB |
| Achievements (after stage 6) | | | | | 394 KB | 410 KB |
| Vocabulary rooms (`/vocabulary/rooms`) | | | | | 392 KB (stage 7) | 410 KB |

Stage 3 added `SceneHost` and its helpers to the landing page (2 KB); the 1 KB on sign-in and
plans is shared code moving between chunks. The landing page now has 4 KB left.

Stage 4's dashboard motion is CSS (keyframes in `globals.css`) plus `useCountUp`,
`useSeenCount` and the entrance helpers: 1 KB. The dashboard now has 5 KB left.

Stage 5 added the learning map page, now budgeted. `useCourseDetails` (React Query's
`useQueries`) lives in its own module, `lib/api/course-details.ts`: in `queries.ts` it put
1 KB on every signed-in page. The map scene's own chunk is 4 KB gzipped; three.js and Fiber
come from the same 245 KB chunk as the landing hero, fetched only when the map is on screen
with 3D on.

The landing scene's own chunk, fetched only when the hero is on screen with 3D on, is
**249 KB gzipped**, nearly all of it three.js and Fiber (Fiber registers every three.js
class, so it cannot be tree-shaken). Later scenes share that chunk's libraries.

Code that pages may import without cost: `lib/motion.ts` (Motion types only), `use-count-up.ts`,
`device-preferences.ts`, `feedback.ts`, `components/three/quality.ts` and `scene-host.tsx`.
None of them imports three.js, Fiber or Motion's runtime. Only scene modules, loaded through
`SceneHost`, import `scene-canvas.tsx` and the architecture kit.

Checked in the browser: with 3D turned off, the scene module is never fetched; only its small
loader stub is.

## Quality levels

| Level | Pixel ratio | Shadows | Antialiasing | Optional props | Chosen automatically when |
| --- | --- | --- | --- | --- | --- |
| Low | 1 | no | no | 40% | data saver on, 4 or fewer CPU cores, or 2 GB of memory or less |
| Medium | up to 1.5 | no | yes | 70% | everything else; a touch device never goes above medium |
| High | up to 2 | yes (1024 px map) | yes | 100% | 8 or more cores, 8 GB or more (or unknown), no touch screen |

Learners can override the level, or turn 3D off, in Settings, "Motion and sound". The choice
is saved on the device.

## Scene cost

Measured on the procedural town (`layoutTown` with default options):

| Detail | Placements | Vertices (lit) | Vertices (glow) | Draw calls |
| --- | --- | --- | --- | --- |
| 0.4 (low) | 20 | 20,682 | 3,864 | 2 |
| 0.7 (medium) | 26 | 21,594 | 3,864 | 2 |
| 1 (high) | 31 | 22,386 | 3,864 | 2 |

One timbered house is 1,950 vertices; the church is 714. A test fails if the whole town ever
passes 60,000 vertices.

### The landing hero (stage 3)

Ten draw calls: sky, mountains, clouds, ground and road, hill with its trees, castle (lit and
glowing parts), town (lit and glowing parts). At the highest detail the whole scene is under
70,000 vertices, and a test fails if it passes that. The frame loop runs continuously while
the hero is on screen (the camera drifts), and stops when it scrolls away or the tab is
hidden. Not loaded at all under reduced motion, with data saver on, without WebGL or with 3D
off.

### Dashboard motion (stage 4)

Measured frame by frame in the browser: the entrance's six blocks finish within about 650 ms
of the page appearing; the ring, the minutes and the XP count finish at 600 ms; the flame
stops after about 2.7 s. Every animation is opacity, `translate`, `scale`, `rotate` or the
ring's `stroke-dashoffset`, so nothing triggers layout.

### Tutor, speaking and listening (stage 8)

No page's first load changed: after stage 8 the landing page is 296 KB, sign-in 378 KB, the
dashboard 405 KB (the countdown's figure and track reuse `useCountUp` and `animate-fill-bar`,
already there), progress 393 KB, plans 398 KB and the learning map 394 KB. The tutor,
speaking and exam pages are not prerendered, so the budget script does not measure them;
their additions are two small components and CSS classes. The recorder is lighter while
recording than before: it no longer re-renders every frame, and the waveform draws on its
own canvas (a bar every third frame) and stops with the recording.

### The learning map (stage 5)

About 60,000 vertices at the low level and 65,000 at the highest (A1's village is the
largest district at 22,000); a test fails past 150,000, and each district past 30,000. About
sixteen draw calls: sky, mountains, ground, paths, hill, the ring, and each district's lit
body and windows (a locked district is one). The frame loop is `demand`: it renders while the
camera glides and then stops, so an idle map costs nothing.

### The vocabulary rooms (stage 7)

The page is 392 KB of 410 (budgeted from stage 7); every other page is as after stage 5. The
room scene's own chunk is 7 KB gzipped, plus the shared three.js chunk, fetched only with 3D
on; with 3D off only the 1 KB loader stub is fetched (checked in the browser). Measured with
every object shown, at the highest detail:

| Room | Room shell (vertices) | Objects (vertices) | Draw calls |
| --- | --- | --- | --- |
| Kitchen | 2,400 | 8,466 | 19 |
| Restaurant | 6,744 | 8,952 | 18 |
| City | 11,460 (10,596 at low) | 14,394 | 15, plus sky, mountains and ground |

A test fails if a room with all its objects passes 60,000 vertices. Each object is its own
mesh so it can be clicked and lit; the frame loop is `demand`, so an idle room costs nothing.

## Rules for scenes

1. One canvas per screen, through `SceneHost` and `SceneCanvas`.
2. `frameloop="demand"`: render on change. A scene that animates on its own passes
   `ambient`, and must pass `ambient={false}` under reduced motion.
3. Rendering stops (`frameloop="never"`) when the scene is off screen or the tab is hidden.
4. Merge static geometry. Repeated buildings go through `buildPlacements`, not one mesh each.
5. Geometries passed as props are disposed by their owner (`useBuilt` in `kit.tsx`). Fiber
   disposes only what JSX creates.
6. No post-processing, no HDR environment maps, no real-time reflections.
7. No `setState` inside `useFrame`; mutate through refs.

## Still to measure

- Frame time on an average Android phone and a low-end laptop: no device has been tested
  yet (stage 9 and stage 11). The landing hero renders every frame while on screen; if a
  phone struggles, the low level should render it at 30 frames a second.
- ~~Memory after entering and leaving scenes repeatedly~~: measured in stage 11 by
  `e2e/animation.spec.ts`. Every WebGL context is released after leaving the learning map,
  four visits in a row, and the heap settles. Two fixes made this true: hidden routes now
  release their renderer, and revealed ones mount a fresh canvas.
