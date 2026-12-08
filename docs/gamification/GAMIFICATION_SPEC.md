# DeutschAI Gamification Specification

Server-authoritative progression, motivation, and 3D world rewards for DeutschAI. Every number shown to a learner derives strictly from verified server activity — the client never posts XP amounts or unlocks rewards directly.

## 1. Ethical & Integrity Principles

- **Server-authoritative XP:** All XP is computed on the backend (`backend/src/deutschai/modules/engagement/gamification.py`, migration `0018_gamification`) from checked lessons, quiz submissions, SM-2 card reviews, writing evaluations, speaking attempts, and exam runs.
- **Idempotence & anti-abuse:** XP ledger rows are uniquely keyed by `(user_id, day, source)` and upserted, preventing duplicate XP transactions on retries or offline sync replays.
- **No pay-to-win or loss-framing:** DeutschAI is 100% free. Streak freezes are earned automatically (2 free monthly freezes), never sold.
- **Opt-in pseudonymous competition:** Weekly leaderboards are strictly opt-in and off by default, displaying generated German pseudonyms (e.g., *Mutige Eule 27*).

## 2. Core Progression Loop

| Mechanic | Backend Source | Web & Mobile Surface |
| --- | --- | --- |
| **XP & Daily Ledger** | `engagement.xp_ledger` (`GET /v1/me/gamification`) | Dashboard XP pill (`useSeenCount` count-up) + 30-day XP history chart on `/achievements` |
| **Levels** | Deterministic level curve derived from cumulative ledger XP | Level crest in Dashboard, Achievements, and 3D Learning Map HUD |
| **Streaks** | Timezone-aware daily goal check with 2 monthly free freezes | Animated 3-state flame (`lit`, `waiting`, `none`) on Dashboard |
| **Daily Quests & Weekly Missions** | Period-scoped quests granted once per day/week on real activity | Achievements Quests grid + Dashboard celebration toast on completion |
| **Achievements & Milestones** | `engagement.achievements` & `user_achievements` | Announced once, displayed in `/achievements` |
| **Unlockable 3D World Districts** | Driven by `current_level` and ≥80% completion of prior CEFR level lessons | 5 interactive 3D CEFR districts (`/courses/map`: A1 *das Dorf* → C1 *die Universität*) with golden `CompletionCrown` sparks on completed districts and level-unlocked golden ambience |
| **Opt-in Weekly Leaderboard** | `PUT /v1/me/leaderboard` (join/leave only; no XP payload accepted) | `/achievements` weekly league table |

## 3. 3D World Reward Bridge

- **Completed Districts (`state === "done"`):** Emit rising champagne-gold `CompletionCrown` particle sparks above the district landmark.
- **Active District (`view === district.level`):** Illuminated by the pulsing double-ring `WaypointBeacon` and unlocks interactive 3D location hotspots (*Café*, *Bahnhof*, *Supermarkt*, *Museum*, *Büro*, *Universität*).
- **Level Celebrations:** When server-verified XP or Level increases since the learner's previous visit (`localStorage` last-seen counter only), the Dashboard displays a gentle, accessible celebration toast and optional Web Audio chime (`playCue("levelUp")`, off by default).
