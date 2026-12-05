# UI components

The shared web components in `packages/ui/src` (used by the learner app and the admin app) and
the learner app's shell in `apps/web/src/components/app-shell`. Visual rules are in
[DESIGN_SYSTEM.md](DESIGN_SYSTEM.md); this page says what exists and when to use each piece.
Import from `@deutschai/ui/<file>`.

## Status by UI phase

| Phase | Components |
| --- | --- |
| 1 (done) | Tokens and fonts; restyled Button, Card, Badge, Progress; new ProgressRing, IconTile, Stat, Kbd; app shell (emerald column, top bar, search, bottom bar, menu sheet, upgrade panel); Logo |
| 2–9 | Added as the screens need them; each new component is listed here when it lands |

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

## Tests

`apps/web/src/components/__tests__`: `nav-items.test.tsx` (the twelve destinations in order,
current page, owned paths, bottom bar, search matching), `app-search.test.tsx` (keyboard,
grammar and word results, navigation, accessibility), `design-system.test.tsx` (ladder,
states, password field, progress ring). Accessibility is checked with axe in each.
