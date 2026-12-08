"use client";

import type { SimulatorId } from "./simulators";

/**
 * Zero-file Web Audio ambient soundscape synthesizer for DeutschAI's 3D environments.
 * Produces subtle, relaxing European environmental beds (warm espresso steam murmur, gentle
 * German station hum + 3-note chime, airy stone university ambience, alpine dusk breeze)
 * with zero network fetches and clean node teardown.
 */

export type SoundscapeKind = SimulatorId | "town";

interface ActiveGraph {
  ctx: AudioContext;
  master: GainNode;
  stopTimers: number[];
  stopNodes: AudioScheduledSourceNode[];
}

let active: ActiveGraph | null = null;
let activeKind: SoundscapeKind | null = null;

function createNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  // Pink-tinted noise for warm, non-harsh room tone
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = (b0 + b1 + b2 + white * 0.018) * 0.65;
  }
  return buffer;
}

function playSoftChime(ctx: AudioContext, dest: AudioNode, freqs: number[], gainPeak = 0.045) {
  const now = ctx.currentTime;
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, now + idx * 0.24);
    g.gain.setValueAtTime(0.0001, now + idx * 0.24);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + idx * 0.24 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.24 + 0.95);
    osc.connect(g);
    g.connect(dest);
    osc.start(now + idx * 0.24);
    osc.stop(now + idx * 0.24 + 1.0);
  });
}

export function stopSoundscape() {
  if (!active) return;
  const current = active;
  active = null;
  activeKind = null;
  for (const id of current.stopTimers) {
    window.clearInterval(id);
  }
  try {
    const now = current.ctx.currentTime;
    current.master.gain.cancelScheduledValues(now);
    current.master.gain.setValueAtTime(Math.max(0.0001, current.master.gain.value), now);
    current.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    window.setTimeout(() => {
      for (const n of current.stopNodes) {
        try {
          n.stop();
        } catch {
          // already stopped
        }
      }
      current.ctx.close().catch(() => {});
    }, 220);
  } catch {
    current.ctx.close().catch(() => {});
  }
}

export function startSoundscape(kind: SoundscapeKind): boolean {
  if (typeof window === "undefined") return false;
  if (active && activeKind === kind) return true;
  stopSoundscape();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return false;

  try {
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.7);
    master.connect(ctx.destination);

    const stopNodes: AudioScheduledSourceNode[] = [];
    const stopTimers: number[] = [];

    // Continuous filtered room/atmosphere noise bed
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 4);
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";

    const bedGain = ctx.createGain();
    if (kind === "cafe") {
      filter.frequency.value = 520;
      filter.Q.value = 0.85;
      bedGain.gain.value = 0.34;
    } else if (kind === "station") {
      filter.frequency.value = 340;
      filter.Q.value = 1.1;
      bedGain.gain.value = 0.38;
    } else if (kind === "supermarket") {
      filter.frequency.value = 680;
      filter.Q.value = 0.7;
      bedGain.gain.value = 0.24;
    } else if (kind === "university") {
      filter.frequency.value = 410;
      filter.Q.value = 1.4;
      bedGain.gain.value = 0.22;
    } else if (kind === "office") {
      filter.frequency.value = 460;
      filter.Q.value = 1.2;
      bedGain.gain.value = 0.2;
    } else {
      // Alpine town dusk breeze
      filter.frequency.value = 380;
      filter.Q.value = 1.6;
      bedGain.gain.value = 0.28;
    }

    noise.connect(filter);
    filter.connect(bedGain);
    bedGain.connect(master);
    noise.start();
    stopNodes.push(noise);

    // Subtle warm harmonic drone pad (quiet European chamber resonance)
    const chord =
      kind === "cafe"
        ? [196, 246.94] // G3 - B3 warm major third
        : kind === "station"
          ? [146.83, 220] // D3 - A3 open fifth
          : kind === "university"
            ? [174.61, 261.63] // F3 - C4 calm hall
            : kind === "office"
              ? [164.81, 246.94] // E3 - B3 modern focus
              : [130.81, 196]; // C3 - G3 alpine serenity

    for (const freq of chord) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0.045;
      osc.connect(g);
      g.connect(master);
      osc.start();
      stopNodes.push(osc);
    }

    // Gentle signature acoustic accent: DB-style 3-note platform chime or distant church bell
    if (kind === "station") {
      playSoftChime(ctx, master, [523.25, 659.25, 783.99], 0.055);
      stopTimers.push(
        window.setInterval(() => {
          playSoftChime(ctx, master, [523.25, 659.25, 783.99], 0.045);
        }, 16000),
      );
    } else if (kind === "town") {
      playSoftChime(ctx, master, [392, 329.63], 0.035);
      stopTimers.push(
        window.setInterval(() => {
          playSoftChime(ctx, master, [392, 329.63], 0.03);
        }, 20000),
      );
    } else if (kind === "cafe") {
      playSoftChime(ctx, master, [440, 554.37], 0.03);
    }

    active = { ctx, master, stopTimers, stopNodes };
    activeKind = kind;
    return true;
  } catch {
    return false;
  }
}

export function isSoundscapeActive(kind?: SoundscapeKind): boolean {
  if (!active) return false;
  return kind ? activeKind === kind : true;
}
