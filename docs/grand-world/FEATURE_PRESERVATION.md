# DEUTSCHAI: GRAND OPEN WORLD — Feature Preservation Checklist

| Existing System | Verification Status | Integration Strategy |
|---|---|---|
| Next.js 16 App Router + Turbopack (54 routes) | Preserved | All routes compile statically/dynamically; zero routes removed |
| FastAPI Backend (`backend/`) & PostgreSQL DB | Preserved untouched | Consumed via existing `@deutschai/api-client` & 75+ React Query hooks |
| Supabase SSR Auth (`proxy.ts`, `route-access.ts`) | Preserved | Fail-closed protected `(app)` routes; zero-login public `/` & `/play` |
| Courses, Modules, Lessons & Progress (`/courses`, `/lessons/[id]`) | Preserved & 3D-upgraded | Live progress reflected in 3D Academy Campus, 3D Progress Globe & Pause Menu |
| Grammar Academy & Reference Lab (`/grammar`, `/lab`) | Preserved & 3D-upgraded | 3D Case Pillars, `Satzklammer` bridge, 11 categories & `grammar-vocabulary.test.tsx` |
| Vocabulary, SRS Flashcards & Collections (`/vocabulary`, `/review`) | Preserved & 3D-upgraded | 3D Apartment objects + 3D-flip flashcards + real SRS queue |
| AI Tutor SSE Streaming & Tools (`/tutor`, `/tutor/[id]`, `/tutor/ask`) | Preserved & 3D-upgraded | Learning Mode vs. Immersion Mode wired to live `/v1/ai/*` SSE |
| Speaking, Listening, Writing & Mock Exams | Preserved | Accessible from 3D Academy rooms, Pause Menu & spatial portals |
| 100% Free Open Access (`/plans`, billing tests) | Preserved | Zero paywalls or pricing tiers |
| Automated Quality Gates (48 Vitest suites + 8 gzip bundle budgets) | Preserved | Heavy 3D & postprocessing chunks code-split via `next/dynamic` & `SceneHost` |
