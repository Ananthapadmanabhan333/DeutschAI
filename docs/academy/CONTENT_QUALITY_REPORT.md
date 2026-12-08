# DeutschAI Content Quality Report (`CONTENT_QUALITY_REPORT.md`)

**Automated Validator:** `validateAcademyContent()` in `apps/web/src/lib/academy-curriculum.ts`  
**Execution:** Automated on every test run via `apps/web/src/lib/academy-curriculum.test.ts`

## Validation Checks Enforced
- **Zero Missing Articles:** Every noun in `ACADEMY_VOCABULARY` carries a valid `der`, `die`, or `das`.
- **Zero Missing Plurals:** Every noun specifies a plural form (or explicit uncountable marker).
- **Zero Duplicate Lemmas:** Every `(cefrLevel, german)` entry is unique.
- **Zero Missing Examples:** Every vocabulary entry and grammar topic provides paired German + English examples.
- **Valid CEFR Tags:** Strict membership in `["A1", "A2", "B1", "B2", "C1", "C2"]`.
- **Valid Exercise Keys & Explanations:** Every interactive grammar exercise has `options` containing `answer` and a non-empty `explanation`.
- **Referential Integrity:** Every `relatedTopicIds` link and `collectionId` resolves cleanly to a real defined entity.
- **Provenance Separation:** Every entry explicitly declares `provenance: "curated_curriculum"` (separate from live AI Tutor generated turns).
