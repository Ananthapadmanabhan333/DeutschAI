import { readPreference } from "./device-preferences";

/**
 * Short tones for moments the learner caused: UI interactions, answers, environment transitions,
 * XP arriving, achievements and level-ups. Synthesised with the Web Audio API, so there are no
 * audio files to load or license and zero autoplay audio.
 *
 * Sound is off until the learner turns it on in Settings, and a tone only ever plays in
 * response to their own action. Every tone accompanies visible feedback.
 */
export type Cue = "correct" | "error" | "xp" | "levelUp" | "select" | "transition" | "achievement";

/** Notes in hertz with their start offset and length in seconds. */
const cues: Record<Cue, { frequency: number; at: number; length: number }[]> = {
  // A rising major third: "yes".
  correct: [
    { frequency: 659.25, at: 0, length: 0.12 },
    { frequency: 830.61, at: 0.09, length: 0.16 },
  ],
  // A gentle low muted interval: non-harsh correction cue.
  error: [
    { frequency: 329.63, at: 0, length: 0.11 },
    { frequency: 277.18, at: 0.08, length: 0.15 },
  ],
  // One bright, short tick.
  xp: [{ frequency: 1046.5, at: 0, length: 0.09 }],
  // Subtle woodblock-like glass tap for 3D object selection.
  select: [{ frequency: 740, at: 0, length: 0.07 }],
  // Soft two-note shimmer for entering a 3D environment.
  transition: [
    { frequency: 440, at: 0, length: 0.12 },
    { frequency: 659.25, at: 0.07, length: 0.18 },
  ],
  // Warm major triad bloom for unlocking an achievement or completing a mission.
  achievement: [
    { frequency: 587.33, at: 0, length: 0.13 },
    { frequency: 739.99, at: 0.1, length: 0.13 },
    { frequency: 880, at: 0.2, length: 0.26 },
  ],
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
