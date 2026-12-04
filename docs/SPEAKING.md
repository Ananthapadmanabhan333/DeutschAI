# Speaking and pronunciation

Phase 11, built 4 December 2026. Learners read and repeat sentences that practise difficult
German sounds, answer speaking tasks out loud, and speak in the tutor's role plays. Speech is
recognised on DeutschAI's own server; model sentences are read by an AI voice; spoken answers
get AI feedback on content, grammar and vocabulary.

## Contents

- [What the learner can do](#what-the-learner-can-do)
- [How a recording is handled](#how-a-recording-is-handled)
- [Providers](#providers)
- [Scoring](#scoring)
- [Consent, storage and retention](#consent-storage-and-retention)
- [Errors the learner can meet](#errors-the-learner-can-meet)
- [The speech check: tests with real German audio](#the-speech-check-tests-with-real-german-audio)
- [API and web app](#api-and-web-app)
- [Tests](#tests)
- [Limits and what is not built](#limits-and-what-is-not-built)

## What the learner can do

| Feature | Where | What they get |
| --- | --- | --- |
| Pronunciation exercises | `/speaking/sets/<id>` (8 sets: ü/u, ö/o, ch, r, final b/d/g, vowel length, ei/ie, z/s/sch) | Read a sentence aloud; see which words were heard clearly, which were heard as another word ("Tür" heard as "Tour") or not heard; a clarity percentage; speed and pauses |
| Sentence repetition (shadowing) | 5 "repeat after me" sets, A1–B1 | Listen to the model first (the text is hidden until they ask for it), repeat, same result |
| Speaking assignments | `/speaking/tasks/<id>` (10 tasks, A1–B1, in the style of exam speaking parts; four of them, with word cards, are the speaking parts of the A1 practice papers in [EXAMS.md](EXAMS.md)) | Optional preparation timer; record up to the task's limit; transcript with unclear words marked; words per minute and pauses; AI feedback on each content point, minimal corrections, vocabulary notes, strengths, what to work on, and a natural model answer |
| Speaking role play and AI conversations | The tutor's ten role-play scenarios | A microphone button puts what they said into the message box, for them to check before sending; a Listen button reads each tutor reply aloud |
| Shadowing a recording | Each sentence of a listening recording (phase 12, [LISTENING.md](LISTENING.md)) | Repeat a native speaker's sentence; scored the same way, stored as a `shadowing` attempt |
| Performance history | `/speaking` and `/speaking/attempts/<id>` | Recordings of the last eight weeks: average clarity, speed, minutes spoken today, words often not heard clearly, best clarity per set; replay of their own recording next to the model; delete any result |

All 65 sentences and 10 tasks are original DeutschAI material. **No German teacher has
reviewed them yet** (`reviewed_by: null` in `modules/speech/exercises.yaml`).

## How a recording is handled

1. The browser records with `MediaRecorder` (WebM/Opus in Chrome, Edge and Firefox; MP4/AAC
   in Safari), with echo cancellation and noise suppression, a live level meter, a timer and
   an automatic stop at the exercise's limit. The learner can listen to the take before
   sending it.
2. The API checks the recording before anything else: consent given, size (5 MB), format, that
   it decodes as audio (PyAV), length (0.4 s up to the exercise's limit) and the daily
   allowance (30 minutes of audio per learner per UTC day, `speech_daily_seconds_per_user`).
3. faster-whisper recognises it on the server, in German, with word timestamps and a
   probability per word. The expected sentence is never given to the recogniser, so it cannot
   "hear" what it expects.
4. Scoring in code (below). For speaking tasks, the transcript, with unclear words marked
   `[?wort]`, goes to the `speaking.evaluate` AI task.
5. The result is stored (`speech.attempts`). The recording is kept only if the learner allowed
   it, in private object storage, for 30 days.

The role-play voice turn (`POST /v1/speech/transcriptions`) runs steps 1–3 and returns the
text; nothing but the audio seconds (for the daily allowance) is stored.

## Providers

The `ai` module holds both interfaces, so only it imports speech libraries (ADR-009):

| Capability | Interface | Implementation | Why |
| --- | --- | --- | --- |
| Speech-to-text | `SpeechRecognizer` (`modules/ai/speech.py`) | faster-whisper `small`, int8 on CPU (`providers/whisper_stt.py`), MIT licence | Chosen by the owner (4 December 2026) over Azure AI Speech and Gemini audio: per-word probabilities for the confidence gate (ADR-011), no account, audio never leaves the server |
| Text-to-speech | the gateway task `speech.synthesize` (`config/tasks.yaml`) | `gemini-3.8-flash-lite-tts`, voice Kore, MP3 through the Interactions API; falls back to `gemini-3.8-flash-tts` | The existing key; versioned prompt, ledger, spend limits and fallback like every AI task. The speaking style goes in as a style annotation, so it is never read aloud |
| Feedback on spoken answers | the gateway task `speaking.evaluate` | `gemini-3.8-flash`, prompt `speaking/evaluate@1`, output `SpeakingFeedback` | Same route as the other teaching tasks |

The Whisper model (about 480 MB) is downloaded from Hugging Face into `speech_whisper_dir`
on first use; Docker mounts `backend/.cache` so the API container shares the host's copy.
Another recogniser can be added behind `SpeechRecognizer` without touching the speech module.

Model audio is cached in object storage per text, prompt version and voice, shared by all
learners. `python -m deutschai.modules.speech.prerender` generates it for every sentence and
task prompt (done on 4 December 2026: 71 texts, about $0.037), so learners never wait for the
first play (a fresh synthesis took about 7 s).

## Scoring

All scoring is code in `modules/speech/assess.py`; no AI judges pronunciation.

**Sentences (pronunciation and repeat).** The recognised words are aligned with the target
sentence (case, punctuation, ß/ss and numbers written as digits are ignored). Each target word
is:

| Status | Meaning | Counted? |
| --- | --- | --- |
| clear | heard as the word, probability ≥ 0.45 | yes, as right |
| different | heard as another word with probability ≥ 0.45 ("Tür" → "Tour") | yes, as not clear |
| missing | nothing heard in its place | yes, as not clear |
| unsure | heard with probability < 0.45, or split or merged by the recogniser ("Diät" heard as "die Eid") | **no**: shown, never counted against the learner |

Clarity is clear words ÷ counted words. If more than a third of the words are unsure, or
nothing is heard, there is no score and the learner is asked to repeat (PRD SPK-FR-04).

**Free answers (tasks).** The same confidence gate decides whether the answer is clear enough
for feedback. The AI's corrections are checked in code: each must quote words that are in the
transcript and must not touch an unclear word, and there must be one content-point verdict per
task point; an answer that fails gets one repair attempt (the gateway passes the prompt's
inputs to the output check). Distinct words are counted in code.

**Fluency.** Words per minute (from the first word's start to the last word's end) and pauses
of 0.7 s or more, computed from the word timestamps.

**What clarity is not.** It is intelligibility to one speech recogniser: a practice estimate,
not a pronunciation grade, and not checked against teachers. Every result says so. Phoneme-level
scoring (PRD SPK-FR-12) is not built: it stays off until a provider passes a fairness check
across Hindi, Malayalam, Tamil and Telugu speakers.

## Consent, storage and retention

- **Consent first.** Nothing is recorded or processed until the learner allows voice
  processing (`PUT /v1/speech/consent`). Keeping recordings for replay is a separate choice.
  The consent text is versioned (`CONSENT_VERSION`); a new version asks again.
- **Where audio goes.** Recognition runs on DeutschAI's server; audio is never sent to an AI
  company. The transcript of a speaking-task answer goes to the feedback model like a typed
  answer, with e-mail addresses and phone numbers removed by the gateway.
- **Storage.** Kept recordings are in a private bucket (`speech_bucket`) reached only through
  the API (`GET /v1/speech/attempts/{id}/recording`, owner only, `Cache-Control: private,
  no-store`). Production uses AWS S3 with server-side encryption
  (`DEUTSCHAI_S3_SERVER_SIDE_ENCRYPTION`) and refuses to start without object storage; local
  development uses the Supabase stack's S3 endpoint (a private bucket: a public read was
  refused in the check).
- **Retention.** Recordings are deleted 30 days after recording
  (`speech_recording_retention_days`). `python -m deutschai.modules.speech.purge`, to run
  hourly, deletes expired recordings and any recording file whose result no longer exists (for
  example after an account is deleted). Withdrawing consent, or turning off "keep recordings",
  deletes all kept recordings at once; deleting a result deletes its recording.

## Errors the learner can meet

| Situation | What they see |
| --- | --- |
| Microphone blocked | How to allow the microphone for the site, then try again |
| No microphone, or in use by another app | Connect one / close the other app |
| Browser can't record | Which browsers work |
| Very quiet take | A warning before sending, and a hint in the result |
| Recording too short, too long, empty, unreadable or in an unsupported format | Says which, and what to do (`speech_too_short`, `speech_too_long`, `speech_empty`, `speech_unreadable`, `speech_unsupported_format`) |
| Daily allowance used | When it resets (`speech_daily_limit`, 429) |
| Recogniser fails | "Your recording wasn't saved. Try again in a moment." (`speech_unavailable`, 503) |
| Unclear audio | No score; asked to repeat |
| Feedback model unavailable | The transcript and fluency are kept; the result says feedback isn't available |
| Model voice unavailable | Under the Listen button, with the rest of the page working |

## The speech check: tests with real German audio

`python -m deutschai.evals.speech` runs the recogniser and the scoring on three sets. Run on
4 December 2026 with `faster-whisper small` (int8, CPU):

| Set | Clips | Word error rate | Transcripts exactly right | Scored 100% clarity | Median recognition time |
| --- | --- | --- | --- | --- | --- |
| Native speakers: 20 CC BY 4.0 recordings by two native speakers from Tatoeba (`evals/data/speech/tatoeba_clips.yaml`) | 20 | 2.6% | 18 | 20 of 20 | 1.3 s for a 1.5–2.4 s clip |
| Generated control: the correct versions of the sentences below, read by the TTS voice | 20 | 0% | 20 | 20 of 20 | 1.3 s |
| Generated learner errors: 20 sentences with typical errors (`learner_sentences.yaml`), read by the TTS voice exactly as written | 20 | — | — | — | 1.3 s |

What it showed, and what changed:

- **The confidence gate works.** In the native set, "Maria" was heard as "Barrier" with low
  probability: unsure, not counted, clarity 100%.
- **Fixed: a split word counted as an error.** "Diät" from a native speaker was heard as "die
  Eid" with enough probability to count, so a native speaker lost points. Words the recogniser
  splits or merges are now unsure.
- **Fixed: numbers.** Whisper writes "zwanzig" as "20", which was scored as a different word.
  Digits are now compared with German number words.
- **Fixed: PyAV.** faster-whisper's own audio decoder fails with PyAV 16 and later; the server
  now decodes once, with the same code that checks the upload.
- **Limit found: the recogniser hears correct German.** Of the 20 learner errors, 14 stayed in
  the transcript as said (all 3 word-order errors and 11 of 17 word errors, which sentence
  scoring then marked). Six disappeared: *ein gute* → *eine gute*, *der Mädchen* → *das
  Mädchen*, *gelest* → *gelesen*, *gegeht* → *gegangen*, *schöner* → *schön*, *wohnen* →
  *wohne*. Either the recogniser or the voice smoothed them; telling which needs someone to
  listen to the clips. Feedback on spoken grammar can therefore miss small errors, and clarity
  can overestimate; the app says so on every spoken answer. A neutral "verbatim" style prompt
  for Whisper (`speech_whisper_prompt`) changed nothing on all 60 clips, so none is set.

**Live checks in the app** (4 December 2026, local API with the owner's Gemini key, not saved):

- The model voice played "Die Tür ist offen." after 7 s on first play
  (`gemini-3.8-flash-lite-tts`, 69 audio tokens, estimated $0.0004), then from the cache.
- With the model audio fed into the browser's recorder instead of a microphone, the whole
  path ran: browser WebM/Opus encoding, upload, recognition, scoring (100%) and display.
- A generated 22 s self-introduction with two errors ("seit zwei Jahre", "In meiner Freizeit,
  ich spiele") went through recording, recognition and live feedback in 19 s. Both errors
  stayed in the transcript, both were corrected, all seven content points were judged, and the
  recording replayed from private storage.
- A role-play voice turn put "Ich möchte einen Kaffee mit Milch, bitte." into the message box.
- An empty take was refused by the server with "The recording is empty", and the page showed
  the quiet-recording warning.

**Not yet tested with real learner voices.** Every clip so far is a native speaker or the
synthetic voice. The PRD's bar (word error rate ≤ 15% at A2–B1 and a gap of ≤ 5 points
between Hindi, Malayalam, Tamil and Telugu first-language groups, SPK-NFR-01) needs at least
300 consented learner recordings; the owner's own recordings are the next step.

## API and web app

| Method | Path | Notes |
| --- | --- | --- |
| GET, PUT | `/v1/speech/consent` | `{processing, keep_recordings}`; the consent text and version |
| GET | `/v1/speech/sets`, `/v1/speech/sets/{id}` | `?kind=pronunciation\|repeat` |
| GET | `/v1/speech/tasks`, `/v1/speech/tasks/{id}` | |
| POST | `/v1/speech/sets/{id}/sentences/{index}/attempts` | multipart, field `audio`; 201 with the scored attempt |
| POST | `/v1/speech/tasks/{id}/attempts` | multipart; transcript, fluency and feedback |
| POST | `/v1/speech/transcriptions` | multipart; a voice turn, not stored |
| GET | `/v1/speech/attempts`, `/v1/speech/attempts/{id}` | paginated history; `?kind=` |
| GET | `/v1/speech/attempts/{id}/recording` | the learner's own kept recording |
| DELETE | `/v1/speech/attempts/{id}` | deletes the result and its recording |
| GET | `/v1/speech/progress` | last eight weeks |
| POST | `/v1/speech/speak` | `{text}` (≤ 400 characters) → `audio/mpeg`, cached |

Web: `/speaking` (hub, consent, progress, history), `/speaking/sets/[setId]`,
`/speaking/tasks/[taskId]`, `/speaking/attempts/[id]`, and the microphone and Listen buttons in
`/tutor` role plays. Components in `apps/web/src/components/speech`. Mobile screens come in
phase 14.

## Tests

| Suite | What |
| --- | --- |
| `tests/unit/test_speech.py` | alignment and every word status, the confidence gate, split words, numbers, fluency, unclear words in free answers, the feedback checks, speech output through the gateway (style apart from the words, retry without audio), audio decoding, the content |
| `tests/integration/test_speech_api.py` | consent first, upload checks before recognition, scoring and replay, owner-only access, deletion, unclear audio and recogniser failure, task feedback that never corrects unclear words (with repair), feedback failure keeping the transcript, voice turns not stored, the daily allowance, withdrawing consent, history and progress, cached model audio, purging expired and orphaned recordings, AI observations reaching the learner model |
| `apps/web/src/components/__tests__/speech.test.tsx` | microphone blocked or missing, recording and sending a take, results and feedback (with the axe accessibility check), consent and withdrawal, role-play voice input |
| `python -m deutschai.evals.speech` | the speech check above |

## Limits and what is not built

- **No learner voices tested yet**, and no fairness check across first languages; scores must
  not be presented as more than practice until both are done (SPK-NFR-01).
- **Small errors can disappear in recognition** (6 of 20 in the check).
- **Phoneme-level pronunciation scoring** (SPK-FR-12) is not built.
- **No teacher review** of the sentences, tasks or the feedback prompt.
- **Exam speaking simulations** with timed parts and an AI partner are phase 13.
- **Voice minutes against plans** (SPK-FR-09) wait for monetisation (phase 17); a fixed daily
  allowance applies until then.
- **The purge must be scheduled** (no job runner yet); until then recordings outlive 30 days
  unless the command is run.
- **Recognition speed** is about 0.4–0.7 × real time on this machine's CPU, one recording at a
  time per API process; heavy use needs more processes or a GPU.
- **Account deletion** does not exist yet; when it is built, the purge removes the deleted
  learner's recording files.
