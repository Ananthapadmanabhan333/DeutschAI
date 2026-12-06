# DeutschAI design system

One set of tokens and rules for the learner web app (`apps/web`) and the mobile app
(`apps/mobile`). This page covers the visual language, the components, the screens and how
sign-in works.

## Direction

**A premium European editorial learning experience.** The approved UI reference (December
2026, the "Complete Application UI Design" board) sets the identity: warm ivory paper, a deep
emerald navigation column, white cards with soft emerald-tinted shadows, Playfair Display
titles, German photography, and champagne gold for achievement. DeutschAI's learners are
adults preparing for a certificate their visa, job or university depends on, so the
interface stays calm and exact: generous space, one clear action per area, plain words.

- **Emerald for structure and action.** The navigation column, primary buttons and at most one
  or two feature panels per screen ("Continue learning", the upgrade panel).
- **Gold for achievement only.** The target level on the level ladder, streaks, XP, passes and
  the upgrade call to action. Never decoration.
- **Terracotta sparingly.** A warm counterpoint for highlights; never a second action colour.
- **Sage for selection.** Selected options, the current tab, progress tracks, icon tiles.
- **Plain, specific words.** Buttons say what happens ("Compare plans", "Mark as reviewed").
  Errors say what went wrong and what to do. Empty states say what will appear.

