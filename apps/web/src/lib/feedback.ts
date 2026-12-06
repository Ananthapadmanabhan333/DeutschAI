import { readPreference } from "./device-preferences";

/**
 * Short tones for moments the learner caused: a correct answer, XP arriving, a level-up.
 * Synthesised with the Web Audio API, so there are no audio files to load or license.
 *
 * Sound is off until the learner turns it on in Settings, and a tone only ever plays in
 * response to their own action (the browser also refuses audio before a user gesture).
 * Nothing here is needed to understand a result: every tone accompanies visible text.
 */
export type Cue = "correct" | "xp" | "levelUp";

/** Notes in hertz with their start offset and length in seconds. */
const cues: Record<Cue, { frequency: number; at: number; length: number }[]> = {
  // A rising major third: "yes".
  correct: [
    { frequency: 659.25, at: 0, length: 0.12 },
    { frequency: 830.61, at: 0.09, length: 0.16 },
  ],
  // One bright, short tick.
  xp: [{ frequency: 1046.5, at: 0, length: 0.09 }],
  // An arpeggio up to the octave.
  levelUp: [
    { frequency: 523.25, at: 0, length: 0.14 },
    { frequency: 659.25, at: 0.11, length: 0.14 },
    { frequency: 783.99, at: 0.22, length: 0.14 },
    { frequency: 1046.5, at: 0.33, length: 0.3 },
  ],
};

const VOLUME = 0.12;
let context: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (context) return context;
  const Ctor =
    globalThis.AudioContext ??
    (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context = new Ctor();
  return context;
}

/** Plays a cue if the learner turned sound on. Returns whether it played. */
export function playCue(cue: Cue): boolean {
  if (readPreference("sound") !== "on") return false;
  const audio = audioContext();
  if (!audio) return false;
  if (audio.state === "suspended") void audio.resume();
  const start = audio.currentTime + 0.01;
  for (const note of cues[cue]) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = note.frequency;
    // A soft attack and an exponential release, so notes don't click.
    const begin = start + note.at;
    gain.gain.setValueAtTime(0.0001, begin);
    gain.gain.exponentialRampToValueAtTime(VOLUME, begin + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, begin + note.length);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(begin);
    oscillator.stop(begin + note.length + 0.02);
  }
  return true;
}

/** For tests: forget the audio context so a fresh mock can be installed. */
export function resetFeedbackForTests(): void {
  context = null;
}
