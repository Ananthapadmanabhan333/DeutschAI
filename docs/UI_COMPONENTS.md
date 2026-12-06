# UI components

The shared web components in `packages/ui/src` (used by the learner app and the admin app) and
the learner app's shell in `apps/web/src/components/app-shell`. Visual rules are in
[DESIGN_SYSTEM.md](DESIGN_SYSTEM.md); this page says what exists and when to use each piece.
Import from `@deutschai/ui/<file>`.

## Status by UI phase

| Phase | Components |
| --- | --- |
| 1 (done) | Tokens and fonts; restyled Button, Card, Badge, Progress; new ProgressRing, IconTile, Stat, Kbd; app shell (emerald column, top bar, search, bottom bar, menu sheet, upgrade panel); Logo |
| 2 (done) | PhotoPanel and the illustrated fallback; `mask-wave-left` and `mask-wave-right`; public SiteHeader, SiteFooter, PricingPreview; GoogleSignIn (off by default); ChoiceCard tiles; onboarding stepper |
| 3 (done) | Dashboard cards (StreakBadges, LevelStrip, ContinueLearning, TodayChecklist); Today's goal ring; course cards and roadmap; lesson outline and `lessonParts`; ProgressRing `valueText`; PhotoPanel `decorative` |
| 4 (done) | Grammar Academy search and level pills, topic cards and `topicIcon`; topic page with "In short"; Vocabulary Studio pills and WordCard restyle; flashcard card and rating pills |
| 5 (done) | StudioHeader; tutor avatar, chat bubbles and pill composer; card style across speaking, listening and writing; round play button; writing score ring and gold criterion bars |
| 6 (done) | Exam hero and Practice by skill; ProgressOverview (level ring, skill bars, weekly minutes chart); achievement tiles and medals |
| 7 (done) | Plan cards with split price; settings section menu, profile card and section cards; admin emerald navigation column; `ThemeToggle` takes `className` |
| 8 (mobile, done) | Mobile `FlagMark` and `Logo onDark`, pill `Button` with `stamp`, rounded `Card`, tab bar, welcome hero, `ContinueCard` |
| 9 (done) | Tutor tool tabs as pills, the recorder in a pill, tinted-surface contrast tests |

## Actions

| Component | Variants | Use |
| --- | --- | --- |
| `Button` (`button.tsx`) | `default` (emerald), `outline`, `secondary` (sage), `ghost`, `link`, `destructive`, `stamp` (gold), `terracotta`; sizes `xs`, `sm`, `default` (40px), `lg` (44px), `icon*` | One `default` button per area for the main action. `stamp` only for upgrading or celebrating a result, at most one per screen. |
| `Badge` (`badge.tsx`) | `default`, `secondary`, `outline`, `ghost`, `link`, `destructive`, `stamp`, `terracotta` | Short status words and levels. |
| `Kbd` (`kbd.tsx`) | — | A key or shortcut ("Ctrl K"). |

## Surfaces

| Component | Variants | Use |
| --- | --- | --- |
| `Card` and parts (`card.tsx`) | `default` (white, hairline, `shadow-card`), `muted` (flush with the page), `emerald` (feature panel, `shadow-raised`) | `emerald` once or twice per screen at most ("Continue learning", upgrade). |
| `Dialog`, `Sheet` (`dialog.tsx`, `sheet.tsx`) | `showCloseButton` | Focus is trapped; Escape closes. |
| `IconTile` (`icon-tile.tsx`) | tones `sage`, `emerald`, `stamp`, `terracotta`, `ivory`; sizes `sm`, `md`, `lg` | The soft square marking a practice area, topic or setting. Decorative (`aria-hidden`): the text beside it carries the meaning. |

## Progress and figures

| Component | Props | Use |
| --- | --- | --- |
| `Progress` (`progress.tsx`) | `value`, `tone` (`primary`, `stamp`, `terracotta`) | Linear progress on a sage track. |
| `ProgressRing` (`progress-ring.tsx`) | `value`, `max`, `size`, `thickness`, `tone`, `label`, children | Circular progress ("3/5" lessons, "A2 68%"). `label` is what a screen reader hears: write a full sentence. Exposed as `role="progressbar"` with its value. |
| `Stat` (`stat.tsx`) | `value`, `label`, `hint` | A figure in Playfair with what it counts. Renders `dt`/`dd`: put Stats inside a `<dl>`. |
| `LevelLadder` (`level-ladder.tsx`) | current, target | The six CEFR levels as rising steps; the target in gold. |

## Forms

`Input`, `PasswordInput`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `Label`, `Form`
(react-hook-form with zod). Controls have a 3:1 outline (`input` token) and an emerald focus
ring.

## States

