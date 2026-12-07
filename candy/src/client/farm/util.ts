import { isRipe, type Farm, type Plot } from '../../shared/farm/rules';

export const secs = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`;
};

/** What a tap or swipe does to a plot right now. */
export const toolFor = (f: Farm, p: Plot, now: number): 'plant' | 'water' | 'harvest' | null => {
  if (p.stage === 'empty') return (f.seeds[p.candy] ?? 0) > 0 ? 'plant' : null;
  if (p.stage === 'dry') return 'water';
  if (isRipe(p, now)) return 'harvest';
  return null;
};