The UI redesign that brings every screen to this identity runs in nine phases
([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#ui-redesign)); screens not yet redesigned
already use the new tokens and fonts.

## Tokens

The source is `packages/design-tokens/src/tokens.ts`. Apps never hard-code colours.

```powershell
pnpm tokens:generate
```

That command writes `apps/web/src/app/tokens.css` and `apps/admin/src/app/tokens.css` (CSS
variables and a Tailwind 4 `@theme`, with radii and shadows), `apps/mobile/src/global.css`
(NativeWind variables) and `apps/mobile/tailwind.tokens.json`. A test fails if any generated
file is out of date.

### Colour

Brand palette (from the reference): emerald `#173C30`, dark emerald `#102B23`, warm ivory
`#F7F2E9`, white, terracotta `#B85C38`, champagne gold `#D7B56D`, muted sage `#DCE7DB`, text
`#202820`, secondary text `#77766F`, borders `#E9E2D7`.

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| `background` | `#F7F2E9` ivory | `#0F2620` forest | page |
| `foreground` | `#202820` | `#F2ECE0` parchment | text |
| `card` | `#FFFFFF` | `#163329` | surfaces |
| `primary` | `#173C30` emerald | `#DCE7DB` sage | actions, links, current item |
| `secondary`, `accent` | `#DCE7DB` sage | `#1F4236` | selected options, tints, progress tracks |
| `muted` | `#F0E9DD` | `#1B3A2F` | quiet panels |
| `muted-foreground` | `#66655E` | `#AEB8AC` | secondary text |
| `stamp` | `#D7B56D` gold | `#D7B56D` | target level, streaks, XP, passes, upgrade |
| `terracotta` | `#B85C38` | `#E08A66` | warm highlights |
| `sidebar` (+ `-foreground`, `-muted-foreground`, `-accent`, `-border`, `-ring`) | `#173C30` column, `#22503F` current row, gold ring | `#0A1D17` | the navigation column and emerald panels |
| `destructive` | `#B42318` | `#F2796A` | errors, irreversible actions |
| `success` / `warning` | `#1D6B44` / `#8A5A00` | `#7FCB9C` / `#E6B65C` | status text |
| `border` | `#E9E2D7` | `#2A4A3E` | hairlines (decorative) |
| `input` | `#8E8778` | `#6F8A7E` | form control outlines |

**Two deliberate departures from the reference, for accessibility.** The brand secondary text
`#77766F` reaches only 4.1:1 on ivory, so secondary text uses `#66655E` (5.2:1 on ivory, 4.6:1
on sage). Terracotta `#B85C38` reaches 4.07:1 on ivory: it is used as a fill (white text,
4.5:1), as text on white cards (4.5:1), and on ivory only for large text and icons. Every
text/background pair is checked in both themes against WCAG 2.2 AA (4.5:1 for text, 3:1 for
control outlines and focus rings) in `packages/design-tokens/src/tokens.test.ts`.

### Typography

Two families, loaded with `next/font` (Latin and Latin Extended, so umlauts and ß are in the
first file):

- **Playfair Display** for page titles (`h1`, `h2`), the wordmark and display moments
  (`font-heading`): level codes, big figures. Its default figures are old-style; DeutschAI
  sets lining figures so "A1" and "0 of 15 minutes" read cleanly.
- **Inter** for everything people read and operate, including `h3` and below.
- Mobile still uses Archivo until the mobile redesign (UI phase 8) adds the two families.

Scale (major third, 16px body): 12, 14, 16, 20, 25, 31, 39, 49, 61. Page titles are 40px on
larger screens. Mobile text scales with the system font size, capped at 1.8×.

### Radius, shadow and motion

Radius follows hierarchy: 6 (small), 8 (controls), 12 (cards), 18 (sheets and dialogs).
Shadows are soft and emerald-tinted (`shadow-card`, `shadow-raised`), always with a hairline
border, never alone. Motion is short (120–320 ms; 500–700 ms for progress fills) and only
answers an action or shows a change. Web disables animation under `prefers-reduced-motion`;
mobile skeletons hold still when the device asks for reduced motion.

The timings live in the `motion` tokens: `fast` 120, `base` 200, `slow` 320, `progress` 600
and `celebrate` 700 ms, with one curve, `cubic-bezier(0.2, 0, 0, 1)`. Code reads them through
the presets (`apps/web/src/lib/motion.ts`, `apps/mobile/src/lib/motion.ts`) rather than
writing numbers. 3D scenes use the brand palette without tone mapping, so their colours match
the interface (see [animation/ANIMATION_ARCHITECTURE.md](animation/ANIMATION_ARCHITECTURE.md)).

## App shell

`apps/web/src/components/app-shell/`, built in UI phase 1.

- **Large screens:** an emerald column (16.5rem) with the wordmark, the twelve destinations of
  the reference (Home, Courses, Grammar, Vocabulary, AI Tutor, Speaking, Listening, Writing,
  Exams, Progress, Achievements, Settings), a quieter "Your practice record" group (Review,
  Mistakes, History, Plan and billing), the upgrade panel for learners on the free plan
  (hidden on screens under 960px tall) and Send feedback. The current page gets a raised
  emerald row, a gold edge and `aria-current`.
- **Top bar:** search, notifications and the account menu (avatar).
- **Phones and tablets:** a top bar with the wordmark, a bottom bar with Home, Courses, AI
  Tutor, Progress and Menu (56px targets), and the full navigation in an emerald sheet.
- **Search** (`app-search.tsx`): Ctrl+K, ⌘K or "/" opens it. It finds pages, courses and
  grammar topics (matching ignores case, umlauts and ß) and words through
  `GET /v1/vocabulary?q=`; a word opens the Vocabulary page with the search filled in. Arrow
  keys and Enter work; it follows the ARIA combobox pattern.

## Public pages

Built in UI phase 2: the landing page, the legal pages, sign-in, sign-up, password reset and
onboarding.

- **Landing (`/`):** a header with the page's sections (Features, Courses, Exams, Pricing),
  Sign in and Get started. The hero puts the Playfair headline on the left and a photograph
  with a soft wave edge (`mask-wave-left`) on the right, with three highlights below. The
  sections follow in this order:
  1. The route chooser.
  2. The eight practice areas.
  3. The A1 and A2 courses.
  4. An emerald exam panel.
  5. Pricing, read live from `GET /v1/billing/plans` so it never shows a price that checkout
     doesn't charge.
  6. Explanation languages.
  7. A closing call to action.
  8. The emerald footer, which also credits the photographs.
- **Claims:** the copy states only what the product does today. Courses are A1 and A2 (B1
  "follows once teachers have written and reviewed it"), and the exams are Goethe and telc.
  The reference's "A1–C1" and "TestDaF" are left out until they're true.
- **Sign-in and sign-up:** one card on the ivory page, with the photograph on the left from
  1024px up. The form has icons in its fields, 44px controls and the flag mark above the
  title.
- **Google sign-in:** "Continue with Google" is built (`google-button.tsx`, through Supabase
  OAuth and `/auth/callback`) but hidden until `NEXT_PUBLIC_GOOGLE_SIGN_IN=true`, which needs
  a Google OAuth client and Supabase's Google provider. The reference's "Remember me" is left
  out: sessions always persist, so the box would do nothing.
- **Onboarding:** the photograph sits on the left with a wave edge (`mask-wave-right`), above a
  numbered stepper (Goal, Level, Exam, Preferences). Goals are tiles with an icon, the usual
  level and a check mark when chosen. They stay a radio group: the tile shows the keyboard
  focus, and the step is announced to screen readers.

## Learning pages

Built in UI phase 3, from reference screens 05–07. Each page runs on the existing endpoints;
nothing is shown that the learner's records don't support.

- **Dashboard:**
  - The greeting, with streak and XP pills that open Achievements.
  - A level strip: the current level by name, then the goal (target level with its exam and
    date, or the route).
  - **Continue learning:** an emerald card with the course photo, the lesson to open, the
    course's progress and a gold button. The lesson is the one worked on last, the one after
    the last completed lesson, or, for a new learner, the first lesson of their level.
  - **Today's goal:** a ring of today's minutes against the daily goal, and today's tasks.
    Each task is worked out from the learner's records: a lesson completed today, reviews
    due, the minutes goal. The streak line, the last seven days, free freezes and "How
    minutes are counted" sit below. Milestones are still announced once.
  - Below these: the consent prompt, recommendations or the exam countdown, reviews due,
    courses for the target level, and mistakes.
- **Course catalogue:**
  - "All levels" and level pills.
  - Course cards: the level in Playfair, its name, the course title, the level's photo fading
    in from the right, and the learner's lessons done against the total.
  - In "All levels", levels without a course show as dashed "Not published yet" cards, so the
    ladder is complete without inventing courses.
- **Course page:**
  - An emerald header: level, title, description, chapter, lesson and hour counts, a progress
    ring and Start or Continue.
  - "Your roadmap": chapters on a vertical line, a check when done, a gold ring on the current
    one, each lesson's status and minutes, and "Up next" on the next lesson.
- **Lesson workspace:**
  - A sticky outline on the left: "Lesson 2 of 4" in its chapter, then the lesson's parts
    (Introduction, Words, Explanation, Grammar, Listening, Practice, Finish), with the
    current part highlighted as you scroll.
  - A **Lernziel** (learning goal) card with the objective.
  - Completion is an emerald card with a gold check and Next lesson. The outline marks parts
    done only when the whole lesson is completed: the API doesn't record parts, so nothing is
    ticked that hasn't happened.
- **Level photos** (`lib/levels.ts`): A1 is Neuschwanstein, A2 is Monschau, other levels the
  Berlin Cathedral. Each level keeps the same photo on the card, the course page and Continue
  learning, so a course is recognisable wherever it appears.

## Grammar, vocabulary and flashcards

Built in UI phase 4, from reference screens 08 and 09.

- **Grammar Academy:**
  - A search box (matching ignores case, umlauts and ß) and level pills.
  - Topics grouped by level, as cards with an icon, the title in Playfair and a two-line
    summary.
  - Topics have no category in the API. The icon is picked from words in the topic's slug
    (`topic-icon.ts`) as a visual cue only.
- **Grammar topic:**
  - The explanation, then examples as cards with an emerald edge and a gold-bulb note, then
    the drill.
  - Beside it, an emerald "In short" summary and the lessons that teach the topic, both
    sticky. On phones they come first.
- **Vocabulary Studio:**
  - A Flashcards pill that opens Review and shows how many cards are due, then "Word lists"
    and "My collections".
  - Word cards with the lemma in Playfair, the article muted, a part-of-speech badge, and the
    example set against a gold rule.
  - The reference's speaker button is left out: words have no recordings in the API.
- **Flashcards (Review):**
  - Stats as pills and modes as pills.
  - One centred card with the word in large Playfair. After "Show meaning", the meaning and
    the example appear, with rating pills: Again (terracotta), Hard, Good (emerald) and Easy.
  - Keyboard shortcuts and the der, die, das cards work as before.

## Tutor, speaking, listening and writing

Built in UI phase 5, from reference screens 10–13. The four practice areas open with a shared
`StudioHeader`: an icon tile, the title in Playfair ("AI Tutor", "Speaking Lab", "Listening
Lab", "Writing Studio") and one sentence.

- **AI Tutor:**
  - Tool and scenario cards with icons and Playfair titles.
  - In a conversation, the tutor's messages sit beside an emerald avatar in white bubbles; the
    learner's sit on the right in soft terracotta. Corrections appear in a card under the
    message.
  - A pill-shaped composer with the microphone and a round send button, and the scenario
    details in a card.
- **Speaking Lab:**
  - Cards for sets and tasks, Playfair statistics, and the feedback in cards, with the model
    answer on sage.
  - The reference's pronunciation, fluency, grammar and vocabulary percentages are left out:
    the API scores speaking tasks with a transcript, fluency figures and written feedback,
    not per-skill percentages, so drawing those bars would invent numbers.
- **Listening Lab:**
  - Lesson cards, and the listening estimate on sage.
  - The player is a pill with a round emerald play button, the position slider, the time and
    the speed.
- **Writing Studio:**
  - Task cards; on the task page, the editor is a large white card and the brief is an
    **Aufgabe** (task) card.
  - The result shows a gold score ring with the points, and gold bars for each criterion.
    These are real rubric scores from the API.

## Exams, progress and achievements

Built in UI phase 6, from reference screens 14–16.

- **Examination Centre:**
  - An emerald hero for the exam being prepared for, with the Berlin Cathedral photo, its
    length and paper count, and "See the papers".
  - Beside it, "Practice by skill": the exam's real modules (Hören, Lesen, Schreiben,
    Sprechen), each with an icon and its number of parts.
  - The plan form, readiness, papers, format details, history, checkpoints and reported
    results follow in the card style.
  - The reference's TestDaF and ÖSD tabs are left out: those formats have no papers yet.
- **Your progress:**
  - An overview row, all from checked results:
    - **Level ring:** the current level, with lessons done against all the lessons up to the
      target level.
    - **Skill bars:** estimates for listening, speaking, reading and writing, or "Not enough
      answers".
    - **Weekly chart:** practice minutes for the last seven days as an area chart, with the
      daily goal as a gold dashed line.
  - Recommendations, the week, mistake and mock trends, and the detailed model follow.
- **Achievements:**
  - Four tiles: streak, XP, lessons completed and the level reached.
  - Earned milestones as gold medals with the date; those still ahead as dashed outlines.
  - The page title is now "Achievements", matching the navigation.

## Plans, settings and the admin app

Built in UI phase 7, from the reference's billing, settings and admin screens.

- **Plans:**
  - Plan cards with the name in Playfair and the price split into a large amount and the
    period, read as one line by screen readers.
  - The current plan has an emerald ring, and paid subscriptions have a light gold tint.
  - The reference's "Most popular" badge is left out: nothing measures popularity.
- **Plan and billing:** the shared title block, with the plan, usage and payments as cards.
- **Settings:**
  - A section menu (Goal and level, Reminders, Appearance, Privacy, Account): a column beside
    the sections on large screens, a sideways row on phones.
  - A profile card: initials, name, email, the level being worked towards, and "Edit profile"
    (which jumps to Goal and level).
  - Each section is a card. Nothing was removed: password change, sign-out everywhere and
    account deletion are in Account.
- **Admin app:**
  - The emerald navigation column, as in the learner app: the flag mark with
    "DeutschAI Admin", the current page marked with a gold edge, a thin scrollbar, and the
    appearance menu and sign-out styled for the column.
  - Page titles in Playfair, and cards with the soft shadow throughout.
  - The reference's admin dashboard of users, subscriptions and revenue isn't built: the API
    has no revenue analytics (see "Decisions needed" in DEVELOPMENT_ROADMAP.md). The existing
    Analytics and AI usage pages stay where they are.

## Mobile app

Phase 8 of the UI redesign, from the reference's phone screens. The colours already came from
the shared tokens. This phase brings the shapes and the key screens in line with the web app.

- **Brand:** the flag coin (rounded by its container, with no SVG clip ids) and the wordmark.
  `Logo` takes `onDark` for emerald panels.
- **Controls:**
  - Buttons are pills, with a new gold `stamp` variant for the main call to action on emerald.
  - Cards have 18px corners and a soft shadow.
- **Tab bar:** taller, with the current tab on sage.
- **Welcome:**
  - An emerald panel with the flag, "Learn German with clarity, confidence and joy" and the
    Neuschwanstein photo. The photo is a 1000px copy of the approved one, credited as on the
    web.
  - Then the route chooser, and a gold "Create account" button.
- **Home:**
  - "Continue learning", an emerald card for the lesson worked on last, or the one after the
    last completed lesson. It is hidden until the learner has started a lesson.
  - The greeting reads "Guten Tag, Asha!", and the notification bell sits in a round button.
- **Fonts:** Playfair Display (600 and 700) for display, title and heading text, and Inter
  (400–700) for everything else. They come from `@expo-google-fonts/playfair-display` and
  `@expo-google-fonts/inter`, installed on 6 December 2026 with approval. Archivo is removed.

### Photography

Photos of German places carry the editorial look. They live in `apps/web/public/photos`;
`src/lib/photos.ts` records each one's alt text, crop position, author, source and licence.
`PhotoPanel` shows a photo cropped to its box, and the footer credits every photo shown. Only
use photos you may use: the team's own, or free-licence ones (the Unsplash License, CC0, CC BY
or CC BY-SA with the credit). Until a slot has a photo, `PhotoPanel` draws an illustrated town
in the emerald palette, so a page never shows a broken image.

## Shared code

| Package | Contents |
| --- | --- |
| `@deutschai/design-tokens` | tokens, contrast maths, CSS generators |
| `@deutschai/domain` | the routes and the level each needs, exams, explanation languages, mistake labels, profile validation, auth form rules, Supabase error messages, date formatting |
| `@deutschai/api-client` | the typed API client, `ApiError` and `unwrap` |

The route requirements come from the verified research in
[BUSINESS_MARKET_RESEARCH.md](BUSINESS_MARKET_RESEARCH.md). The interface always adds
"Rules change. Confirm with the German mission or authority handling your application."

## Components

| Component | Web (`apps/web/src/components`) | Mobile (`apps/mobile/src/components`) |
| --- | --- | --- |
| Button | `ui/button.tsx` (shadcn, 40–44px) | `ui/button.tsx` (44–48pt, busy and disabled states) |
| Text field | `ui/input.tsx`, `forms/password-input.tsx` | `ui/text-field.tsx` (label, hint, error, show/hide) |
| Form | `ui/form.tsx` (react-hook-form + zod) | `profile/use-profile-form.ts` (same zod rules) |
| Single choice | `ui/radio-group.tsx`, `profile/choice-card.tsx` | `ui/choice.tsx` |
| Select, checkbox | `ui/select.tsx`, `ui/checkbox.tsx` | `Switch` (React Native) |
| Card, list | `ui/card.tsx`, lists in pages | `ui/card.tsx`, `ui/list.tsx` |
| Level ladder | `level-ladder.tsx` | `ui/level-ladder.tsx` |
| Navigation | `app-shell/` (emerald column, top bar, search, bottom bar, menu sheet) | Expo Router tabs and stack |
| Modal | `ui/dialog.tsx`, `ui/sheet.tsx` | `ui/dialog.tsx` (`ConfirmDialog`) |
| Notifications | `ui/sonner.tsx` toasts, `app-shell/notification-bell.tsx` | `ui/toast.tsx`, notifications screen |
| Loading | `states/spinner.tsx`, `ui/skeleton.tsx` | `ui/states.tsx` (`LoadingView`, `Skeleton`) |
| Error | `states/error-state.tsx` | `ui/states.tsx` (`ErrorView`) |
| Empty | `states/empty-state.tsx` | `ui/states.tsx` (`EmptyView`) |
| Theme | `theme-toggle.tsx` (next-themes) | `lib/theme.tsx` (NativeWind, saved choice) |

The web primitives come from shadcn/ui, restyled to the tokens. The full list, with variants
and when to use each, is in [UI_COMPONENTS.md](UI_COMPONENTS.md).

### States

- **Loading:** skeletons shaped like the content, with a spoken "Loading …" label.
- **Error:** what failed, the server's message, a "Try again" button and the support reference
  (the API's `correlation_id`). A suspended account gets its own message.
- **Empty:** what will appear here, and the next step when there is one.

## Screens

### Web

| Path | Who | What |
| --- | --- | --- |
| `/` | everyone | landing page: hero, route chooser, practice areas, courses, exams, live pricing |
| `/sign-in`, `/sign-up`, `/forgot-password` | signed out | auth forms; signed-in users are sent to `/dashboard` |
| `/auth/callback`, `/auth/confirm` | email links | exchange the one-time code, then continue |
| `/reset-password` | signed in (from the email link) | choose a new password |
| `/onboarding` | signed in, no profile | four steps: route, levels, exam, preferences |
| `/dashboard` | signed in | goal and ladder, courses for the target level, mistakes, lesson counts |
| `/courses` | signed in | courses by level; each opens its module and lesson outline |
| `/mistakes` | signed in | mistakes by type; mark as reviewed |
| `/notifications` | signed in | all or unread; mark one or all as read |
| `/settings` | signed in | goal and level, appearance, change password, sign out (here or everywhere) |

`proxy.ts` redirects signed-out visitors from protected paths to `/sign-in?next=…` and back
afterwards (only to paths on this site). The app shell sends learners without a profile to
onboarding. Every link in the navigation and on the pages opens a working page.

### Mobile

| Screen | Who |
| --- | --- |
| Welcome (route chooser), sign in, create account, reset password | signed out |
| Onboarding (four steps) | signed in, no profile |
| Tabs: Home, Courses, Mistakes, Profile; plus Notifications, Course, Goal and level, Change password | signed in with a profile |
| Reset password (`deutschai://reset-password?code=…`) | from the email link |

`Stack.Protected` guards decide which screens exist for each kind of visitor, so the app
always opens on the right one.

## Sign-in

Supabase Auth with email and password, in both apps.

- **Sign up:** creates the account; the API creates the user on its first request. A route
  chosen on the landing or welcome screen is carried into onboarding. When email confirmation
  is on, the app says to check email instead.
- **Sign in / out:** Supabase sessions (cookies on web, SecureStore on mobile). "Sign out of
  all devices" revokes every session after a confirmation dialog.
- **Password reset:** PKCE. The email link returns a one-time code to `/auth/callback` (web)
  or the app's reset screen (mobile), which exchanges it for a session.
- **API calls** send the access token; the backend verifies it against Supabase's public
  signing keys (ES256). On the web, a 401 from the API signs the user out and a suspended
  account sees its own message; on mobile, an account that fails to load shows the API's
  message with "Try again" and "Sign out".

## Accessibility

- Colour contrast checked by tests in both themes, including the tinted surfaces of the
  redesign (a colour at low opacity over a page or card).
- Keyboard: visible focus rings, a "Skip to content" link, focus moved to the step heading in
  onboarding, dialogs that trap focus, close on Escape and return focus.
- Screen readers: labelled controls, errors linked to their fields (`aria-describedby` on web,
  hints on mobile), `aria-current` in navigation, radio and checked states, announced toasts
  and loading states, decorative icons hidden.
- Touch targets of at least 44pt on mobile; nothing overflows at 375px on the web.
- Automated checks: axe-core runs in the web component tests; React Native Testing Library
  tests query by role and accessible name.

## Verified

Checked by hand against the local stack (Supabase CLI Auth, the API and its database):

- Web: sign-up from the landing page with the nursing route, validation, onboarding, saved
  profile, dashboard with real data, mistake review, notifications, course outline, dark mode,
  the sign-out-everywhere dialog, sign-out, `next` redirect after sign-in, wrong password,
  and password reset through the email link (from Mailpit) to a new password.
- Mobile (through Expo's web target at phone size): welcome, sign-in, tabs, course,
  notifications, dark mode, confirmation dialog, sign-out, then sign-up with the spouse route
  through onboarding (including a rejected past exam date) into the tabs. The Android bundle
  exports cleanly.

## Not built yet

- Taking lessons and exercises in the apps (the API supports attempts; there is no player).
- Google sign-in is built but switched off until it's configured (see "Public pages"); phone
  sign-in and multi-factor authentication for learners are not built.
- A native date picker on mobile (the exam date is typed as YYYY-MM-DD).
- Running the mobile app on a physical device or emulator; it has been checked through the
  web target and an Android export only.
- Interface languages other than English (explanation languages are stored, not used yet).
- The staff admin app's interface.