`Skeleton`, `Spinner` (announces what is loading), `EmptyState` (what will appear and the next
step), `ErrorState` (what failed, the server's message, Try again, the support reference),
`sonner` toasts.

## App shell (learner web app)

| File | What it is |
| --- | --- |
| `app-shell.tsx` | The frame: emerald column on large screens, top bar, main area (max 72rem), bottom bar and menu sheet on smaller screens. Sends learners without a profile or invite to onboarding. |
| `nav-items.tsx` | `navItems` (the twelve destinations), `moreNavItems` (practice record), `isActive`, `NavList`. A destination can own other paths (`also`: a lesson belongs to Courses). |
| `app-search.tsx` | Search: pages, courses, grammar topics and words (`/v1/vocabulary?q=`). Ctrl+K, ⌘K or "/". ARIA combobox and listbox; `fold()` matches without case, umlauts or ß. |
| `bottom-nav.tsx` | Home, Courses, AI Tutor, Progress and Menu on phones and tablets. |
| `upgrade-card.tsx` | Shown to learners on the free plan only (`GET /v1/billing/account`); links to the plan comparison. |
| `notification-bell.tsx` | Unread count and the latest five; marks one read when opened. |
| `user-menu.tsx` | Account menu; `compact` shows only the avatar (top bar). |
| `page-header.tsx` | Page title in Playfair, a sentence and actions. |
| `../brand/logo.tsx` | `Logo` (flag coin and wordmark; `onDark` for the emerald column) and `LogoMark`. |

## Public pages (learner web app)

| File | What it is |
| --- | --- |
| `brand/photo-panel.tsx` | `PhotoPanel({ photo, className, sizes, priority })`: a photo from `lib/photos.ts`, cropped to fill its box (shape from `className`: rounded corners or `mask-wave-left` / `mask-wave-right`). Shows `TownIllustration` until the photo has been added. |
| `marketing/site-header.tsx` | Public header: wordmark, the landing sections (`landingSections`), theme, Sign in, Get started. Also used on the legal pages. |
| `marketing/site-footer.tsx` | Emerald footer: links, the requirements disclaimer, photo credits. |
| `marketing/pricing-preview.tsx` | The plans on sale from `GET /v1/billing/plans` (no add-ons), with loading, error and "not final yet" states. |
| `marketing/route-chooser.tsx` | Pick a route; the ladder marks the level it asks for. |
| `auth/auth-card.tsx`, `auth/google-button.tsx` | The auth card's heading and footer; "Continue with Google", shown only when `NEXT_PUBLIC_GOOGLE_SIGN_IN=true`. |
| `profile/choice-card.tsx` | A radio option as a card; with `icon` it becomes a tile with a check mark (onboarding goals). |
| `onboarding/onboarding-flow.tsx` | The four steps with a numbered stepper; the step is announced and focus moves to its heading. |

## Learning pages (learner web app)

| File | What it is |
| --- | --- |
| `learner/dashboard-cards.tsx` | `StreakBadges` (streak and XP pills), `LevelStrip` (current level, goal), `ContinueLearning` (the next lesson, with its course photo and progress; loading, error and empty states), `TodayChecklist` (today's tasks from the learner's records). |
| `motivation/today-panel.tsx` | "Today's goal": minutes ring, a slot for the checklist, streak, the week, freezes. Announces new milestones. |
| `learning/lesson-parts.ts` | `lessonParts(blocks)`: groups a lesson's blocks into the outline's parts. |
| `lib/levels.ts` | `courseLevels`, `levelNames`, `levelPhoto`. |
| `app/(app)/courses/page.tsx`, `courses/[id]/page.tsx`, `lessons/[id]/page.tsx` | Catalogue with level pills; course header and roadmap; lesson workspace with outline, Lernziel and completion. |

| `app-shell/studio-header.tsx` | `StudioHeader({ icon, title, description, children })`: the title block of a practice area. |
| `tutor/role-play.tsx` | Conversation practice: message bubbles, inline corrections, the composer, the scenario card. `TutorAvatar` and `TypingIndicator` are in `tutor/presence.tsx`. |
| `listening/audio-player.tsx` | Player: round play button (its name says Play or Pause), restart, position, time, speed; `compact` for small spaces. |
| `progress/overview.tsx` | `ProgressOverview({ data })`: level ring, skill bars and a seven-day minutes chart (`role="img"` with every day's minutes in its name). |
| `learning/topic-icon.ts` | `topicIcon(slug)`: an icon for a grammar topic, picked from its slug. |
| `learning/word-card.tsx` | A word: lemma in Playfair, article, part-of-speech badge, plural, meaning, example; optional actions. |

`ProgressRing` takes `valueText` for what a screen reader says ("8 of 15 minutes"). It fills
from empty when it appears (animation stage 4), except under reduced motion.
`PhotoPanel` takes `decorative` when the photo is mood only.

## 3D and motion (learner web app)

Built in animation stage 2; the full list is in
[animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md).

| Component | Use |
| --- | --- |
| `three/scene-host.tsx` | `SceneHost({ load, fallback, label, decorative, sceneProps })`: the only way to put 3D on a page. Pass a module-level `load = () => import("./my-scene")` and a still picture (`PhotoPanel`) as `fallback`; `sceneProps` carry page state into the scene. |
| `gamification/*.tsx` | `LevelCard`, `QuestBoard`, `XpHistory`, `LeaderboardCard` on the Achievements page (stage 6); hooks in `lib/api/gamification.ts`; `useSeenRise` in `lib/use-seen-count.ts` for the level-up moment. |
| `world/learning-map.tsx` | `LearningMap`: the learning map page body (district list, district panel, the map and its flat fallback). The model is `buildWorld` in `lib/world.ts`. |
| `rooms/vocabulary-rooms.tsx` | `VocabularyRooms`: the vocabulary rooms page body (room picker, word list, word panel with "Study", the room and its flat plan `rooms/room-fallback.tsx`). The model is `furnishRoom` in `lib/vocab-rooms.ts`; the words come from `useNouns` in `lib/api/room-words.ts`. |
| `three/scene-canvas.tsx` | `SceneCanvas`: the canvas inside a scene module; takes the `SceneProps` it was given. |
| `three/architecture/kit.tsx` | `House`, `Church`, `Station`, `Tree`, `Town`, `Castle`, `Hill`, `Range`, `Clouds`, `Sky`, `Ground` (`road={0}` for none), `TownLights`, `Structure` for any built geometry. Builders for the learning map are in `landmarks.ts` and `districts.ts`. |
| `marketing/landing-hero-scene.tsx` | `LandingHeroScene`: the landing hero; its children are the photo shown first. |
| `account/motion-sound-settings.tsx` | The 3D level and sound choices in Settings. |
| `lib/use-count-up.ts` | `useCountUp(value)` for XP and statistics. |
| `lib/use-seen-count.ts` | `useSeenCount(key, value)`: counts up from the value this device last showed for `key` (the dashboard's XP), so the gain is visible; shows the number at once the first time. |
| `lib/motion.ts` | Besides the Motion presets: `enterClass` and `enterDelay(n)` for a page's one staggered CSS entrance. |
| CSS in `app/globals.css` | `animate-enter`, `animate-fill-ring`, `animate-fill-bar` (with `origin-left`), `animate-flicker` (with `origin-bottom`), each used as `motion-safe:`; `hover-lift` for a whole-card link. |
| `lib/feedback.ts` | `playCue(cue)` after a learner's own action; silent unless sound is on. |
| `tutor/presence.tsx` | `TutorAvatar({ thinking })`, with a still halo while the tutor thinks; `TypingIndicator({ label })`, three dots (hidden from screen readers) beside a label. Animation stage 8. |
| `speech/live-waveform.tsx` | `LiveWaveform({ analyser, label })`: the live microphone level as bars on a small canvas, from the analyser `useRecorder` returns while recording; never opens the microphone; "Listening…" for screen readers; a stepped level bar under reduced motion. Animation stage 8. |
| `lib/use-seen-count.ts` (`useFirstView`) | `useFirstView(key)`: true the first time this device shows `key`, for an entrance that plays once (the exam countdown). Animation stage 8. |

## Tests

`apps/web/src/components/__tests__`: `nav-items.test.tsx` (the twelve destinations in order,
current page, owned paths, bottom bar, search matching), `app-search.test.tsx` (keyboard,
grammar and word results, navigation, accessibility), `design-system.test.tsx` (ladder,
states, password field, progress ring), `public-pages.test.tsx` (pricing from the catalogue,
its error state, onboarding goal tiles, Google sign-in off by default), `learning-pages.test.tsx`
(today's tasks, level strip, lesson parts), `motivation.test.tsx` (the Today's goal ring, week
and milestones), `grammar-vocabulary.test.tsx` (Grammar Academy search and level filter, topic
icons), `studio-header.test.tsx` (the practice areas' title block),
`progress-achievements.test.tsx` (progress overview figures, achievement tiles and medals),
`animation-foundation.test.tsx` (count-up, `SceneHost` fallbacks, sound, the Motion and sound
settings), `landing-hero.test.tsx` (the hero's photo, scene loading, reduced motion, data saver,
3D off), `dashboard-motion.test.tsx` (XP counting up from the last value seen, the streak
flame's states, ring and minute fills, the entrance stagger), `learning-map.test.tsx` (the
district list and its states, the panel's next lesson, a locked district's note, the flat
map, the scene following the choice). Accessibility is checked with axe in each.

`vocabulary-rooms.test.tsx` (animation stage 7): only published words listed and the note
about the rest, the word panel from the dictionary, "Study" and "In your reviews", changing
room and an empty room, the error state, the flat plan, the room following the choice both
ways, and reduced motion.
