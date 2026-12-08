# DeutschAI Open-World Development Roadmap (`WORLD_DEVELOPMENT_ROADMAP.md`)

| Phase | Scope | Key Deliverables | Verification Gate |
| --- | --- | --- | --- |
| **Phase 1** | Repository Audit & World Architecture | `WORLD_ARCHITECTURE.md`, `WORLD_DEVELOPMENT_ROADMAP.md`, `WORLD_PHASE_PROGRESS.md`, backend `scenarios.yaml` mapping | Existing tests green, zero architecture conflicts |
| **Phase 2** | 3D Rendering Foundation & Third-Person Character Controller | `open-world.ts`, `player-avatar.tsx`, circle-vs-AABB collision solver, WASD + Shift + Space + Mouse Orbit + Mobile Joystick + Gamepad | `open-world.test.ts` collision & domain tests pass |
| **Phase 3** | 8-District Interconnected 3D German City | `city-world.tsx` (Residential, City Centre, Transportation, Educational, Business, Cultural, Healthcare, Recreation), tram, pedestrians, streetlights | 60fps instanced geometry, zero draw-call bloat |
| **Phase 4** | Complete Playable Interiors (All 6 Environments) | Café, Railway Station, Supermarket, University, Office + **NEW Healthcare Clinic & Pharmacy** (`/world/clinic`) | `simulators.test.ts` validates all 6 environments |
| **Phase 5** | Living AI NPC System & Learning / Immersion Modes | 10 street NPCs wired to real FastAPI SSE `/v1/ai/conversations`, Learning Mode (live grammar correction) vs Immersion Mode (deferred feedback) | `tutor.test.tsx` + live SSE streaming intact |
| **Phase 6** | Educational Mission Engine & Save-State Persistence | 8 CEFR missions validated through real German language turns & object discovery, account-scoped save-state persistence | Real objective detection unit tests pass |
| **Phase 7** | Radar Minimap, Interactive Fast-Travel City Map & Waypoints | Rotating GTA-inspired SVG radar minimap, full 2D City Map modal with GPS waypoints & instant fast travel to all 8 districts & 6 interiors | Accessible keyboard & touch navigation |
| **Phase 8** | Atmosphere, Day/Night Cycle & Weather Systems | Abendrot / Sternennacht / Morgenlicht cycle + Clear / Gentle Rain / Alpine Snow weather + European ambient soundscape | Clean shader disposal & reduced-motion pause |
| **Phase 9** | Avatar Customization Studio | Live 3D customization (4 presets + coat, scarf, hair, skin palette) persisted across sessions | Live 3D material updates with zero frame drops |
| **Phase 10** | Optimization, Accessibility, QA & Live Deployment | Quality mode switcher (`High`, `Balanced`, `Performance`), full 2D fallback, `typecheck`, `lint`, `vitest`, `next build`, `check:bundle`, live Vercel deploy | All 8 budgeted routes under gzip cap + live `READY` |
