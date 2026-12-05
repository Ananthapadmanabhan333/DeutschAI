# Motivation: daily goal, streak, XP, milestones and reminders

PRD module M12 (GAM-FR-01 to 06, the P0 requirements), built in phase 15. The weekly summary
(phase 18) uses the same activity and goal; see [ANALYTICS.md](ANALYTICS.md). Weekly quests and
leagues (P1) and cohort challenges and share cards (P2) are not built.

Code: `backend/src/deutschai/modules/engagement/rules.py` (the rules, pure functions),
`motivation.py` (the service), `push.py` (reminders); every module's `public.daily_activity`
(the counts); web `components/motivation/*`; mobile `components/motivation/*`.

## How it works

Each module reports what a learner did per local calendar day, as counts: lessons completed,
questions answered, cards reviewed, texts written and rewritten, sentences and tasks spoken,
tutor messages, mock and practice parts, seconds of listening and of timed exam work, and
more. The engagement module turns the counts into minutes, XP, a streak and milestones on every
request (`GET /v1/me/motivation`). Nothing is stored except the goal history, so:

- the result is the same on every device;
- work done offline counts on the day it was done once it uploads (offline exercises and lesson
  completions now keep the time they happened, not the upload time);
- a rule change applies to the whole history at once.

## Daily goal (GAM-FR-01)

Choices: 5, 15, 30, 45 or 60 minutes (a goal set earlier to another value stays selectable).
Minutes come from completed work, not from time with the app open:

| Work | Minutes |
| --- | --- |
| Lesson completed | 3 |
| Question answered (exercise or practice) | 0.5 |
| Review card | 0.25 |
| Mistake marked as resolved | 0.5 |
| Text written | 10 |
| Sentence spoken or repeated | 0.5 |
| Spoken task answer | 2 |
| Message to the tutor | 1 |
| Mock or practice exam part | the real time, up to its deadline |
| Recording listened to the end | its length |

A day counts at most 600 minutes. Changing the goal applies from that day on: past days are
judged against the goal they had (`engagement.goal_history`).

## Streak and freezes (GAM-FR-02)

The streak counts days in a row with the goal met. Today counts once its goal is met; until then
the streak shown is the one up to yesterday ("keep going").

A day without the goal met is covered by a **free freeze** while the calendar month has one
left (2 a month, `DEUTSCHAI_STREAK_FREEZES_PER_MONTH`) and a streak is running. Freezes are used
automatically, only when needed, and come back each month. They are never sold and cannot be
bought back. When there is none left, the streak starts again; the app then says "Start a new
streak today. Your longest so far: N days", never that something was lost.

## XP (GAM-FR-04)

XP rewards producing German more than recognising it:

| Work | XP |
| --- | --- |
| Mock part | 40 |
| Written text | 30, plus 20 for a rewrite using its feedback |
| Unit test passed | 25 |
| Spoken task answer | 20 |
| Practice exam part | 15 |
| Lesson completed | 10 |
| Exercise passed | 5 |
| Sentence spoken | 3 |
| Mistake resolved | 3 |
| Tutor message | 2 (at most 30 a day) |
| Answered question, practice answer, review card | 1 each, together at most 60 a day |
| Listening | 1 a minute (at most 20 a day) |

## Exam countdown (GAM-FR-03)

With an exam date ahead, the dashboard (web) and home tab (mobile) show the exam, the days left,
what the phase means (preparing, sprint, final days), each module's practice readiness from the
mocks, and today's three tasks from the recommendations.

## Milestones (GAM-FR-05)

Twelve milestones, defined in `rules.py` and seeded into the achievements catalogue (migration
`0012`): first lesson, unit test passed, 500 reviews, 100 nouns mastered (article cards reviewed
three times in a row and scheduled three weeks ahead), first text, text improved, first spoken
answer, first mock, B1 writing at the practice pass mark (60%), 7-day and 30-day streaks, and 30
goal days. Each is awarded once, with an in-app notification and a toast. Staff can edit the
wording or retire a milestone in the admin app; retired ones are not awarded.

## Reminders (GAM-FR-06)

Settings (`GET` and `PUT /v1/me/reminder-settings`): how often (daily, fewer, off), the time
reminders may start (default 19:00) and quiet hours (default 22:00 to 07:00), in the learner's
time zone. "Fewer reminders" is one tap on any reminder notification
(`POST /v1/me/reminder-settings/fewer`): daily becomes at most one every three days, and fewer
becomes off.

`python -m deutschai.reminders`, run hourly (no scheduler yet), sends each learner at most one
learning reminder a day (every third day with "fewer"), at the first run after their chosen
time, never in quiet hours, and only while today's goal isn't met. The exam countdown (28, 7 and
1 days before) shares the same single reminder. The most useful message wins: the exam
countdown, then a streak to keep ("Day 6 of your streak: 7 minutes of practice today keeps it
going"), then reviews due, then the goal. Each notification records the learner's local day, so
the cap follows their calendar. Push delivery is still off until Firebase and APNs credentials
exist ([OFFLINE.md](OFFLINE.md)); reminders always appear in the app.

## Ethical-design checklist (GAM-NFR-01)

Checked by engineering in phase 15. **Still needs sign-off by the product and design leads**
before launch, as the PRD requires.

| Check | Status |
| --- | --- |
| No fake urgency: every countdown and number is real | yes: days to the learner's own exam date; minutes and streak from their own work |
| Nothing to buy: no paid streak repair, no paid freezes | yes: freezes are free, automatic and monthly |
| No guilt: a missed day or an ended streak is never presented as a loss | yes: "Start a new streak today"; reminders state facts ("7 minutes to today's goal") |
| Notifications are capped and quiet at night by default | yes: at most one learning reminder a day, quiet 22:00 to 07:00 |
| Reducing or stopping reminders is one tap | yes: "Fewer reminders" on each reminder; Off in settings |
| XP and milestones reward real learning, not taps | yes: production weighted, easy repeatable work capped, milestones tied to lessons, tests, texts, speaking, mocks |
| No comparison with other learners | yes: no leagues or leaderboards (leagues are P1, opt-in when built) |
| The time counted is explained | yes: "How minutes are counted" on the dashboard and home tab |

## Tests

- `backend/tests/unit/test_motivation_rules.py`: minutes, XP caps, streak and freeze rules,
  milestones, quiet hours, and the PRD's **scripted 60-day simulation** in four time zones
  (including a daylight-saving change) with offline work uploaded three days late.
- `backend/tests/integration/test_motivation_api.py`: offline work counted on its day, a
  streak, a changed goal leaving past days alone, milestones awarded once, a retired milestone
  not awarded, reminder settings and "fewer", reminders at the chosen time, never in quiet
  hours, one a day, the exam countdown first, and none once the goal is met.
- Web and mobile component tests for the Today panel, reminder settings and route mapping.

## Not built or not checked

- Weekly quests and leagues (P1), cohort challenges and share cards (P2).
- A "plan-derived" goal (GAM-FR-01 mentions it).
- Notification copy in Hindi and Malayalam (GAM-NFR-03): English only for now.
- A scheduler for the hourly reminder run.
- The summary is worked out on every request (about a dozen grouped queries); it may need
  caching for learners with long histories.
- The XP and minute weights are initial values, not tuned with real learners.
