# Animation architecture

How motion, 3D, sound and gamification fit into the existing apps. Rules first, then the parts
each later stage builds on. Grounded in [TECHNOLOGY_AUDIT.md](TECHNOLOGY_AUDIT.md).

## Rules

1. **Use the lightest tool that works:**
   - **CSS** for hovers, entrances, rings and bars.
   - **Motion** (`LazyMotion` with `m`) for layout and presence: question changes, card
     flips, celebrations.
   - **GSAP** only where a page needs a real timeline. None does yet: the landing scroll
     (stage 3) is one eased number.
   - **React Three Fiber** only where real 3D teaches something or sets the scene: the landing
     page, the learning world and vocabulary rooms.
2. **3D never blocks a page.** Every canvas is a `next/dynamic` chunk with `ssr: false`. A
   static fallback, a photo or the illustrated town, is shown first and stays if WebGL is
   missing, the device is slow or the user prefers reduced motion. No canvas loads on the
   dashboard's first paint.
3. **One canvas per screen.** Use `frameloop="demand"` and render only on interaction, camera
   moves or a short ambient loop. Rendering stops when the tab is hidden or the canvas is off
   screen, and everything is disposed on unmount.
4. **Quality levels:** low, medium or high, chosen from the device (`navigator.hardwareConcurrency`,
   `deviceMemory`, a short frame-time sample) and adjustable in Settings. Low means no shadows,
   pixel ratio 1 and fewer props.
5. **Reduced motion is respected everywhere.** The global CSS already turns animation off.
   Motion uses `useReducedMotion`, and 3D cameras cut instead of glide.
6. **Same timing everywhere:** use the token durations and easings (120–320 ms for UI,
   500–700 ms for progress) and one celebration timing.
7. **Rewards come only from the server.** The client shows XP, levels, quests and
   achievements that the API calculated from checked learning events; it never sends a reward
   amount.

## Shared parts (built in stage 2)

| Part | Where | What |
| --- | --- | --- |
| Motion presets | `apps/web/src/lib/motion.ts` | Durations (`fast`, `base`, `slow`, `progress`, `celebrate`) and the easing curve from the design tokens, in seconds; transitions; variants `fadeUp`, `slide` (direction-aware), `pop` (spring) and `flip`; `stagger()`; `prefersReducedMotion()`. Imports only Motion's types. |
| `useCountUp` | `apps/web/src/lib/use-count-up.ts` | A number that counts from its previous value with `requestAnimationFrame`. It shows the value at once on first render and under reduced motion. |
| Device preferences | `apps/web/src/lib/device-preferences.ts` | `sceneQuality` (auto, off, low, medium, high) and `sound` (off, on), saved in localStorage and read with `usePreference`. Sound is off by default. |
| `quality` | `apps/web/src/components/three/quality.ts` | `detectQuality` from cores, memory, data saver and touch; `resolveQuality` with the learner's choice; `qualitySettings` per level; `hasWebGL`. No three.js import. |
| `SceneHost` | `apps/web/src/components/three/scene-host.tsx` | The single entry to 3D. Shows the fallback first; loads the scene module (`load`) only near the viewport and only with WebGL and 3D on; fades the fallback out after the first drawn frame; pauses when off screen or the tab is hidden; returns to the fallback if the scene throws or WebGL is lost. `data-scene-state` is `fallback`, `loading`, `ready` or `failed`. |
| `SceneCanvas` | `apps/web/src/components/three/scene-canvas.tsx` | The Fiber `Canvas` every scene uses: the level's pixel ratio, shadows and antialiasing, no tone mapping (true brand colours), `demand`/`always`/`never` frame loop, the first-frame report and context-loss handling. |
| Procedural architecture | `apps/web/src/components/three/architecture/` | `geometry.ts`: pure, seeded builders for houses (optionally half-timbered), a church, a station, trees and a street layout, merged into a lit `body` and an unlit `glow` geometry. `kit.tsx`: `House`, `Church`, `Station`, `Tree`, `Town`, `Ground`, `TownLights`. `palette.ts`: brand-based colours. |
| Sound | `apps/web/src/lib/feedback.ts` | `playCue("correct" \| "xp" \| "levelUp")`: Web Audio tones, only when sound is on. |
| Settings | `apps/web/src/components/account/motion-sound-settings.tsx` | The "Motion and sound" section of Settings: 3D level (Automatic, Full detail, Balanced, Light, Off) and sound (Off, On). |
| Mobile | `apps/mobile/src/lib/motion.ts` | Reanimated timing and spring presets with the same durations and curve, all following the device's reduce-motion setting. `expo-haptics` comes in stage 9. |

