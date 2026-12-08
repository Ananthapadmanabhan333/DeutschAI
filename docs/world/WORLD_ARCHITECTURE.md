# DeutschAI Open-World Architecture (`WORLD_ARCHITECTURE.md`)

**Date:** 8 December 2026  
**Status:** Vertical Slice Active (`feature/animation`)  
**Route:** `/world/city` (Open-World 3D German City) + `/world/[env]` (6 Playable 3D Interiors)

---

## 1. Existing Repository Audit Summary

| Layer | Existing Stack & Contracts Preserved | Open-World Integration Strategy |
| --- | --- | --- |
| **Web Frontend** | Next.js 16.5 (App Router, Turbopack, Cache Components), React 19, Tailwind CSS v4, TypeScript strict | Dynamically import `open-world-scene.tsx` via `SceneHost` so zero Three.js bytes leak into `index`, `dashboard`, or other budgeted routes |
| **3D Engine** | Three.js `0.187`, `@react-three/fiber` `9.8`, `@react-three/drei` `10.7`, `SceneCanvas` (`cinematic` ACES Filmic + zero-network PMREM studio IBL), `cinematic-fx.tsx` GLSL shaders | Modular `components/three/open-world/` directory separating city geometry, character controller, collision physics, living NPCs, weather, and radar HUD |
| **Backend API** | FastAPI (`backend/src/deutschai`) deployed via Vercel Services (`/v1/ai/conversations`, `/v1/vocabulary`, `/v1/courses`, `/v1/progress`, `/v1/motivation`) | Every Open-World NPC and enterable interior maps directly to a real `scenarios.yaml` code (`restaurant`, `travel`, `shopping`, `university`, `job_interview`, `hospital_handover`, `apartment_viewing`, `buergeramt`, `free_conversation`, `beginner`, `daily_life`, `exam_practice`) |
| **Auth & Routing** | Supabase SSR + fail-closed `route-access.ts` (`APP_SECTIONS` already protects `/world/*`) | `/world/city` and `/world/clinic` automatically inherit fail-closed session protection |
| **Design System** | Deep Emerald `#173C30`, Dark Emerald `#102B23`, Warm Ivory `#F7F2E9`, Champagne Gold `#D7B56D`, Terracotta `#B85C38`, Playfair Display + Inter | Realistic European architectural silhouette aesthetic inspired by Berlin, Munich, Hamburg, Frankfurt, and Heidelberg — zero childish cartoons or external copyrighted IP |
| **Performance** | `check-bundle.mjs` enforces gzip caps across 8 core routes; `quality.ts` defines `high`, `medium`, `low` tiers | Lazy-loaded interiors, instanced trees/streetlamps/windows/weather particles, circle-vs-AABB collision, 3 user-selectable quality modes (`High`, `Balanced`, `Performance`), and full 2D Interactive City Map fallback |

---

## 2. Clean Separation of Concerns

```text
apps/web/src/
├── lib/
│   ├── open-world.ts          # Pure TypeScript domain model (0 Three.js imports):
│   │                          #   8 Districts, 24+ Buildings + AABB colliders, 10 Living NPCs,
│   │                          #   8 Educational Missions, Avatar presets, Save-State persistence,
│   │                          #   Circle-vs-AABB collision solver, objective evaluator
│   ├── open-world.test.ts     # Vitest suite verifying districts, colliders, NPCs, missions, save state
│   ├── simulators.ts          # 6 Playable 3D interiors (Café, Station, Supermarket, University, Office, Clinic)
│   └── soundscape.ts          # Zero-file Web Audio ambient soundscapes
├── components/
│   ├── three/
│   │   ├── open-world/
│   │   │   ├── player-avatar.tsx   # Third-person customizable avatar + WASD/Mobile/Gamepad controller
│   │   │   └── city-world.tsx      # 8-District procedural German metropolis, tram, pedestrians, NPCs, weather
│   │   └── scenes/
│   │       ├── open-world-scene.tsx # Third-person camera rig, radar minimap, proximity HUD, mobile joystick
│   │       └── simulator-scene.tsx  # 6 Enterable 3D interiors (now including Healthcare Clinic & Pharmacy)
│   └── world/
│       ├── open-world-explorer.tsx  # Game UX shell: Live AI NPC dialogue (Learning/Immersion modes),
│       │                            #   Interactive 2D Fast-Travel Map, Mission Log, Avatar Studio, 2D Fallback
│       └── world-simulator.tsx      # Playable interior studio (AI Mission + 3D Drill + 3D Props)
└── app/(app)/world/
    ├── page.tsx               # World Hub launching Open-World City + all 6 3D Interior Simulators
    ├── city/page.tsx          # Dedicated Open-World 3D German City route
    └── [env]/page.tsx         # Dynamic playable interior route (cafe, station, supermarket, university, office, clinic)
```

---

## 3. Eight Interconnected German City Districts

| # | District | German Name | Architectural Inspiration | Enterable 3D Interior / Live Backend Scenarios |
| --- | --- | --- | --- | --- |
| 1 | Residential | `Wohnviertel` | Heidelberg & Munich residential gables, bakery, supermarket, park | `/world/supermarket` (`shopping`), `apartment_viewing`, `daily_life` |
| 2 | City Centre | `Altstadt & Zentrum` | Munich Marienplatz & Berlin Mitte cafés, Rathaus, market square | `/world/cafe` (`restaurant`), `buergeramt` |
| 3 | Transportation | `Verkehrsknoten` | Berlin Hauptbahnhof vaulted canopy, Regionalbahn, taxi stand | `/world/station` (`travel`) |
| 4 | Educational | `Bildungscampus` | Heidelberg sandstone university dome, library, language institute | `/world/university` (`university`, `academic_colloquium`) |
| 5 | Business | `Geschäftsviertel` | Frankfurt & Berlin glass towers, coworking, conference centre | `/world/office` (`job_interview`, `professional`) |
| 6 | Cultural | `Kulturquartier` | Berlin Museum Island colonnade, theatre, historic spire | `free_conversation` (Museum Curator) |
| 7 | Healthcare | `Gesundheitszentrum` | Berlin Charité ivory/terracotta clinic & green Apotheke | `/world/clinic` (`hospital_handover`) |
| 8 | Recreation | `Freizeitpark` | Munich Englischer Garten stadium, swimming pool, river park | `beginner`, `exam_practice` |

---

## 4. Gameplay, Controls & Accessibility Architecture

- **Desktop Controls:** `W A S D` / Arrow Keys move relative to camera yaw, `Shift` sprints, `Space` jumps, `E` / `Enter` interacts with nearby NPC or enters building portal, Mouse Drag orbits camera, Scroll Wheel zooms.
- **Mobile Controls:** Dedicated on-screen translucent thumb joystick (bottom-left), touch-drag anywhere on canvas to orbit camera, tap `Talk / Enter` and `Jump` action buttons (bottom-right).
- **Gamepad Support:** Polls `navigator.getGamepads()` inside `useFrame` (left stick movement, right stick camera orbit, A/Cross jump, X/Square interact).
- **Accessibility & 2D Fallback:** Learners can open the **Interactive City Map (`M`)** at any time to fast-travel straight to any district, launch any NPC conversation, or enter any interior without walking, and non-WebGL / reduced-motion devices render a full-featured interactive 2D city explorer.
