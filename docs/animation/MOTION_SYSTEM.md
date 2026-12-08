# DeutschAI Motion System

## Motion Hierarchy

1. **CSS first (`globals.css`, `tokens.css`):** Entrances (`animate-enter`), progress ring fills (`animate-fill-ring`), progress bar fills (`animate-fill-bar`), streak flame flicker (`animate-flicker`), subtle hover elevation (`hover-lift`). Zero JS bundle overhead.
2. **Lightweight hooks (`useCountUp`, `useSeenCount`):** `requestAnimationFrame` numeric count-ups that animate only genuine deltas (e.g., server-verified XP gained since last visit).
3. **React Three Fiber `useFrame` damping:** Frame-rate-independent exponential damping (`MathUtils.damp`) for camera glides, drag-orbit inertia, sliding train doors, prop hover lifts, and 3D character articulation.
4. **Reduced-Motion Contract (`prefers-reduced-motion: reduce`):**
   - All CSS transitions and animations disable cleanly.
   - `useCountUp` jumps immediately to the target value.
   - Interactive 3D scenes cut camera transitions instead of gliding and disable ambient bobbing/particle drift (`ambient={false}`).
   - Decorative 3D scenes stay on their instant zero-network architectural diorama.

## Timing & Easing Tokens

- Micro-interactions: `120ms – 200ms`
- Content & panel entrances: `320ms`, `60ms` stagger
- Progress rings & bars: `500ms – 600ms`
- Camera damping stiffness: `2.6 – 6.0` (predictable, zero overshoot nausea)