### Decisions made in stage 2

- **Decorative and working scenes differ under reduced motion.** A decorative scene (the
  landing hero) keeps its still picture. A scene people use to get somewhere (the learning
  world) passes `decorative={false}` and still loads, with camera moves cut and no ambient
  motion, because hiding it would hide part of the app.
- **A scene is a module with a default export** taking `SceneProps`. `SceneHost` keeps one
  lazy component per module for the life of the page.
- **Two draw calls per town.** Buildings are merged with vertex colours; lit windows and
  clocks go in a separate unlit geometry so they glow at dusk without bloom.
- **Fiber's own context loss is not a failure.** Fiber forces the WebGL context lost when it
  disposes a canvas after unmount. `SceneCanvas` ignores a loss after unmount; without this,
  turning 3D off and on again left the scene marked as failed (found in the browser check).

## The landing hero (built in stage 3)

| Part | Where | What |
| --- | --- | --- |
| Hero wrapper | `apps/web/src/components/marketing/landing-hero-scene.tsx` | `LandingHeroScene`: `SceneHost` with the landing photo as its fallback. The only 3D code in the landing page's own bundle. |
| Scene | `apps/web/src/components/three/scenes/landing-scene.tsx` | An evening town seen from the end of its main street, the church closing the street and a Burg on a hill behind, under a dusk sky with mountains, fog and clouds. The camera drifts slowly, leans towards the mouse and rises over the roofs towards the castle as the hero scrolls away. Four German words float over what they name: *die Burg*, *die Kirche*, *das Fachwerkhaus*, *die Straße* (the last two only on panels wider than a phone). |
| Castle | `architecture/geometry.ts` (`buildCastle`) | Curtain wall with battlements and a gatehouse, round corner towers, a keep with a flag and a hall with lit windows. |
| Landscape | `architecture/landscape.ts` | `buildHill` (flat-topped, roughened, trees on the flanks), `buildRange` (distant mountains), `buildClouds`, `buildSky` (emerald overhead to gold at the horizon, warmest towards the sun). Kit components `Castle`, `Hill`, `Range`, `Clouds`, `Sky`. |

### Decisions made in stage 3

- **No GSAP.** The scroll path is one number (how far the hero has scrolled away, from a
  passive scroll listener) that the camera eases towards every frame. A timeline library
  would add weight for nothing; GSAP stays installed for a later page that needs a real
  timeline.
- **Data saver keeps the photo.** The 3D chunk is about 250 KB gzipped (three.js and Fiber),
  too much to download for decoration when the browser asks to save data. `SceneHost` now
  treats data saver like reduced motion for decorative scenes.
- **The hero picture is decorative.** The words beside it say what the page offers, so the
  host is hidden from screen readers and the photo no longer has alt text; the floating
  words are hidden with it.
- **Floating words, not 3D text.** The labels are HTML placed over the canvas each frame, so
  they use the site's fonts and stay sharp. drei's `Text` would fetch a font at run time.
  The articles are not colour-coded: the app has no gender colours, and a scene is not the
  place to invent one.
- **The headline is not animated.** It is the page's largest paint; fading it in would delay
  the paint that counts. The scene's fade-in is the page's one entrance.

