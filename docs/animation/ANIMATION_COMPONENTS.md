# DeutschAI Animation Components Reference

| Component / Hook | Path | Responsibility |
| --- | --- | --- |
| `SceneHost` | `apps/web/src/components/three/scene-host.tsx` | Lazy WebGL loader, viewport/visibility pause, error boundary, Activity route recovery |
| `SceneCanvas` | `apps/web/src/components/three/scene-canvas.tsx` | Standardized R3F `<Canvas>`, DPR/shadow quality binding, first-frame callback, context disposal |
| `TutorCharacter3D` | `apps/web/src/components/three/architecture/tutor-character.tsx` | 6-state procedural 3D AI Tutor character (`idle`, `listening`, `thinking`, `speaking`, `success`, `encouragement`) |
| `ambient-fx.tsx` | `apps/web/src/components/three/architecture/ambient-fx.tsx` | `SunCorona`, `SoaringBirds`, `StreetLanterns`, `ShootingStar`, `ShimmeringWater`, `GoldenFireflies`, `TwilightStars`, `ChimneySmoke`, `WaypointBeacon`, `JourneyTrain`, `PathParticles`, `WarmSteam`, `RoomDustMotes`, `SelectionHalo`, `CompletionCrown` |
| `LevelSceneCard` | `apps/web/src/components/brand/level-scene-card.tsx` | Interactive 3D CEFR district plinth for Dashboard and Courses |
| `LandmarkShowcase` | `apps/web/src/components/brand/landmark-showcase.tsx` | Lazy 3D Berliner Dom & Monschau Valley wrapper for Auth, Onboarding, and Exams |
| `SentenceBracketLab` | `apps/web/src/components/learning/sentence-bracket-lab.tsx` | Animated German V2 / *Satzklammer* / *Nebensatz* word-order visualiser |
| `WorldSimulator` | `apps/web/src/components/world/world-simulator.tsx` | Playable 3D Simulator Studio binding `SimulatorScene` + live SSE `RolePlay` |
| `useCountUp` / `useSeenCount` | `apps/web/src/lib/use-count-up.ts`, `use-seen-count.ts` | Accessible delta-aware numeric counters |
| `playCue` | `apps/web/src/lib/feedback.ts` | Opt-in procedural Web Audio cues (`correct`, `error`, `xp`, `levelUp`, `select`, `transition`, `achievement`) |
