# DeutschAI Academy ↔ World API Integration Spec (`API_INTEGRATION_SPEC.md`)

## Canonical Shared Endpoints & Adapters

1. **Existing Production Backend APIs (`backend/src/deutschai`):**
   - `GET /v1/courses`, `GET /v1/courses/{id}`, `GET /v1/lessons/{id}`, `GET /v1/progress` — canonical curriculum & lesson progress.
   - `GET /v1/grammar`, `GET /v1/vocabulary`, `GET /v1/review/stats`, `POST /v1/review/cards` — canonical grammar, lexicon, and SRS review queue.
   - `POST /v1/ai/conversations`, `POST /v1/ai/conversations/{id}/messages` (SSE) — GraphRAG-grounded AI Tutor & Open-World NPC dialogues (`scenarios.yaml`).
   - `GET /v1/mistakes/summary`, `GET /v1/recommendations` — live adaptive weakness detection driving Academy study recommendations.
   - `GET /v1/exams/blueprints`, `GET /v1/exams/papers`, `GET /v1/exams/readiness` — Goethe/telc timed mock exams.
   - `POST /v1/admin/content/*` (`content/admin_api.py`) — CMS course/module/lesson/vocabulary authoring.

2. **Academy ↔ DeutschAI World Canonical Bridge:**
   - Every Open-World Mission (`open-world.ts`) and 3D Interior (`simulators.ts`) links by ID to its canonical Academy Grammar Topic (`/academy?grammar=<id>`) and Vocabulary Collection (`/academy?collection=<id>`).
   - Every Academy Vocabulary entry that corresponds to a physical prop in DeutschAI World carries `worldInteriorId` + `worldObjectKey` (e.g., `der Kaffee` → `/world/cafe`, `der Fahrkartenautomat` → `/world/station`, `das Rezept` → `/world/clinic`), eliminating duplicated content definitions.
