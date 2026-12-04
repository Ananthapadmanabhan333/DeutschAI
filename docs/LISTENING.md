# Listening

Phase 12, built 4 December 2026. Learners listen to recordings of native German speakers at
the speed they choose, read the transcript after listening, write what they hear, answer
questions, repeat each sentence (shadowing) and save the recording's words for review. Staff
upload recordings, draft and check transcripts, and publish them through the same review
workflow as other content.

## Contents

- [What the learner can do](#what-the-learner-can-do)
- [The recordings](#the-recordings)
- [How a recording reaches the learner](#how-a-recording-reaches-the-learner)
- [Questions](#questions)
- [Progress and the learner model](#progress-and-the-learner-model)
- [The admin workflow](#the-admin-workflow)
- [Licensing](#licensing)
- [API and apps](#api-and-apps)
- [Configuration](#configuration)
- [Tests and checks](#tests-and-checks)
- [Limits and what is not built](#limits-and-what-is-not-built)

## What the learner can do

| Feature | Where | What they get |
| --- | --- | --- |
| Listening lessons by level | `/listening`, then the lesson | A1 and A2 lessons, each with its length, number of recordings and how many they have heard; their estimated listening mastery when there is enough evidence |
| Player | Every recording in a lesson | Play, pause, play again from the start, a position slider, and speeds 0.75×, 0.9×, 1× and 1.25× (the pitch stays the same) |
| Transcript | Under the player | Hidden until they have listened to the end (or ask for it), so they try to understand first; a lesson can show it from the start instead. The sentence being played is highlighted |
| Replay a sentence | Each line of the transcript | Plays only that sentence |
| Shadowing | Each line of the transcript | Record yourself repeating the sentence; it is recognised and scored like a Speaking exercise (needs voice consent, `docs/SPEAKING.md`) |
| Dictation | Lesson exercises | Hear a clip, type what you heard; spelling and capitals count, punctuation and spacing don't |
| Comprehension questions | Lesson exercises | Choice and gap questions that play a clip first |
| Vocabulary from the recording | Under the transcript | The published words that occur in the recording, with one button to add them all to their reviews |
| Credit | Under each recording | Who recorded it, the licence (linked) and the source |

## The recordings

| | A1 | A2 |
| --- | --- | --- |
| Native-speaker recordings | 10 sentences | 10 sentences |
| Published lessons | "Questions you hear every day", "Tom and Maria" | "Everyday life", "Feelings and opinions" |
| Questions in published lessons | 5 dictation, 5 comprehension | 3 dictation, 6 comprehension |
| Dialogue waiting for a recording | "Im Café: bestellen und bezahlen" (lesson "In the café", 2 questions) | "Beim Arzt anrufen: einen Termin machen" (lesson "Calling the doctor's practice", 2 questions) |

The sentence recordings come from Tatoeba, by two contributors who state German as their
native language (10 each), under CC BY 4.0. The owner chose this source on 4 December 2026,
together with original dialogue scripts, over AI-generated audio: the PRD requires lesson
audio recorded by people (CRS-NFR-02).

The two dialogues are original DeutschAI scripts. They are imported as drafts, with their
lessons and exercises, and stay unpublished until a person records them and the recording is
uploaded in the admin app. Nothing synthetic is published as lesson audio: an asset marked
"computer-generated voice" cannot be published as lesson audio. Since phase 13, recordings
have a purpose; exam recordings may use computer voices, labelled, and lessons can't use them
([EXAMS.md](EXAMS.md#the-listening-voices)).

All lesson and question text is original and **no German teacher has reviewed it yet**. The
four lessons are published locally with `content_import --publish-unreviewed`, which records
that in each review note.

Source files: `backend/content/listening-a1.yaml` and `listening-a2.yaml` (format in
`backend/content/README.md`). On import, a recording file missing from
`backend/.cache/speech/tatoeba/` is downloaded from its Tatoeba source, its checksum, length
and format are read, and it is stored like an upload.

## How a recording reaches the learner

1. **Storage.** Files live in the `content-audio` bucket (S3 API; Supabase Storage locally),
   under `audio/<sha256>.<ext>`, so the same file is never stored twice and a new file gets a
   new name. Uploading a file that already exists is refused and names the recording that has
   it.
2. **Signed links.** An `<audio>` element can't send the learner's token, so the API gives
   each published recording a link `/v1/media/audio/<id>?exp=…&sig=…`, signed with HMAC-SHA256
   (`DEUTSCHAI_MEDIA_SIGNING_KEY`). Links expire 6 hours after the end of the current hour, so
   a recording has the same link for the whole hour and browsers can cache it. A changed,
   expired or unknown link gets a plain 404.
3. **Streaming.** The media route supports `Range` requests (206 Partial Content, 416 for an
   impossible range), so seeking and mobile playback work; sends `ETag` (the checksum) and
   answers `If-None-Match` with 304; and sets `Cache-Control: private, max-age=<until expiry>,
   immutable`. The API keeps the 32 most recently played files in memory.
4. **Mobile.** The player loads only metadata until the learner presses play, recordings are
   short compressed files (MP3, 9–15 KB per sentence), and cached copies are reused until the
   link expires. Native mobile screens come in phase 14.

Only published recordings get learner links. Staff get a link to any recording, drafts
included, from the admin API.

## Questions

A question can play a recording, or part of one: `audio: {asset_id, start_ms, end_ms}`. The
learner view adds a signed `url`; the answer is never sent.

`dictation` is a new question type, scored in code (`modules/content/scoring.py`):

- the learner's text and each accepted answer are compared after removing punctuation
  (including German quotation marks and dashes) and extra spaces, and treating the
  typographic apostrophe like `'`;
- spelling and capital letters count: "wo kann ich parken" is wrong, as capitals carry meaning
  in German;
- a dictation question must have a recording.

Choice, gap and word-order questions may also play a recording. The question's `skill` tag
(from its exercise) makes listening answers count as listening evidence.

A lesson or exercise can't be published while a recording it uses is unpublished
(`audio_not_published`), so learners never meet a broken player.

## Progress and the learner model

- **Listening progress** (`learning.audio_progress`, one row per learner and recording): times
  played, last and furthest position, last speed, and when it was completed: when the learner
  reached the end, or heard 90% of it. The player reports when playback starts, every
  5 seconds while playing, and at the end. Progress is a convenience: playback never fails because
  a report fails.
- **Listening lessons** (`GET /v1/listening`) show recordings heard per lesson.
- **Learner intelligence.** Answers to listening exercises feed a per-skill mastery estimate
  (`skills` in `GET /v1/insights`), shown on the Progress page and on `/listening`. A
  recommendation suggests the next listening lesson at the learner's level: with priority 78
  ("based on your checked results") when their listening answers show it needs work, or 50
  ("based on your goals") when they haven't practised listening yet.
- **Shadowing** attempts are stored with the speaking attempts (kind `shadowing`) and appear in
  the Speaking history.

## The admin workflow

Recordings are publishable content, reviewed like courses and words (`docs/DATABASE.md`).

1. **Upload** (`/audio` in the admin app): file, title and level. MP3, M4A, AAC, OGG, WAV or
   WebM, up to 30 MB and 15 minutes. The API decodes the file and reads its length; a file that
   doesn't decode is refused. A script imported without a file gets its recording the same way
   on its own page.
2. **Draft the transcript** (optional): speech recognition (faster-whisper, as in Speaking)
   fills the transcript and splits it into timed sentences, and adds a note that every word must
   be checked against the recording.
3. **Check and complete** on the recording's page: play each timed sentence (playback stops at
   the sentence end), correct the transcript and timings (one sentence per line: `start end
   text`, in seconds), name the speakers, choose the licence, add the licence link, attribution
   and source where the licence needs them. The page lists what still blocks publishing.
4. **Submit for review.** A recording with anything still missing can't be submitted
   (`audio_not_ready`).
5. **Review and publish** (reviewers, with a note), from the recording or the review queue.
6. **Use it**: a "Recording" block in a lesson (transcript shown after listening or from the
   start, optional instructions), or a question's audio with optional start and end times.

Replacing a draft's file or deleting a draft also deletes the old file from storage.

What blocks publishing (`publish_blockers`): no file (still a script); a computer-generated
voice; no transcript; no timed sentences, or sentences out of order, overlapping or ending
after the recording; no speakers; no licence; for CC BY and CC BY-SA, no attribution or no
source and licence links.

## Licensing

Every recording carries `licence` (`owned` "Recorded for DeutschAI", `cc_by_4`, `cc_by_sa_4`,
`cc0`, `public_domain`), `licence_url`, `attribution` (shown to learners exactly as written),
`source_url`, `speakers` and `is_synthetic`. The learner page shows the credit under every
recording, as CC BY requires. Tatoeba sentence texts are CC BY 2.0 FR; the attribution names
both licences.

Recordings made for DeutschAI should be `owned`, with a signed release from each speaker kept
outside the app (not built: see limits).

## API and apps

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/v1/lessons/{id}` | now includes `audio`: each recording of the lesson's blocks with its link, link expiry, segments, credit and words |
| GET | `/v1/listening` | published listening lessons with recordings heard |
| GET | `/v1/audio-progress?asset_ids=` | the learner's progress for those recordings |
| PUT | `/v1/audio-progress/{asset_id}` | `{position_ms, duration_ms, rate, started, ended}` |
| GET | `/v1/media/audio/{asset_id}?exp&sig` | the file; no token, signed link only |
| POST | `/v1/speech/audio/{asset_id}/segments/{index}/attempts` | multipart; shadowing one sentence |
| GET, POST, PATCH, DELETE | `/v1/admin/content/audio[/{id}]` | the generic admin content routes, plus `submit`, `publish` and `archive` |
| POST | `/v1/admin/content/audio/upload` | multipart: `file`, `title`, `cefr_level` |
| POST | `/v1/admin/content/audio/{id}/file` | multipart: `file`; adds or replaces a draft's recording |
| POST | `/v1/admin/content/audio/{id}/draft-transcript` | speech recognition fills the transcript and segments |
| GET | `/v1/admin/content/audio/{id}/link` | a signed link to any recording |

Web: `/listening`, the `audio` block and audio questions in the lesson player
(`apps/web/src/components/listening`), the Skills section on `/progress`. Admin: `/audio`
(list and upload), `/audio/[id]` (check, complete, review), the "Recording" block kind, and
the dictation type and audio clip in the question form.

## Configuration

| Setting | Default | Notes |
| --- | --- | --- |
| `DEUTSCHAI_CONTENT_AUDIO_BUCKET` | `content-audio` | |
| `DEUTSCHAI_MEDIA_SIGNING_KEY` | a fixed development key | required in staging and production |
| `DEUTSCHAI_S3_*` | | shared with Speaking (`docs/SPEAKING.md`) |

## Tests and checks

| Suite | What |
| --- | --- |
| `tests/unit/test_listening.py` | signed links (expiry, tampering, another key), clip links in question payloads, dictation scoring, segments drafted from recognised words, publish blockers, the importer's dictation format |
| `tests/integration/test_listening_api.py` | review workflow and blockers, duplicates and wrong formats, a script waiting for its recording, lessons blocked by unpublished audio, signed streaming with Range, 416, ETag and 404s for tampered or expired links, dictation and listening questions scored, progress and the listening overview, shadowing, listening evidence and recommendations in insights, files removed from storage on replace and delete |
| `apps/web/src/components/__tests__/listening.test.tsx` | transcript held back until listened, progress at the end, consent before shadowing, adding the words, the dictation input, the listening page (with the axe accessibility check) |
| `apps/admin/src/components/*.test.ts` | timed-sentence lines, clip times, the dictation answer |

Checked in the browser on 4 December 2026 against the local API, with the native clips:
a recording played to the end opened the transcript and recorded progress; a dictation answer
was marked; shadowing through the recorder scored 100%; in the admin app a recording was
uploaded, its transcript drafted by speech recognition ("Wo kann ich parken?"), completed,
submitted and found in the review queue, then deleted with its file; a dictation question
and a recording block were added to a draft lesson and removed again. Sentence playback stops
within a few milliseconds of the sentence end (checked every animation frame; the browser's
`timeupdate` event alone overshot by up to a quarter of a second).

## Limits and what is not built

- **Only A1 and A2**, 20 single-sentence recordings and 4 published lessons. B1 and above
  need longer recordings: dialogues, announcements and interviews, recorded by people.
- **The two dialogue scripts have no recording yet.** Someone has to record them (two voices,
  about 30 seconds each), with a release.
- **No speaker releases or contracts are tracked** in the app.
- **No German teacher has reviewed** the questions, scripts or lesson text.
- **Mobile screens** are phase 14. The web player works in mobile browsers.
- **No offline downloads.** Recordings are cached only by the browser, until their link
  expires.
- **Listening exam parts** (Goethe, telc, TestDaF, ÖSD) are phase 13.
- **The in-memory file cache is per API process.** A CDN in front of the media route is the
  production plan (`docs/SYSTEM_ARCHITECTURE.md`).
