// Words shared by client and server (so the comment preview matches what gets posted).
import { PALETTE } from './palette';
import type { Puzzle, Result } from './api';

export const starText = (n: number): string => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

export const colorName = (c: number): string => (PALETTE[c] ?? PALETTE[0]!).name;

export const puzzleLabel = (p: Pick<Puzzle, 'kind' | 'dayNum' | 'title' | 'artist'>): string =>
  p.kind === 'daily' && p.dayNum !== null ? `Paint Line #${p.dayNum}` : `Paint Line, “${p.title}”${p.artist ? ` by u/${p.artist}` : ''}`;

export const commentText = (p: Pick<Puzzle, 'kind' | 'dayNum' | 'title' | 'artist'>, r: Result): string => {
  const over = r.sends - r.par;
  const line = over <= 0 ? `${r.sends} sends, a perfect line` : `${r.sends} sends (${over} over the best line)`;
  const undo = r.undos === 0 ? 'no undos' : r.undos === 1 ? '1 undo' : `${r.undos} undos`;
  return `${puzzleLabel(p)}: ${starText(r.stars)} ${line}, ${undo}. I opened with ${r.opening}. How did you start?`;
};
