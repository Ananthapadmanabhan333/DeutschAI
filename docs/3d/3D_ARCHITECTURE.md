# DeutschAI 3D Architecture

## Single-Entry WebGL Pipeline

Every 3D experience in DeutschAI enters through `SceneHost` (`apps/web/src/components/three/scene-host.tsx`) and renders inside `SceneCanvas` (`apps/web/src/components/three/scene-canvas.tsx`):

1. **Zero-network instant fallback first:** `PhotoPanel` / 2D architectural diorama renders at 0ms (no `<img>` or external JPEG fetches).
2. **Lazy chunk loading:** Three.js and React Three Fiber load strictly via dynamic `import()` when the host enters the viewport (`rootMargin: "200px"`).
3. **Adaptive quality tiers (`quality.ts`):** `low`, `medium`, `high` derived from CPU cores, memory, pointer type, and user Settings override (`sceneQuality`).
4. **Automatic lifecycle cleanup:** Off-screen or background-tab canvases pause (`frameloop="never"`), and route unmounts dispose geometries and force WebGL context release so GPU memory stays flat across navigation.

## Active 3D Scenes (7 Modular Scenes)

| Scene Module | Route(s) | Key Capabilities |
| --- | --- | --- |
| `landing-scene.tsx` | `/` | Evening German town & Burg hill, mood switcher (`Abendrot`/`Nacht`/`Morgen`), drag-orbit, clickable word fly-to |
| `world-scene.tsx` | `/courses/map` | 5 CEFR districts (A1–C1), Regionalbahn train, interactive 3D location hotspots, orbit/zoom, `CompletionCrown` sparks |
| `simulator-scene.tsx` | `/world/[env]` | Playable Café, Railway Station (sliding train doors), Supermarket, University, Office + live animated `TutorCharacter3D` |
| `room-scene.tsx` | `/vocabulary/rooms` | Kitchen, Restaurant, City Square 3D rooms, museum spotlight, drag-inspect, gender-coded article badges |
| `graph-scene.tsx` | `/tutor` | 3D GraphRAG Knowledge Graph Constellation, central `CoreNucleus`, 360° orbit/zoom, dual signal pulses |
| `landmark-showcase-scene.tsx` | `/sign-in`, `/sign-up`, `/onboarding`, `/exams` | Procedural Berliner Dom & Spree riverboat + Monschau River Valley |
| `district-card-scene.tsx` | `/dashboard`, `/courses` | Interactive rotating/draggable 3D CEFR architectural diorama plinth |

## Character Animation System (`tutor-character.tsx`)

`TutorCharacter3D` implements 6 real-time reactive states driven by live SSE Tutor Role-Play and 3D Active-Recall Drills (`idle`, `listening`, `thinking`, `speaking`, `success`, `encouragement`), enhanced with brushed-bronze & porcelain PBR materials, portrait fill illumination, and `VoiceRippleRings`.

## Cinematic Rendering Pipeline (`cinematic-fx.tsx` & `soundscape.ts`)

- **ACES Filmic Tone Mapping + Zero-Network Studio IBL (`SceneCanvas` `cinematic` mode):** Renders a 128px GPU-generated PMREM cubemap from warm ivory, champagne-gold, emerald, and terracotta `<Lightformer>` bounce panels — zero external HDRI files or network fetches.
- **Custom GLSL Shaders (`cinematic-fx.tsx`):**
  - `VolumetricSunbeams` — Fresnel + vertical-attenuation additive god rays pouring through Café/Station/Supermarket/University/Office windows and across the German castle & C1 university hills.
  - `AlpineMistLayer` — Procedural 2D FBM drifting valley fog across `landing-scene.tsx`, `world-scene.tsx`, and `landmark-showcase-scene.tsx`.
  - `CelebrationBurst3D` — Instanced golden confetti/sparkle burst firing at the focused 3D object or AI Tutor upon mastering a 3D Drill or unlocking a Mission Objective.
  - `VoiceRippleRings` — Luminous expanding acoustic rings around `TutorCharacter3D` during speech and active listening.
- **Guided Cinema Tours & Camera Choreography:** `Kino-Tour` (Landing), `Welt-Tour` (A1–C1 World Map), and 4 simulator presets (`Room`, `Tutor cam`, `Object`, `Cinema` crane orbit) + widescreen `Theater` mode.
- **Procedural European Soundscape (`soundscape.ts`):** Zero-file Web Audio atmospheric beds (café murmur, DB-inspired 3-note station chime, alpine dusk breeze) with instant toggle and teardown.
