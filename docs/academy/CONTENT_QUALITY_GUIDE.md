# DeutschAI Content Quality Guide & Provenance Standard (`CONTENT_QUALITY_GUIDE.md`)

## Mandatory Linguistic Quality Rules

1. **Zero Unverified Claims:** Never inflate vocabulary counts or mark planned courses as `ready`. Every course displays its real content state (`Ready`, `In Progress`, `Planned`).
2. **Strict Noun Completeness:** Every German noun entry MUST include a valid definite article (`der`, `die`, or `das`), plural form (or explicit `— (uncountable)`), and a contextual German + English example sentence.
3. **Strict Grammar Integrity:** Every grammar topic MUST supply all 12 pedagogical fields plus at least 2 validated interactive exercises with non-empty answer keys and explanations.
4. **Provenance Labelling:**
   - **Curated Curriculum:** Authored & validated against CEFR / Goethe-Institut / Duden orthography standards (`ß` vs `ss`, capitalized nouns, accurate Umlauts).
   - **AI-Generated Practice:** Explicitly labelled as AI practice (via `AiNote` and Tutor disclaimers); never silently overwrites canonical curriculum records.
5. **Exam Disclaimer:** Goethe-Zertifikat, telc, TestDaF, and ÖSD blueprints describe publicly documented exam structures for original practice only; DeutschAI does not reproduce protected official exam papers or issue official certification.
6. **Automated CI Validation:** `validateAcademyContent()` runs on every Vitest build (`apps/web/src/lib/academy-curriculum.test.ts`) and fails immediately on missing articles, missing plurals, duplicate lemmas, invalid CEFR levels, broken cross-links, or missing answer keys.
