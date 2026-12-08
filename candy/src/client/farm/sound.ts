// Small sound effects made on the fly with Web Audio (no files to download). Quiet by design, and
// one tap on the speaker button turns them off for good on this device.
type Sfx = 'plant' | 'water' | 'harvest' | 'coins' | 'horn' | 'melt' | 'tap' | 'ching' | 'boost' | 'brew' | 'pop';

const KEY = 'cf-sound';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let on = (() => {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
})();
const listeners = new Set<() => void>();

const audio = (): AudioContext | null => {
  if (!on) return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
};

/** One note: a short tone that rises or falls, with a quick fade. */
const note = (c: AudioContext, at: number, f0: number, f1: number, dur: number, type: OscillatorType, vol = 1) => {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master!);
  o.start(at);
  o.stop(at + dur + 0.02);
};

/** A very short buzz on phones that support it (Android), with the sound setting. */
const buzz = (ms: number) => {
  try {
    if (on) navigator.vibrate?.(ms);
  } catch {
    /* not allowed in this frame */
  }
};

let last = 0;
export const sfx = (name: Sfx): void => {
  if (name === 'harvest') buzz(8);
  if (name === 'coins') buzz(18);
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  // A swipe across many plots should not turn into a wall of sound.
  if (t - last < 0.045 && name !== 'coins' && name !== 'horn' && name !== 'ching') return;
  last = t;
  switch (name) {
    case 'plant':
      note(c, t, 420, 260, 0.09, 'triangle', 0.7);
      break;
    case 'water':
      note(c, t, 300, 720, 0.12, 'sine', 0.6);
      break;
    case 'harvest':
      note(c, t, 880, 1320, 0.09, 'triangle', 0.6);
      note(c, t + 0.06, 1320, 1760, 0.12, 'sine', 0.4);
      break;
    case 'coins':
      [1318, 1568, 2093].forEach((f, i) => note(c, t + i * 0.07, f, f, 0.16, 'triangle', 0.45));
      break;
    case 'horn':
      note(c, t, 392, 392, 0.14, 'square', 0.18);
      note(c, t + 0.18, 330, 330, 0.2, 'square', 0.18);
      break;
    case 'melt':
      note(c, t, 520, 140, 0.5, 'sine', 0.4);
      break;
    case 'tap':
      note(c, t, 660, 600, 0.04, 'sine', 0.25);
      break;
    case 'boost':
      // The grow boost: a quick sparkle upwards.
      note(c, t, 520, 1560, 0.16, 'sine', 0.4);
      note(c, t + 0.1, 1760, 2640, 0.14, 'triangle', 0.25);
      break;
    case 'brew':
      // The beaker bubbling: a few soft blips going up.
      [0, 0.12, 0.22, 0.36, 0.5].forEach((d, i) => note(c, t + d, 300 + i * 90, 520 + i * 110, 0.09, 'sine', 0.3));
      break;
    case 'pop':
      // A new candy pops out of the beaker.
      note(c, t, 220, 880, 0.12, 'triangle', 0.5);
      note(c, t + 0.1, 1320, 1980, 0.22, 'sine', 0.35);
      break;
    case 'ching':
      // A soft till ring for a big buy or a milestone: two bell notes and a faint shimmer, kept quiet.
      note(c, t, 2637, 2637, 0.1, 'sine', 0.16);
      note(c, t + 0.075, 3520, 3520, 0.55, 'sine', 0.18);
      note(c, t + 0.075, 7040, 7040, 0.3, 'sine', 0.04);
      break;
  }
};

export const soundOn = (): boolean => on;
export const setSound = (v: boolean): void => {
  on = v;
  try {
    localStorage.setItem(KEY, v ? 'on' : 'off');
  } catch {
    /* private mode */
  }
  if (!v) void ctx?.suspend();
  listeners.forEach((fn) => fn());
};
export const onSound = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
