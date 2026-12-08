# DeutschAI 3D Performance Guide

See also `docs/animation/PERFORMANCE_GUIDE.md` for historical stage-by-stage measurements.

## Verified Gzip Bundle Budgets (`pnpm --filter @deutschai/web check:bundle`)

| Route | Measured (gzip) | Budget | Headroom |
| --- | --- | --- | --- |
| `/` (`index.html`) | 289 KB | 300 KB | 11 KB |
| `/sign-in` (`sign-in.html`) | 383 KB | 400 KB | 17 KB |
| `/dashboard` (`dashboard.html`) | 406 KB | 410 KB | 4 KB |
| `/progress` (`progress.html`) | 394 KB | 410 KB | 16 KB |
| `/plans` (`plans.html`) | 389 KB | 410 KB | 21 KB |
| `/courses/map` (`courses/map.html`) | 396 KB | 410 KB | 14 KB |
| `/achievements` (`achievements.html`) | 394 KB | 410 KB | 16 KB |
| `/vocabulary/rooms` (`vocabulary/rooms.html`) | 394 KB | 410 KB | 16 KB |

## Mobile & Low-End GPU Safeguards

- **One WebGL canvas per screen** enforced across all learner routes.
- **Zero post-processing passes** (no bloom/DoF render targets); glowing windows and lanterns use unlit vertex-colored secondary meshes (`toneMapped={false}`).
- **Adaptive quality tiers:** Touch devices cap at `medium` (DPR ≤ 1.5, no shadow maps); low-memory/≤4-core devices run `low` (DPR 1.0, 40% particles/trees, no AA).
- **Visibility & intersection pausing:** Hidden tabs and off-screen canvases switch to `frameloop="never"`.
- **Guaranteed WebGL context release:** Unmounting a route calls `gl.dispose()` + `gl.forceContextLoss()`, verified by Playwright (`e2e/animation.spec.ts`).
