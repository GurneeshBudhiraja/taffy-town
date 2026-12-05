// Tiny synthesised sound effects (WebAudio, no files). Nothing plays before the first tap.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

try {
  muted = localStorage.getItem('cafe:muted') === '1';
} catch {
  /* storage can be unavailable; sound just stays on */
}

export const isMuted = (): boolean => muted;
export const setMuted = (m: boolean): void => {
  muted = m;
  try {
    localStorage.setItem('cafe:muted', m ? '1' : '0');
  } catch {
    /* ignore */
  }
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.02);
};

/** Call from a pointer event: browsers only allow audio to start from a user gesture. */
export const unlockAudio = (): void => {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  try {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
};

type Tone = { f: number; to?: number; t?: number; d: number; type?: OscillatorType; g?: number };

const tone = ({ f, to, t = 0, d, type = 'sine', g = 0.5 }: Tone): void => {
  if (!ctx || !master || muted) return;
  const t0 = ctx.currentTime + t;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + d);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(g, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + d + 0.03);
};

const noise = (t: number, d: number, g: number, freq: number): void => {
  if (!ctx || !master || muted) return;
  const t0 = ctx.currentTime + t;
  const len = Math.floor(ctx.sampleRate * d);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = g;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
};

export const sfx = {
  /** Picking a guest up: a quick rising "boop". */
  pick: () => tone({ f: 420, to: 760, d: 0.11, type: 'triangle', g: 0.35 }),
  /** Landing on a seat: soft thump. */
  drop: () => {
    tone({ f: 190, to: 70, d: 0.16, g: 0.7 });
    noise(0, 0.07, 0.22, 900);
  },
  /** Put back without seating. */
  back: () => tone({ f: 330, to: 220, d: 0.12, type: 'triangle', g: 0.25 }),
  happy: (pitch = 0) => {
    const k = Math.pow(2, pitch / 12);
    tone({ f: 660 * k, d: 0.12, type: 'triangle', g: 0.35, t: 0.05 });
    tone({ f: 990 * k, d: 0.2, type: 'triangle', g: 0.35, t: 0.15 });
  },
  wait: () => tone({ f: 520, d: 0.1, type: 'sine', g: 0.25, t: 0.05 }),
  grumble: () => {
    tone({ f: 170, to: 105, d: 0.26, type: 'sawtooth', g: 0.22, t: 0.05 });
    tone({ f: 130, to: 85, d: 0.22, type: 'square', g: 0.1, t: 0.2 });
  },
  tap: () => tone({ f: 880, d: 0.05, type: 'sine', g: 0.18 }),
  hint: () => {
    tone({ f: 1320, d: 0.5, g: 0.3 });
    tone({ f: 1760, d: 0.6, g: 0.2, t: 0.02 });
  },
  win: () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f, d: 0.32, type: 'triangle', g: 0.36, t: i * 0.1 }));
    tone({ f: 1568, d: 0.7, type: 'sine', g: 0.25, t: 0.52 });
  },
  pop: () => tone({ f: 600, to: 1200, d: 0.08, type: 'sine', g: 0.3 }),
};
