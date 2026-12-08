# DeutschAI — AAA Game-Inspired UI Reconstruction Architecture

## Summary of Changes

This reconstruction upgrades the DeutschAI frontend into a cohesive AAA game-inspired European language academy interface while preserving 100% of existing FastAPI endpoints, Supabase authentication, PostgreSQL user data, 3D WebGL worlds, and automated test & performance guardrails.

### 1. Design System & Tokens (`apps/web/src/app/globals.css`)
- Preserved core European palette: Deep Emerald `#173C30`, Dark Emerald `#102B23`, Warm Ivory `#F7F2E9`, White `#FFFFFF`, Terracotta `#B85C38`, Champagne Gold `#D7B56D`, Muted Sage `#DCE7DB`.
- Added centralized AAA utilities: `aaa-surface`, `aaa-card`, `aaa-gold-pill`, `--ease-cinematic`, and 3D flip card primitives (`perspective-1000`, `preserve-3d`, `backface-hidden`, `rotate-y-180`), all honoring `prefers-reduced-motion`.

### 2. Dual-Mode App Shell & Navigation
- **`MainNavigation`** (`apps/web/src/components/app-shell/main-navigation.tsx`): Fixed Dark Emerald top command bar with `Home`, `My Learning`, `Explore`, `Grammar`, `Vocabulary`, `Practice`, `AI Tutor`, `Search`, `Command Menu (Esc)`, `Notifications`, and `Profile`.
- **`ImmersiveMenu`** (`apps/web/src/components/aaa/immersive-menu.tsx`): Lazy-loaded GTA-inspired full-screen Pause/Command Menu (`Esc` + `←`/`→` keyboard tabs) covering **Learning Journey**, **Learning Tasks**, **Learning Analytics**, **Learner Profile**, **Practice Missions**, and **Settings**.
- **`AppShell` & `BottomNav`**: Preserves mobile 5-tab thumb navigation (`Home`, `3D City`, `Courses`, `AI Tutor`, `Menu`) and slide-over sheet.

### 3. Reconstructed Dashboard (`/dashboard`)
- **`DashboardHero`** (`apps/web/src/components/aaa/dashboard-hero.tsx`): Cinematic architectural stage with personalized greeting, CEFR/Goal pills, live Streak/XP/Rank/Completed telemetry, prominent **Continue Learning** mission panel (exact duration, objective, progress %), and on-demand **Launch 3D German City** portal.
- **`LearningProgressPanel`** (`apps/web/src/components/aaa/learning-progress-panel.tsx`): CEFR ProgressRing + 6-skill mastery matrix (Grammar, Vocabulary, Speaking, Listening, Reading, Writing) backed by `useInsights`, `useReviewStats`, and `useMistakeSummary`.
- **`DailyMissionsBoard`** (`apps/web/src/components/aaa/daily-missions-board.tsx`): Real-data educational daily missions with CEFR tier, difficulty, progress bars, XP rewards, and studio launch links.
- **`StatisticsPanel`** (`apps/web/src/components/aaa/statistics-panel.tsx`): Real 7-day study minutes, completed lessons, vocabulary bank, grammar mastery, streak, and animated weekly activity column chart.

### 4. Rebuilt Learning Studios
- **Courses (`/courses`)**: Visually distinct **A1–C2 CEFR chapters** with architectural backdrops, learning objectives, real module counts, completion percentages, unlock status, and interactive 3D district preview.
- **3-Part Lesson Workspace (`/lessons/[id]`)**:
  - LEFT: Course → Module → Lesson navigator with completion dots + outline jumps.
  - CENTRE: Warm Ivory/White readable editorial stage + **Focus Mode** toggle.
  - RIGHT: Collapsible **`LessonTutorPanel`** (`apps/web/src/components/aaa/lesson-tutor-panel.tsx`) calling real `/v1/ai/tutor/explain-grammar` (`runTool`), plus lesson vocabulary pronunciation & grammar tips.
- **Grammar Explorer (`/grammar`)**: Upgraded with **11 interactive grammar category filters** (Articles, Nominativ, Akkusativ, Dativ, Genitiv, Verb Conjugation, Sentence Structure, Modal Verbs, Prepositions, Tenses, Subordinate Clauses), difficulty badges, and `SentenceBracketLab`.
- **Vocabulary Studio (`/vocabulary`)**: Added **`VocabFlashcardDeck`** (`apps/web/src/components/aaa/vocab-flashcard-deck.tsx`) with 3D flip cards, `der/die/das` article drills, plural reveal, German TTS audio, and Distraction-Free Focus Mode.
- **AI Tutor (`RolePlay`)**: Added **Learning Mode** (immediate inline corrections) vs. **Immersion Mode** (uninterrupted German flow + post-conversation Feedback Debrief panel using live backend `correction` messages), plus unified AAA `StudioHeader` across Speaking, Listening, Writing, Exams, Progress, and Achievements.
