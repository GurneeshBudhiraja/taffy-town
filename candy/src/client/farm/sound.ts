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
      ambience(ctx, master);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
};

/**
 * The garden in the background, very soft: a breeze (filtered noise that slowly swells and fades) and a
 * bird now and then. Made on the fly like the other sounds; it stops with the speaker button and while
 * the game is hidden (the whole sound engine is paused then).
 */
const ambience = (c: AudioContext, out: GainNode): void => {
  const len = c.sampleRate * 3;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  // Brown-ish noise: gentler than white noise, like air moving through leaves.
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.2;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const band = c.createBiquadFilter();
  band.type = 'lowpass';
  band.frequency.value = 500;
  const wind = c.createGain();
  wind.gain.value = 0.014;
  // The breeze rises and falls over about twelve seconds.
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.08;
  const depth = c.createGain();
  depth.gain.value = 0.01;
  lfo.connect(depth).connect(wind.gain);
  src.connect(band).connect(wind).connect(out);
  src.start();
  lfo.start();
  // A bird: two or three quick, quiet chirps, every ten to twenty seconds.
  const bird = () => {
    window.setTimeout(bird, 10000 + Math.random() * 10000);
    if (c.state !== 'running') return;
    const t = c.currentTime;
    const base = 2300 + Math.random() * 900;
    const n = 2 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++) note(c, t + k * 0.13, base, base * 1.35, 0.08, 'sine', 0.025);
  };
  window.setTimeout(bird, 3000);
};
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void ctx?.suspend();
    else if (on) void ctx?.resume();
  });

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

/** When each sound last played: the same sound twice within a moment plays once. */
const lastBy: Partial<Record<Sfx, number>> = {};
export const sfx = (name: Sfx): void => {
  if (name === 'harvest') buzz(8);
  if (name === 'coins') buzz(18);
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  // A swipe across many plots should not turn into a wall of sound.
  if (t - (lastBy[name] ?? -1) < 0.06) return;
  lastBy[name] = t;
  switch (name) {
    case 'plant':
      // A seed popped into soil: a soft pop over a low thump.
      note(c, t, 560, 300, 0.08, 'triangle', 0.9);
      note(c, t, 190, 110, 0.12, 'sine', 0.6);
      break;
    case 'water':
      // A splash: three quick bubbles going up.
      [0, 0.06, 0.12].forEach((d, i) => note(c, t + d, 380 + i * 140, 760 + i * 160, 0.09, 'sine', 0.55));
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

/**
 * Browsers only let a page start sound after a real tap or key press (a finger landing is not enough on
 * phones; lifting it is). The sound engine is woken on the first one, so the first plant already sounds.
 */
const wake = () => {
  const c = audio();
  if (c && c.state === 'running') ['pointerup', 'touchend', 'keydown'].forEach((ev) => window.removeEventListener(ev, wake, true));
};
if (typeof window !== 'undefined') ['pointerup', 'touchend', 'keydown'].forEach((ev) => window.addEventListener(ev, wake, true));

/** Every button in the game clicks softly when pressed (the sounds of bigger moments play on top). */
if (typeof document !== 'undefined')
  document.addEventListener(
    'click',
    (e) => {
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      if (b && !b.disabled) sfx('tap');
    },
    true,
  );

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