## Dashboard motion (built in stage 4)

All CSS plus two small hooks; nothing loads an animation library.

| Part | Where | What |
| --- | --- | --- |
| Entrance | `app/(app)/dashboard/page.tsx`, `enterClass`/`enterDelay` in `lib/motion.ts`, `animate-enter` in `globals.css` | Below the greeting, the level strip, the lesson card, Today's goal, the next steps, the reviews bar and the courses and mistakes arrive in reading order: a fade and 6 px rise, 320 ms each, 60 ms apart. |
| Ring fill | `packages/ui/src/progress-ring.tsx`, `animate-fill-ring` | Every `ProgressRing` fills from empty when it appears (600 ms) and still eases to a new value later. In Today's goal the minutes in the centre count up from zero with it. |
| Bar fill | `components/learner/dashboard-cards.tsx`, `animate-fill-bar` | The course progress bar in "Continue learning" grows from its left edge. |
| XP count-up | `lib/use-seen-count.ts`, `StreakBadges` | The XP pill counts up from the total this device last showed for the account to the new total, so the XP earned since the last visit is visible. The first visit, or a total that has not grown, shows the number at once. Screen readers get the final figure only. |
| Streak flame | `flameState` in `dashboard-cards.tsx`, `animate-flicker` | Lit (filled, three flickers then still) once today's goal is met; a terracotta outline while a streak waits for today; grey with no streak. |
| Hover lift | `hover-lift` in `globals.css` | Whole-card links rise 2 px with a deeper shadow under a pointer. On the dashboard: the streak and XP pills. |

### Decisions made in stage 4

- **One entrance per page, below the greeting.** The greeting is the first thing read, so
  it is still; the blocks under it arrive once, in reading order. Nothing else moves on its
  own except the flame's three flickers when the streak is safe for the day.
- **Every animation is `motion-safe:`,** so under reduced motion nothing fades, fills, rises
  or flickers, and no delay hides content. The lift keeps its shadow there but not the
  movement. Fills use `backwards`, so they hold no value once done.
- **XP counts the gain, not from zero.** Counting 1,340 up from nothing on every visit would
  be noise; counting from the last figure shown says what was earned. The last figure is
  kept in localStorage per account (`deutschai.seen.xp.<user id>`) and is only a number.
- **List rows do not lift.** Course and mistake rows sit in a divided list, where lifting
  one breaks the borders; they keep their background highlight. Recommendations are not
  whole-card links (their button is), so they do not lift either.
