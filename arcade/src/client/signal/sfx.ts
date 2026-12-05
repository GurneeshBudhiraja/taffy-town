// Tiny synthesised sound effects (no audio files). Created lazily on the first tap.
let ctx: AudioContext | null = null;
let muted = false;

export const setMuted = (m: boolean) => {
  muted = m;
};
export const isMuted = () => muted;

const ac = (): AudioContext | null => {
  if (muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

const tone = (freq: number, dur: number, opts: { type?: OscillatorType; gain?: number; slide?: number; delay?: number } = {}) => {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + (opts.delay ?? 0);
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * opts.slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.08, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
};

export const sfx = {
  pick: () => tone(520, 0.07, { type: 'triangle', slide: 1.3 }),
  hover: () => tone(880, 0.025, { type: 'sine', gain: 0.025 }),
  place: () => {
    const j = 0.94 + Math.random() * 0.12;
    tone(330 * j, 0.09, { type: 'triangle', slide: 0.7, gain: 0.1 });
    tone(660 * j, 0.16, { type: 'sine', delay: 0.05, slide: 1.5, gain: 0.06 });
  },
  back: () => tone(300, 0.1, { type: 'triangle', slide: 0.6, gain: 0.06 }),
  bars: (n: number) => [0, 1, 2].slice(0, n).forEach((i) => tone(660 * Math.pow(1.26, i), 0.09, { type: 'square', gain: 0.03, delay: i * 0.05 })),
  live: () => [0, 1, 2, 3, 4].forEach((i) => tone(392 * Math.pow(1.189, i), 0.14, { type: 'triangle', delay: i * 0.07, gain: 0.07 })),
  star: (i: number) => tone([784, 988, 1319][i] ?? 784, 0.22, { type: 'sine', delay: 0.5 + i * 0.22, gain: 0.09 }),
  nope: () => tone(160, 0.12, { type: 'sawtooth', gain: 0.04, slide: 0.8 }),
  tap: () => tone(700, 0.04, { type: 'triangle', gain: 0.04 }),
};
