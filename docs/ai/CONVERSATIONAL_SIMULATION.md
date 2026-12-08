# DeutschAI 3D Conversational Simulation Architecture

## Live Backend Integration (Zero Mock AI)

All five playable 3D simulator environments (`/world/cafe`, `/world/station`, `/world/supermarket`, `/world/university`, `/world/office`) connect directly to the real FastAPI AI Tutor engine (`backend/src/deutschai/modules/tutor/`):

| 3D Environment | CEFR | AI Character | Backend Scenario Code | API Flow |
| --- | --- | --- | --- | --- |
| `/world/cafe` (*das Café*) | A1 | Lukas (*der Kellner*) | `restaurant` | `POST /v1/ai/conversations` → SSE `/v1/ai/conversations/{id}/messages` |
| `/world/station` (*der Bahnhof*) | A2 | Frau Weber (*die Schaffnerin*) | `travel` | `POST /v1/ai/conversations` → SSE `/v1/ai/conversations/{id}/messages` |
| `/world/supermarket` (*der Supermarkt*) | A1 | Hannah (*die Verkäuferin*) | `shopping` | `POST /v1/ai/conversations` → SSE `/v1/ai/conversations/{id}/messages` |
| `/world/university` (*die Universität*) | C1 | Prof. Dr. Becker (*der Professor*) | `university` | `POST /v1/ai/conversations` → SSE `/v1/ai/conversations/{id}/messages` |
| `/world/office` (*das Büro*) | B2 | Frau Lindner (*die Personalreferentin*) | `job_interview` | `POST /v1/ai/conversations` → SSE `/v1/ai/conversations/{id}/messages` |

## Real-Time Character State Binding

`RolePlay` (`apps/web/src/components/tutor/role-play.tsx`) emits live `CharacterMood` transitions to `WorldSimulator` → `SimulatorScene` → `TutorCharacter3D`:

- **Learner drafting / speaking into `<VoiceInput>`:** `listening` (attentive forward lean, sky-blue aura)
- **Request in flight (`sending && !streaming`):** `thinking` (thoughtful head tilt, orbiting gold spheres)
- **SSE `delta` chunks streaming:** `speaking` (natural gesture cadence, rhythmic head articulation, gold aura)
- **Inline grammar `feedback` event:** `encouragement` (supportive tilt while `<CorrectionView>` highlights mistakes cleanly)
- **Mission start / positive turn:** `success` (celebratory nod + emerald aura)

## Honesty & Grounding Rules

- Every AI response traverses the backend's German Linguistic GraphRAG engine (`graph_rag.py`) using the learner's real CEFR level and mistake history.
- Voice input uses the real speech transcription service; pronunciation clarity scoring is never fabricated when audio analysis is unavailable.
- XP is calculated exclusively on the server from persisted conversation turns and learning events.
