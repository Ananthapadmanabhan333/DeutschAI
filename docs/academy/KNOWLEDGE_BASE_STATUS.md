# DeutschAI Knowledge Base Status (`KNOWLEDGE_BASE_STATUS.md`)

**Date:** 8 December 2026  
**Canonical Sources:** Backend PostgreSQL (`content/models.py`), Backend GraphRAG (`tutor/graph_rag.py` + `scenarios.yaml`), Curated Linguistic Reference (`apps/web/src/lib/german-reference.ts`), Canonical A1–C2 Academy KB (`apps/web/src/lib/academy-curriculum.ts`).

| Knowledge Domain | Verified Curated Entries (In-Repo) | Backend Live Store | Validation Gate |
| --- | --- | --- | --- |
| **Structured CEFR Courses (A1–C2)** | 71 structured courses across A1–C2 (honest status badges) | `/v1/courses` & `content/admin_api.py` | `academy-curriculum.test.ts` |
| **12-Field Deep Grammar Modules** | 12 comprehensive A1–C2 modules with 24+ validated interactive exercises | `/v1/grammar` + `tutor/graph_rag.py` | `validateAcademyContent()` |
| **Structured Vocabulary Collections** | All 44 topical collections defined + curated A1–C2 entries with IPA, plural, genitive, synonyms & 3D World links | `/v1/vocabulary` + `/v1/review` (SRS) | `validateAcademyContent()` |
| **Verb Conjugation Engine** | 32 high-frequency regular/irregular/modal/separable/prepositional verbs (`german-reference.ts`) + live conjugation drill | Integrated in `/lab` & `/academy` | `reference-lab.test.tsx` |
| **Article (`der/die/das`) Trainer** | 18+ high-accuracy suffix rules + interactive gender/plural drills linked to 3D World objects | Integrated in `/lab`, `/academy`, `/world/[env]` | `validateAcademyContent()` |
| **Exam Blueprints** | Goethe-Zertifikat (A1–C2), telc (A1–C2), TestDaF (TDN 3–5), ÖSD (A1–C2) | `/v1/exams/*` timed mocks | Original format guide only |
