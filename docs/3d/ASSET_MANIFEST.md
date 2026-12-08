# DeutschAI 3D Asset Manifest

All 3D geometry and atmospheric audio cues are **100% procedurally generated in code** with zero external copyrighted models, zero raster textures, and zero third-party licensing risk.

| Asset / Builder | File Location | Vertex Budget | Textures | Environment(s) | Compression / Loading | License |
| --- | --- | --- | --- | --- | --- | --- |
| Procedural German Town & Castle | `apps/web/src/components/three/architecture/geometry.ts` | < 70,000 verts (merged into 2 draw calls) | Vertex-colored (0 KB textures) | Landing, Learning Map | Lazy dynamic JS chunk | Original (DeutschAI) |
| Landscape, Hill, Range, Sky, Clouds | `apps/web/src/components/three/architecture/landscape.ts` | Included in scene budgets | Vertex-colored | Landing, Map, Showcase | Lazy dynamic JS chunk | Original (DeutschAI) |
| CEFR District Landmarks (Museum, Office, University) | `apps/web/src/components/three/architecture/landmarks.ts` | < 30,000 verts/district | Vertex-colored | Learning Map, Dashboard, Courses | Lazy dynamic JS chunk | Original (DeutschAI) |
| Berliner Dom & Monschau Valley | `apps/web/src/components/three/scenes/landmark-showcase-scene.tsx` | < 20K (Dom) / < 35K (Valley) | Vertex-colored | Auth, Onboarding, Exams | Lazy dynamic JS chunk | Original (DeutschAI) |
| Vocabulary Room Objects & Shells | `apps/web/src/components/three/architecture/rooms.ts` | < 60,000 verts/room | Vertex-colored | Vocabulary Rooms | Lazy dynamic JS chunk | Original (DeutschAI) |
| 5 Playable Simulator Interiors & Props | `apps/web/src/components/three/scenes/simulator-scene.tsx` | ~3,500–8,000 verts/env | Vertex-colored | `/world/[env]` | Lazy dynamic JS chunk | Original (DeutschAI) |
| `TutorCharacter3D` Figurine Rig | `apps/web/src/components/three/architecture/tutor-character.tsx` | ~1,100 verts | Vertex-colored | `/world/[env]` | Lazy dynamic JS chunk | Original (DeutschAI) |
| Atmospheric FX (`SunCorona`, `SoaringBirds`, `StreetLanterns`, `ShimmeringWater`, `GoldenFireflies`, `CompletionCrown`) | `apps/web/src/components/three/architecture/ambient-fx.tsx` | Instanced (< 2,500 verts) | Unlit / vertex | All 3D scenes | Shared chunk | Original (DeutschAI) |
| Web Audio UI/Learning Cues | `apps/web/src/lib/feedback.ts` | N/A (procedural Web Audio) | None | Global (opt-in) | 0 KB audio files | Original (DeutschAI) |

*Note: When custom Blender GLB/GLTF models are introduced in future phases, they will be stored under `apps/web/public/assets/3d/` with Draco compression and KTX2 textures and recorded in this manifest.*
