// Is a drawing good enough to become a level? And is its title fit to show?
import { CELLS, MAX_COLOR } from './sim';

export const MIN_PAINTED = 36;
export const MIN_COLORS = 3;
export const MAX_COLORS = 8;
export const TITLE_MAX = 22;

export type DrawingCheck = { ok: boolean; problem: string | null; painted: number; colors: number };

export const checkDrawing = (cells: readonly number[] | null): DrawingCheck => {
  if (!cells || cells.length !== CELLS || cells.some((c) => !Number.isInteger(c) || c < 0 || c > MAX_COLOR)) {
    return { ok: false, problem: 'That drawing did not arrive in one piece.', painted: 0, colors: 0 };
  }
  const counts = new Map<number, number>();
  let painted = 0;
  for (const c of cells) {
    if (c === 0) continue;
    painted++;
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const colors = counts.size;
  const biggest = Math.max(0, ...counts.values());
  let problem: string | null = null;
  if (painted < MIN_PAINTED) problem = `Fill in a bit more: at least ${MIN_PAINTED} squares (${painted} so far).`;
  else if (colors < MIN_COLORS) problem = `Use at least ${MIN_COLORS} colours.`;
  else if (colors > MAX_COLORS) problem = `Too many colours: keep it to ${MAX_COLORS}.`;
  else if (biggest > painted * 0.8) problem = 'One colour is doing all the work. Add more of the others.';
  return { ok: problem === null, problem, painted, colors };
};

// Small blocklist: enough to keep titles on a public feed clean. Matched on letters only.
const BLOCKED = [
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'penis', 'vagina', 'porn', 'nude', 'sex',
  'nigg', 'fag', 'retard', 'rape', 'nazi', 'hitler', 'kill', 'suicide', 'whore', 'slut', 'cum', 'anus',
  'boob', 'tits', 'wank', 'twat', 'kike', 'spic', 'chink', 'tranny', 'kys',
];

export type TitleCheck = { ok: boolean; title: string; problem: string | null };

export const checkTitle = (raw: unknown): TitleCheck => {
  const title = (typeof raw === 'string' ? raw : '')
    .replace(/[^A-Za-z0-9 '!?&.,-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, TITLE_MAX);
  if (title.length < 2) return { ok: false, title, problem: 'Give it a short title.' };
  const flat = title.toLowerCase().replace(/[^a-z]/g, '');
  const leet = title.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[^a-z]/g, '');
  if (BLOCKED.some((w) => flat.includes(w) || leet.includes(w))) return { ok: false, title, problem: 'Pick a friendlier title.' };
  return { ok: true, title, problem: null };
};
