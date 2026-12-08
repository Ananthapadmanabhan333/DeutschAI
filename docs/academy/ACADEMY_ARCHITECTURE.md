# DeutschAI Academy & Intelligence Architecture (`ACADEMY_ARCHITECTURE.md`)

**Date:** 8 December 2026  
**Branch:** `feature/animation`  
**Route:** `/academy` (Unified A1–C2 Academy, Grammar KB, Vocab/Verb Mastery, Adaptive Intelligence & Content QA)

---

## 1. Repository Audit Findings (Preserved & Extended)

| Subsystem | Existing Production Implementation | Extension Strategy |
| --- | --- | --- |
| **Backend Content & CMS** | `backend/src/deutschai/modules/content/` (`api.py`, `admin_api.py`, `models.py`, `scoring.py`, `exam_blueprints.py`, `exam_papers.py`, `audio.py`) | Preserved verbatim; frontend Academy consumes `/v1/courses`, `/v1/grammar`, `/v1/vocabulary`, `/v1/review/stats`, and `/v1/exams/*` |
| **AI Tutor & GraphRAG** | `backend/src/deutschai/modules/tutor/` (`graph_rag.py`, `guard.py`, `scenarios.yaml` with 14 scenarios, SSE `/v1/ai/conversations`) | Academy grammar IDs & vocabulary topics align with `graph_rag.py` nodes and `scenarios.yaml`; clear `Reviewed Curriculum` vs `AI-Generated Practice` provenance markers |
| **Adaptive Learner Model** | `backend/src/deutschai/modules/insights/` (`model.py`, `practice.py`, `/v1/mistakes/summary`, `/v1/recommendations`) | Academy Adaptive Intelligence panel reads live `useMistakeSummary()`, `useReviewStats()`, and `useMe()` to map real backend weaknesses directly to Academy grammar lessons, Reference Lab drills, and Open-World 3D missions |
| **Linguistic Reference Data** | `apps/web/src/lib/german-reference.ts` (gender suffix rules, weak/mixed/strong declensions, 32 verbs, modal particles, false friends) + `level-study-kits.ts` (A1–C1) | Unified with new canonical `apps/web/src/lib/academy-curriculum.ts` (full A1–C2 curriculum catalog, 12-field Grammar KB, 44-collection vocabulary structure, Goethe/telc/TestDaF/ÖSD paths, and automated `validateAcademyContent()` engine) |
| **DeutschAI World Integration** | `/world/city` (`open-world.ts`) & `/world/[env]` (`simulators.ts` — 6 interiors) | Missions & 3D interiors link directly to canonical Academy grammar IDs (`/academy?grammar=...`) so curriculum rules live in one canonical source |

---

## 2. Canonical Data & Intelligence Flow

```text
[Canonical Curriculum & Grammar KB] (backend content DB + academy-curriculum.ts + german-reference.ts)
        │
        ├──► Validation Gate (`validateAcademyContent()` in Vitest CI)
        │       └── Checks: articles, plurals, duplicate lemmas, CEFR tags, answer keys, explanations
        │
        ├──► DeutschAI Academy UI (`/academy`, `/courses`, `/grammar`, `/vocabulary`, `/lab`, `/exams`)
        │       ├── 71-Course A1–C2 Curriculum Explorer (honest `ready` / `in_progress` / `planned` status)
        │       ├── 12-Field Deep Grammar Knowledge Base + Interactive Exercises
        │       ├── Structured Vocabulary & der/die/das + Verb Conjugation Drills
        │       ├── Live Adaptive Weakness Recommender (backed by `/v1/mistakes/summary`)
        │       └── Goethe, telc, TestDaF & ÖSD Preparation Matrix
        │
        ├──► GraphRAG AI Tutor (`/v1/ai/conversations` + `graph_rag.py` + `guard.py`)
        │       └── Grounded explanations + inline grammar correction + provenance labelling
        │
        └──► DeutschAI World (`/world/city` + `/world/[env]`)
                └── Every 3D mission & interior links back to its canonical Academy grammar & vocabulary topic
```
