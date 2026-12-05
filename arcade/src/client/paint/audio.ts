// All sound is synthesised with WebAudio: no audio files. Nothing plays before the first tap
// (the context is created lazily inside a user gesture).
const KEY = 'paint:mute';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
try {
  muted = localStorage.getItem(KEY) === '1';
} catch {
  /* storage may be unavailable */
}

export const isMuted = (): boolean => muted;
export const setMuted = (m: boolean): void => {
  muted = m;
  try {
    localStorage.setItem(KEY, m ? '1' : '0');
  } catch {
    /* ignore */
  }
  if (master) master.gain.value = m ? 0 : 0.5;
};

/** Call from a pointer/keyboard handler. Safe to call often. */
export const unlockAudio = (): void => {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
};

type Tone = { f: number; to?: number; t?: number; d: number; type?: OscillatorType; g?: number };

const tone = ({ f, to, t = 0, d, type = 'sine', g = 0.3 }: Tone): void => {
  if (!ctx || !master || muted) return;
  const at = ctx.currentTime + t;
  const o = ctx.createOscillator();
  const v = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + d);
  v.gain.setValueAtTime(0.0001, at);
  v.gain.exponentialRampToValueAtTime(g, at + 0.008);
  v.gain.exponentialRampToValueAtTime(0.0001, at + d);
  o.connect(v);
  v.connect(master);
  o.start(at);
  o.stop(at + d + 0.02);
};

let noiseBuf: AudioBuffer | null = null;
const noise = (t: number, d: number, freq: number, g: number, q = 1): void => {
  if (!ctx || !master || muted) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const at = ctx.currentTime + t;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const v = ctx.createGain();
  v.gain.setValueAtTime(g, at);
  v.gain.exponentialRampToValueAtTime(0.0001, at + d);
  src.connect(f);
  f.connect(v);
  v.connect(master);
  src.start(at, Math.random() * 0.2, d + 0.02);
};

// C major pentatonic, climbing: each splat in a lap is one step higher than the last.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];
const note = (i: number): number => 392 * Math.pow(2, SCALE[Math.min(i, SCALE.length - 1)]! / 12);

export const sfx = {
  tap: (): void => {
    tone({ f: 520, to: 780, d: 0.07, type: 'triangle', g: 0.22 });
  },
  hop: (): void => {
    tone({ f: 300, to: 620, d: 0.14, type: 'sine', g: 0.2 });
  },
  clack: (): void => {
    noise(0, 0.03, 1800, 0.05, 2);
    tone({ f: 150, d: 0.03, type: 'square', g: 0.025 });
  },
  splat: (i: number): void => {
    const f = note(i);
    tone({ f, d: 0.16, type: 'triangle', g: 0.26 });
    tone({ f: f * 2, d: 0.08, type: 'sine', g: 0.1 });
    noise(0, 0.06, 900, 0.1, 0.8);
  },
  empty: (): void => {
    tone({ f: 880, d: 0.1, type: 'triangle', g: 0.2 });
    tone({ f: 1320, t: 0.07, d: 0.18, type: 'triangle', g: 0.2 });
  },
  park: (): void => {
    tone({ f: 190, to: 120, d: 0.14, type: 'square', g: 0.14 });
    noise(0, 0.08, 500, 0.14, 1);
  },
  dud: (): void => {
    tone({ f: 260, to: 180, d: 0.22, type: 'sawtooth', g: 0.1 });
  },
  jam: (): void => {
    tone({ f: 220, to: 110, d: 0.3, type: 'sawtooth', g: 0.16 });
    tone({ f: 233, to: 116, t: 0.02, d: 0.3, type: 'square', g: 0.08 });
    noise(0.02, 0.2, 300, 0.18, 0.7);
  },
  locked: (): void => {
    tone({ f: 180, d: 0.05, type: 'square', g: 0.08 });
    tone({ f: 160, t: 0.06, d: 0.05, type: 'square', g: 0.08 });
  },
  undo: (): void => {
    tone({ f: 620, to: 330, d: 0.12, type: 'triangle', g: 0.18 });
  },
  ui: (): void => {
    tone({ f: 660, d: 0.05, type: 'triangle', g: 0.14 });
  },
  dab: (c: number): void => {
    tone({ f: 330 + c * 34, d: 0.05, type: 'triangle', g: 0.12 });
  },
  star: (i: number): void => {
    tone({ f: [660, 880, 1175][i] ?? 1175, d: 0.22, type: 'triangle', g: 0.24 });
    tone({ f: ([660, 880, 1175][i] ?? 1175) * 1.5, t: 0.03, d: 0.2, type: 'sine', g: 0.1 });
  },
  win: (): void => {
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => {
      tone({ f: 523.25 * Math.pow(2, s / 12), t: i * 0.085, d: 0.34, type: 'triangle', g: 0.22 });
    });
    tone({ f: 261.6, t: 0.1, d: 0.8, type: 'sine', g: 0.16 });
    noise(0.55, 0.4, 5000, 0.05, 0.6);
  },
};

export type Sfx = typeof sfx;
