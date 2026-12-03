# DeutschAI design system

One set of tokens and rules for the learner web app (`apps/web`) and the mobile app
(`apps/mobile`). This page covers the visual language, the components, the screens and how
sign-in works.

## Direction

**Exam form, not app candy.** DeutschAI's learners are adults preparing for a certificate
their visa, job or university depends on. The interface should feel like a calm, exact
document: cool paper and ink, one petrol colour for actions, and generous space.

- **One bold element: the level ladder.** The six CEFR levels drawn as rising steps. The
  learner's target is stamped in yellow and the levels already reached are filled in petrol.
  It appears on the landing page (route chooser), in onboarding, on the dashboard and on
  the auth screens. Nothing else uses the stamp colour.
- **Left-aligned and quiet everywhere else.** No gradients, no card grids for their own sake,
  no decorative numbering (the only numbered list is "How it works", which is a sequence).
- **Plain, specific words.** Buttons say what happens ("Save and go to dashboard", "Mark as
  reviewed"). Errors say what went wrong and what to do. Empty states say what will appear.

## Tokens

The source is `packages/design-tokens/src/tokens.ts`. Apps never hard-code colours.

```powershell
pnpm tokens:generate
```

That command writes `apps/web/src/app/tokens.css` (CSS variables and a Tailwind 4 `@theme`),
`apps/mobile/src/global.css` (NativeWind variables) and `apps/mobile/tailwind.tokens.json`. A
test fails if any generated file is out of date.

### Colour

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| `background` | `#F5F6F3` paper | `#0F1513` | page |
| `foreground` | `#18211F` ink | `#E8ECE9` | text |
| `card` | `#FFFFFF` | `#161E1C` | surfaces |
| `primary` | `#0B5D57` petrol | `#5CC2B6` | actions, links, current item |
| `secondary` | `#E3ECE9` | `#1D2D2A` | selected options, tints |
| `muted-foreground` | `#5B6763` | `#9DA9A4` | secondary text |
| `stamp` | `#E3B23C` | `#E8BE55` | the target level and passes only |
| `destructive` | `#B42318` | `#F2796A` | errors, irreversible actions |
| `success` / `warning` | `#1D7348` / `#8A5A00` | `#62C793` / `#E6B65C` | status text |
| `border` | `#DDE1DC` | `#2A3431` | hairlines (decorative) |
| `input` | `#858F8A` | `#68756F` | form control outlines |

Every text/background pair is checked in both themes against WCAG 2.2 AA (4.5:1 for text, 3:1
for control outlines and the focus ring) in `packages/design-tokens/src/tokens.test.ts`.

### Typography

One family, **Archivo**.

- Web: the variable font with its width axis. Headings use width 82 (semi-condensed, like
  German signage and official forms); body text uses width 100.
- Mobile: static files. Headings use **Archivo Narrow**, the family's narrow companion,
  because static fonts cannot vary width.

Scale (major third, 16px body): 12, 14, 16, 20, 25, 31, 39, 49, 61. Mobile text scales with
the system font size, capped at 1.8×.

### Radius and motion

Radius follows hierarchy: 6 (small), 8 (controls), 12 (cards), 20 (sheets and dialogs).
Motion is short (120–320 ms) and only answers an action: opening, closing, confirming.
Web disables animation under `prefers-reduced-motion`; mobile skeletons hold still when the
device asks for reduced motion.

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
| Navigation | `app-shell/` (sidebar, menu sheet, account menu) | Expo Router tabs and stack |
| Modal | `ui/dialog.tsx`, `ui/sheet.tsx` | `ui/dialog.tsx` (`ConfirmDialog`) |
| Notifications | `ui/sonner.tsx` toasts, `app-shell/notification-bell.tsx` | `ui/toast.tsx`, notifications screen |
| Loading | `states/spinner.tsx`, `ui/skeleton.tsx` | `ui/states.tsx` (`LoadingView`, `Skeleton`) |
| Error | `states/error-state.tsx` | `ui/states.tsx` (`ErrorView`) |
| Empty | `states/empty-state.tsx` | `ui/states.tsx` (`EmptyView`) |
| Theme | `theme-toggle.tsx` (next-themes) | `lib/theme.tsx` (NativeWind, saved choice) |

The web primitives come from shadcn/ui. They were restyled to the tokens, given larger touch
targets, and taken off the stray `cn` npm package that the CLI installed.

### States

- **Loading:** skeletons shaped like the content, with a spoken "Loading …" label.
- **Error:** what failed, the server's message, a "Try again" button and the support reference
  (the API's `correlation_id`). A suspended account gets its own message.
- **Empty:** what will appear here, and the next step when there is one.

## Screens

### Web

| Path | Who | What |
| --- | --- | --- |
| `/` | everyone | landing page with the route chooser |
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

- Colour contrast checked by tests in both themes.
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
- Google or phone sign-in, and multi-factor authentication.
- A native date picker on mobile (the exam date is typed as YYYY-MM-DD).
- Running the mobile app on a physical device or emulator; it has been checked through the
  web target and an Android export only.
- Interface languages other than English (explanation languages are stored, not used yet).
- The staff admin app's interface.