- **Count-up timing fixed.** `useCountUp` timed itself from `performance.now()` in the
  effect, but a frame can be stamped earlier, which made the number dip below its start for
  a frame (caught by this stage's tests). It now times from its first frame.

## The learning map (built in stage 5)

`/courses/map`, linked from the Courses page. One district per level, opened by the learner's
own course progress.

| Part | Where | What |
| --- | --- | --- |
| Map model | `apps/web/src/lib/world.ts` | `buildWorld` turns the published courses, their lessons and the completed lessons (`/v1/courses`, `/v1/progress/lessons`) into five districts: *das Dorf* (A1), *die Kleinstadt* (A2), *das Kulturviertel* (B1), *das Geschäftsviertel* (B2), *die Universität* (C1). Each is `open`, `done` or `locked`, with its courses, lesson counts, the next lesson of each course and, when locked, a sentence saying what opens it. `focus` is the first open district with work left. |
| Page | `app/(app)/courses/map/page.tsx`, `components/world/learning-map.tsx` | The district list and the chosen district's panel (progress ring, the lock note, each course with its progress and a "Continue: lesson" link) are the controls. The map above them follows the choice. "Show the whole map" pulls the camera back. |
| Scene | `components/three/scenes/world-scene.tsx` | The five districts on a path, the university on a hill, under the evening sky. The camera starts over the whole map and glides to the chosen district from its own angle; a gold ring marks it; clicking a district or its floating label chooses it. Locked districts are faded into the haze with dark windows. Renders only while the camera moves (`demand`), cuts under reduced motion. |
| Landmarks | `architecture/landmarks.ts`, `architecture/districts.ts` | `buildMuseum` (steps, six columns, a pediment), `buildOffice` (a tower with glass bands per floor), `buildUniversity` (hall, wings, clock tower), `buildFountain`, `buildPaths`, and `fade` for locked districts. `buildDistrict(level)` merges each district into one lit body and its lit windows. |
| Flat map | `components/world/map-fallback.tsx` | An SVG of the path and the five stops in their states, shown first and kept without WebGL or with 3D off. |
| Scene props | `SceneHost`'s new `sceneProps` | Passes the page's state (districts, view, `onSelect`) into a scene. |

### Decisions made in stage 5

- **Unlocks come from course progress, worked out on the client, until stage 10.** Districts
  up to the learner's current level are open; beyond that, a district opens at 80% of the
  lessons of the level before it. This only arranges courses the learner can already open
  in the catalogue, so nothing is withheld and no reward is granted; stage 10's level and
  unlock data from the server will replace the rule without changing the page.
- **Locked districts show what opens them, not their lessons.** They can be chosen and
  looked at, with the sentence that says how many lessons are left; the catalogue still has
  every course.
- **The list is the control; the map is the picture.** Every choice can be made from the
  district list with a keyboard and a screen reader. The map's labels are pointer shortcuts
  (hidden from assistive technology, out of the tab order), and the 3D container is hidden
  from screen readers.
- **A working scene, so it loads under reduced motion** (`decorative={false}`): the camera
  cuts instead of gliding, and there is no idle motion at all, so nothing renders between
  choices.
- **Each district has its own camera angle,** over open ground, so no neighbour stands in
  front of it; a test checks the camera never stands over another district.
- **At `/courses/map`, not a new navigation item,** so the twelve destinations stay as they
  are and the map belongs to Courses.

## Mobile (built in stage 9)

The Expo app (`apps/mobile`) gets the same timing, a swipeable review card, haptics and the
learning map in 2D. Everything follows the phone's Reduce Motion setting through the stage 2
presets (`ReduceMotion.System`).

| Part | Where | What |
| --- | --- | --- |
| Map rule, shared | `packages/domain/src/world.ts` | `buildWorld`, `districtSummary`, `districtPlaces`, `OPENS_AT`: the stage 5 rule moved into the shared package, with the web tests ported (`world.test.ts`). The web app still has its own copy in `lib/world.ts`; it can import this one instead. |
| Entrances and fills | `apps/mobile/src/components/motion/enter.tsx` | `Enter`: a fade and 6 px rise, 320 ms, 60 ms apart in reading order (Reanimated's `FadeInUp` with the preset curve). `ProgressFill`: a bar that fills from empty in 600 ms and eases to new values. |
| Flashcard swipe | `components/motion/swipe-card.tsx`, `lib/swipe.ts` | The meaning card on the review screen can be swiped once the meaning is shown: right for "Good", left for "Again". It follows the finger with a tilt and a "Good" or "Again" stamp; past the threshold it flies off and is graded, under it it springs back. Grading calls the same `rate()` as the buttons, so online, offline queueing and errors behave the same. The four buttons stay. |
| Swipe threshold | `lib/swipe.ts` | Graded at 35% of the card's width (at least 96 pt), or by a flick of 900 pt/s over at least 48 pt in the direction it moved. Pure worklets, tested in Node. |
| Haptics | `lib/haptics.ts` (`expo-haptics`) | `playHaptic`: success after a correct answer, a warning after a wrong one, a light tap when a card is graded or an answer saved for review, success when the server's level rises within 30 s of the learner's own answer (`LevelUpHaptic`, mounted once in the tabs layout). Nothing on a timer. Skipped in the web build. |
| Setting | `app/settings.tsx`, `lib/app-settings.ts` | "Motion and feel" in Settings: "Vibration" on or off for this phone (on by default), and a note that animations follow Reduce Motion. |
| Learning map | `app/map.tsx`, `components/world/flat-map.tsx`, `lib/map-path.ts` | Linked from Learn as "Learning map". A flat SVG map (react-native-svg) of the path and the five stops on the emerald panel, the stretch opened so far drawn in gold from A1, and a gold ring that glides to the chosen district. Below it, the district list (the control) and the chosen district's panel: progress, the lock sentence, each course with its progress and a "Start" or "Continue" button to the next lesson. |
| Review progress | `app/review.tsx` | A bar under "Card 1 of 3" and an entrance for each new card. |
| Test stand-ins | `apps/mobile/tests/setup.ts` | Jest mocks for Reanimated (every animation ends at once; `__motion.reduce` sets Reduce Motion), worklets and the pan gesture (its config is kept, so tests release real swipes), and `expo-haptics`. |

### Decisions made in stage 9

- **No 3D on mobile.** No phone or emulator was available for a device test this stage, so
  the map is 2D (SVG), as the stage plan allows. A 3D map would need `expo-gl` and a
  device test of frame rate and memory first.
- **One rule for both maps.** `buildWorld` moved to `@deutschai/domain` rather than being
  copied into the mobile app, so the web and phone cannot disagree about what is open.
- **Swipe has two grades.** Right is "Good" and left is "Again"; "Hard" and "Easy" are only
  on the buttons. Four swipe directions would be hard to learn and easy to trigger by
  accident while scrolling, so the gesture is horizontal only and fails on a vertical move.
- **Swipe only after the meaning is shown,** so a card can't be graded before it is seen,
  and not while a grade is saving.
- **Under Reduce Motion the card still follows the finger** (the learner is moving it), but
  on release it is graded or put back at once: no fly-off, spring or tilt animation.
- **Haptics are on by default, with a switch.** Sound on the web is off by default because
  it can surprise people nearby; a short vibration can't, and phones expect it. iOS also
  silences it when system haptics are off.
- **A level-up buzzes only after an answer here.** The level comes from
  `GET /v1/me/motivation`; the first reading is the baseline and a rise only buzzes within
  30 s of the learner's own answer, so a level earned on another device stays silent.
- **One entrance per screen.** On the map, choosing a district swaps the panel at once
  rather than animating it in again. A new review card does enter, because it is a new
  thing arriving. (Reanimated's web build also holds an entering view at absolute position
  until its CSS animation ends, which never happens in a hidden tab.)
- **Map stops are tapped through plain views over the SVG,** not SVG press handlers, which
  react-native-svg's web build ignores. They are hidden from screen readers and skipped by
  the keyboard; the list is the control.
- **Shared values use `.get()` and `.set()`,** which the React Compiler lint accepts
  (writing `.value` after passing it to a hook fails `expo lint`).
- **The mobile Jest `testMatch` is relative** (`**/tests/**/*.test.ts?(x)`). The
  `<rootDir>` form found no tests when the path had a `.claude` folder (worktrees), because
  the backslash before it was read as an escape.

## Stages and what each adds

| Stage | Adds | Depends on |
| --- | --- | --- |
| 2 | **Done.** The shared parts above, with tests for the presets, count-up, quality selection, preferences, sound, `SceneHost` and the architecture builders | the installs in INSTALLATION_PLAN.md |
| 3 | **Done.** The landing hero scene: an evening German town with a castle on the hill, a slow camera drift, a scroll-driven camera path, floating German words and the photo fallback | `SceneHost`, the architecture parts |
| 4 | **Done.** Dashboard motion: XP counting up from the last value seen, ring and bar fills, a streak flame with three states, hover lift on card links, one staggered entrance. CSS and two small hooks; the dashboard is at 405 KB of 410. | presets |
| 5 | **Done.** The learning map at `/courses/map`: five level districts (A1 village, A2 small town, B1 cultural quarter, B2 business district, C1 university) opened by real course progress, each with its courses and next lessons; a flat map without 3D | `SceneHost`, architecture parts; stage 10's level and unlock data will replace the client-side rule |
| 6 | The gamification UI: XP history, level, quests, achievements, opt-in leaderboard | stage 10's APIs |
| 7 | Vocabulary rooms (kitchen, restaurant, city): selectable objects showing the word, article, plural, meaning, example and audio from `/v1/vocabulary`, with "Study" adding the word to spaced-repetition review | `SceneHost`, the vocabulary API |
| 8 | AI tutor presence, typing and streaming entrances, a live speaking waveform (Web Audio analyser), the exam countdown and the results transition | presets |
| 9 | **Done.** Mobile: haptics (`expo-haptics`) with a Settings switch, flashcard swipe on the review screen, the 2D learning map with the shared `buildWorld` rule, entrances and progress fills on the presets; no 3D (no device test was possible) | Expo installs |
| 10 | **Done (before stage 6).** Backend: an XP ledger, levels, quests, an opt-in leaderboard and rewards (below) | — |
| 11 | Playwright checks (reduced motion, fallback, keyboard), a memory check after leaving scenes, the budgets | everything |

## Gamification on the server (built in stage 10)

Done before stage 6, whose screens need it. The rules in `engagement/rules.py` remain the
only way XP is earned; the new parts extend them (details in
[../MOTIVATION.md](../MOTIVATION.md)).

| Part | How it is calculated | Stored |
| --- | --- | --- |
| XP ledger | One row per learner, day and source (`lessons`, `recognition`, `writing`, `quests`...), derived from the activity counts and quest bonuses; upserted on (user, day, source), so reprocessing updates a row instead of adding one | `xp_ledger`, with `updated_at` |
| Levels | Level *n* starts at 50 · (n − 1)² total XP | nothing new |
| Quests | Four daily and four weekly quests checked against the same counts; each grants a fixed bonus once per period, keyed (user, quest, period); this period and the last are checked, so late offline work counts | `quest_definitions` (seeded), `quest_completions` |
| Leaderboard | Opt-in, off by default; generated German pseudonyms, never free text; leagues by level; weekly XP from the ledger with each day capped at 300; top 20 and your row | `leaderboard_members` (leaving deletes it) |
| Rewards | Badge frames and map lighting unlocked by level only, never sold; listed as locked or unlocked | nothing new (derived from the level) |

Endpoints: `GET /v1/me/xp`, `GET /v1/me/quests`, `GET`, `PUT` and `DELETE /v1/me/leaderboard`,
and `POST /v1/me/leaderboard/name`. `GET /v1/me/motivation` gains `level`. Every write is
idempotent, every table has deny-all RLS and cascades on account deletion, and no route
accepts an XP amount: the client reads results and never posts them.

### Decisions made in stage 10

- **Built before stage 6.** The XP history, level, quest and leaderboard screens need real
  data; making figures up in the browser was ruled out.
- **The ledger is derived, not appended to.** Upserting computed values keeps it equal to what
  the rules say about the stored learning data, however often it is recalculated or however
  late offline work arrives. An append-only ledger would need deduplication for exactly
  those cases.
- **Leagues by level, not groups or friends.** The app has neither yet. A league is the
  learners at your level who chose to join.
- **Pseudonyms are generated.** An adjective declined for the animal's gender (*Mutige Eule*,
  *Tapferer Fuchs*, *Kluges Reh*) and a number. That's a small German lesson, and with no free
  text there's nothing to report or moderate.
- **Rewards are derived from the level,** so there's no rewards table until a learner can
  choose one to use (stage 6).
- **The board is as fresh as each learner's last visit.** A learner's ledger updates when they
  open the app; a scheduled refresh can come with the reminder scheduler.
- **Turbo's typecheck now depends on its packages' typecheck.** A regenerated API client
  otherwise left web's cached "passed" in place (found in this stage).
