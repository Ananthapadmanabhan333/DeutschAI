# DEUTSCHAI: GRAND OPEN WORLD — Technical Architecture

## 1. Studio System Overview
DeutschAI: Grand Open World transforms the existing Next.js 16 + React 19 + FastAPI + Supabase platform into a playable GTA-inspired 3D German language-learning open world while preserving 100% of existing APIs, authentication, courses, progress persistence, and automated tests.

## 2. 20-Module Engine Architecture (`apps/web/src/lib/universe/`)
| Module | File | Responsibility |
|---|---|---|
| `GameEngine` | `game-engine.ts` | Orchestrates quality profiles (`ultra`/`high`/`medium`/`low`/`mobile`), cinematic intro state, pause state, and lifecycle hooks |
| `WorldManager` | `nav-core.ts` | Active spatial realm state, persisted user preferences, onboarding & intro replay state |
| `SceneManager` | `managers.ts` | Adaptive LOD, DPR, shadow, fog, particle & post-processing budgets per quality tier |
| `DistrictManager` | `game-engine.ts` | 8 interconnected German districts (Residential, City Centre, Transportation, University, Business, Healthcare, Cultural, Park) |
| `AssetManager` | `managers.ts` | Procedural PBR material presets, zero-network geometry pooling, glTF/Draco/KTX2 pipeline hooks |
| `CharacterManager` | `game-engine.ts` | Third-person avatar customization (outfit, coat, accent, car paint) & locomotion speeds |
| `CameraManager` | `game-engine.ts` | GTA-style aerial-to-street intro flight curve, damped chase camera, orbit & sensitivity controls |
| `PhysicsManager` | `game-engine.ts` | Deterministic AABB building collision sliding, ground detection, world boundary clamping |
| `NPCManager` | `managers.ts` | 10 German residents (waiters, shopkeepers, doctors, professors, train staff, recruiters, neighbours) + Tutor mood sync |
| `DialogueManager` | `game-engine.ts` | Dual-mode Learning Mode (inline corrections) vs. Immersion Mode (post-dialogue debrief) |
| `InteractionManager` | `managers.ts` | Proximity triggers (`E`), raycast hover/selection, keyboard focus cycling |
| `MissionManager` | `managers.ts` | Main, side, daily & 6-step educational Café mission (`ORDER FOOD`) with rubric assessment |
| `AcademyManager` | `managers.ts` | 6 distinct 3D CEFR campus pavilions (`A1–C2`) & 7 enterable room interiors |
| `LessonManager` | `managers.ts` | Interactive 3D Apartment & multi-environment German vocabulary objects (`der Tisch`, `die Lampe`, etc.) |
| `AIManager` | `managers.ts` | Real FastAPI `/v1/ai/*` SSE conversation & tool execution bridge |
| `AudioManager` | `managers.ts` | Procedural ambient city soundscapes, tactile Web Audio cues, and German `de-DE` TTS |
| `MapManager` | `game-engine.ts` | Interactive zoomable/pannable city map, GPS beacon coordinates, district fast travel |
| `ProgressManager` | `managers.ts` | Live FastAPI progress (`useInsights`, `useMotivation`, `useLessonProgress`, `useReviewStats`) → 3D Progress Globe & Grammar Tree |
| `SaveManager` | `game-engine.ts` | Local + backend progress synchronization for player coordinates, discovered districts & completed missions |
| `SpatialUIManager` | `game-engine.ts` | In-world `<Html>` hologram z-index layering, high-contrast spatial text & captions |

## 3. 5 Quality Profiles (100% 3D at Every Tier)
| Profile | DPR | Shadows | Postprocessing (Bloom + Vignette) | Particle Budget |
|---|---|---|---|---|
| `ultra` | `[1, 2]` | Soft PCF | Enabled (Bloom + Vignette) | 160 |
| `high` | `[1, 1.75]` | Soft PCF | Enabled (Bloom) | 120 |
| `medium` | `[1, 1.5]` | Off | Off | 72 |
| `low` | `[1, 1.15]` | Off | Off | 36 |
| `mobile` | `[1, 1.25]` | Off | Off | 32 |
