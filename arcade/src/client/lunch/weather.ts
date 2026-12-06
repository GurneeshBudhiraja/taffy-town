// The day's weather. Rain only falls where there are windows to see it.
import { makeRng } from '../../shared/core';
import type { Puzzle } from '../../shared/cafe/types';

export const isRainy = (p: Puzzle): boolean =>
  (p.scene.template === 'cafe' || p.scene.template === 'tram') && makeRng(`lunch:weather:${p.day}`).chance(0.35);
