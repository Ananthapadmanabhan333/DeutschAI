# Performance guide

How the 3D and animation work stays fast, and the numbers to check a change against. The
rules come from [ANIMATION_ARCHITECTURE.md](ANIMATION_ARCHITECTURE.md); this page holds the
measurements.

## Bundle budgets

`pnpm --filter @deutschai/web check:bundle` fails CI when a page's initially loaded
JavaScript (gzip) passes its budget. 3D code never counts against it, because it only loads
in a separate chunk once a scene is about to appear.

| Page | Before stage 1 | After stage 2 | Budget |
| --- | --- | --- | --- |
| Landing (`/`) | 294 KB | 294 KB | 300 KB |
| Sign-in | 378 KB | 378 KB | 400 KB |
| Dashboard | 404 KB | 404 KB | 410 KB |
| Progress | 393 KB | 393 KB | 410 KB |
| Plans | 397 KB | 397 KB | 410 KB |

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
  yet (stage 9 and stage 11).
- Memory after entering and leaving scenes repeatedly (stage 11, Playwright).
