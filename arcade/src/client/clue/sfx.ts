// Tiny synthesised sound kit (WebAudio, no files). Nothing plays before the first tap,
// because the AudioContext is only created inside a user gesture.

let ctx: AudioContext | null = null;
let muted = false;

try {
  muted = localStorage.getItem('clue:mute') === '1';
} catch {
  /* storage can be unavailable in an iframe; sound just defaults to on */
}

export const isMuted = (): boolean => muted;

export const setMuted = (m: boolean): void => {
  muted = m;
  try {
    localStorage.setItem('clue:mute', m ? '1' : '0');
  } catch {
    /* ignore */
  }
};

/** Call from a tap handler. Safe to call many times. */
export const unlockAudio = (): void => {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  try {
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
};

type Tone = { f: number; to?: number; t?: number; d?: number; type?: OscillatorType; v?: number };

const tone = ({ f, to, t = 0, d = 0.12, type = 'sine', v = 0.16 }: Tone): void => {
  if (!ctx || muted) return;
  const at = ctx.currentTime + t;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, at);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, at + d);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(v, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + d);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + d + 0.03);
};

const noise = (t: number, d: number, v: number, cutoff: number): void => {
  if (!ctx || muted) return;
  const at = ctx.currentTime + t;
  const len = Math.max(1, Math.floor(ctx.sampleRate * d));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.value = v;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(at);
};

const buzz = (ms: number): void => {
  try {
    if (!muted && 'vibrate' in navigator) navigator.vibrate(ms);
  } catch {
    /* not supported */
  }
};

export const sfx = {
  tap: () => tone({ f: 520, to: 720, d: 0.07, type: 'triangle', v: 0.12 }),
  key: (n: number) => tone({ f: 380 + ((n * 47) % 260), d: 0.05, type: 'square', v: 0.045 }),
  erase: () => tone({ f: 300, to: 200, d: 0.06, type: 'square', v: 0.04 }),
  flip: () => {
    noise(0, 0.16, 0.12, 2400);
    tone({ f: 300, to: 620, t: 0.05, d: 0.16, type: 'triangle', v: 0.13 });
  },
  insider: () => [523, 659, 784].forEach((f, i) => tone({ f, t: 0.22 + i * 0.09, d: 0.16, type: 'triangle', v: 0.14 })),
  bluffer: () => {
    tone({ f: 233, t: 0.22, d: 0.2, type: 'sawtooth', v: 0.09 });
    tone({ f: 277, t: 0.36, d: 0.2, type: 'sawtooth', v: 0.09 });
    tone({ f: 370, t: 0.5, d: 0.3, type: 'sawtooth', v: 0.1 });
  },
  bad: () => {
    tone({ f: 190, to: 120, d: 0.2, type: 'sawtooth', v: 0.12 });
    buzz(40);
  },
  lock: () => {
    noise(0, 0.08, 0.2, 900);
    tone({ f: 160, to: 90, d: 0.14, type: 'square', v: 0.14 });
    tone({ f: 660, t: 0.1, d: 0.12, type: 'triangle', v: 0.12 });
    tone({ f: 880, t: 0.19, d: 0.16, type: 'triangle', v: 0.12 });
    buzz(18);
  },
  deal: (i: number) => {
    noise(i * 0.09, 0.06, 0.08, 3000);
    tone({ f: 300 + i * 70, t: i * 0.09, d: 0.09, type: 'triangle', v: 0.11 });
  },
  select: () => {
    tone({ f: 440, to: 660, d: 0.09, type: 'triangle', v: 0.14 });
    buzz(10);
  },
  drumroll: (seconds: number) => {
    const hits = Math.floor(seconds / 0.055);
    for (let i = 0; i < hits; i++) noise(i * 0.055, 0.05, 0.05 + (i / hits) * 0.12, 1400);
  },
  clear: (i: number) => tone({ f: 600 + i * 60, t: 0, d: 0.1, type: 'sine', v: 0.11 }),
  stamp: () => {
    noise(0, 0.14, 0.34, 500);
    tone({ f: 110, to: 55, d: 0.22, type: 'square', v: 0.2 });
    buzz(35);
  },
  win: () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f, t: i * 0.085, d: 0.22, type: 'triangle', v: 0.15 }));
    tone({ f: 1047, t: 0.48, d: 0.5, type: 'sine', v: 0.12 });
  },
  lose: () => {
    tone({ f: 392, to: 370, t: 0, d: 0.28, type: 'sawtooth', v: 0.09 });
    tone({ f: 349, to: 320, t: 0.3, d: 0.28, type: 'sawtooth', v: 0.09 });
    tone({ f: 311, to: 196, t: 0.6, d: 0.6, type: 'sawtooth', v: 0.1 });
  },
};
