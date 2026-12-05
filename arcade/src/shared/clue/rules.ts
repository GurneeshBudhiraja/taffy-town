// Odd Clue Out: rules shared by client and server. Pure functions, no secrets.
// (The word list lives in words.ts and is imported by the SERVER only, so a
// bluffer's browser never holds today's word.)
import { hashString } from '../core';

export type Role = 'insider' | 'bluffer';

export const CLUE_MIN = 2;
export const CLUE_MAX = 14;
export const GUESS_MAX = 24;
export const LINEUP_SIZE = 5;
export const OVERHEARD = 2;
export const REPORTS_TO_HIDE = 3;

/** Points. Kept small enough to read on one screen. */
export const PTS = {
  spot: 100, // you tapped the bluffer
  word: 100, // bluffer names the secret word
  bluffMax: 100, // bluffer: share of players your bluff fooled
  trustMax: 50, // insider: share of players who did not accuse your clue
  leak: 10, // insider: per bluffer who overheard your clue and named the word
  leakCap: 30,
} as const;

/** All a bluffer is told about the secret word. Not secret, so the client may show them. */
export const CATEGORIES = [
  'Food & drink',
  'Animals',
  'Places',
  'Around the house',
  'Nature',
  'Sports & games',
  'Getting around',
  'Jobs',
  'Things you wear',
  'Gadgets',
  'Music',
  'Occasions & outings',
] as const;

/** One in four players bluffs. Fixed per player per day. Logged-out visitors are insiders. */
export const roleFor = (day: string, name: string | null): Role =>
  name && hashString(`clue:role:${day}:${name.toLowerCase()}`) % 4 === 0 ? 'bluffer' : 'insider';

export const norm = (s: string): string => s.trim().toLowerCase();

/** Letters only, for comparing guesses ("Ice Berg!" -> "iceberg"). */
export const lettersOf = (s: string): string => s.toLowerCase().replace(/[^a-z]/g, '');

export type ClueProblem =
  | 'empty'
  | 'spaces'
  | 'letters'
  | 'short'
  | 'long'
  | 'gibberish'
  | 'blocked'
  | 'tooclose'
  | 'copied';

/** What the player sees when a clue is refused. Cheeky, but always says what to fix. */
export const PROBLEM_TEXT: Record<ClueProblem, string> = {
  empty: 'Give us a word first.',
  spaces: 'One word only. No spaces.',
  letters: 'Letters only. No numbers, no symbols.',
  short: 'A bit longer. At least 2 letters.',
  long: `Too long. ${CLUE_MAX} letters max.`,
  gibberish: 'That is not a word. Nice try.',
  blocked: 'Not that one. Keep it friendly.',
  tooclose: 'Too close to the word itself.',
  copied: 'No copying what you overheard.',
};

const rot13 = (s: string): string =>
  s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));

// Basic blocklist, stored rot13 so the source stays readable in reviews.
// "Anywhere" entries are refused even inside a longer word; "exact" only as the whole word.
const BLOCK_ANYWHERE = 'shpx fuvg phag avttre avttn snttbg ovgpu juber fyhg qvpxurnq nffubyr onfgneq ergneq genaal jrgonpx'
  .split(' ')
  .map(rot13);
const BLOCK_EXACT = 'nff phz qvpx pbpx chffl gvg gvgf nany nahf cbea frk anmv uvgyre srghf cravf intvan wvmm fzhg cvff penc qnza qlxr snt ubzb gjng jnax jnaxre encr encvfg encrq fcvp xvxr puvax pbba'
  .split(' ')
  .map(rot13);
// Innocent words that happen to contain a blocked string.
const BLOCK_ALLOW = new Set(['scunthorpe', 'snigger']);

export const isBlocked = (clue: string): boolean => {
  const c = norm(clue);
  if (BLOCK_ALLOW.has(c)) return false;
  return BLOCK_EXACT.includes(c) || BLOCK_ANYWHERE.some((b) => c.includes(b));
};

const looksLikeAWord = (c: string): boolean => {
  if (!/[aeiouy]/.test(c)) return false;
  if (/(.)\1\1/.test(c)) return false; // "zzz"
  if (/[^aeiouy]{7,}/.test(c)) return false; // long consonant mash
  return true;
};

/** Format rules every clue must pass, whoever writes it. */
export const checkFormat = (raw: string): ClueProblem | null => {
  const c = norm(raw);
  if (!c) return 'empty';
  if (/\s/.test(c)) return 'spaces';
  if (!/^[a-z]+$/.test(c)) return 'letters';
  if (c.length < CLUE_MIN) return 'short';
  if (c.length > CLUE_MAX) return 'long';
  if (isBlocked(c)) return 'blocked';
  if (!looksLikeAWord(c)) return 'gibberish';
  return null;
};

const levenshtein = (a: string, b: string): number => {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = prev[j]!;
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = keep;
    }
  }
  return prev[b.length]!;
};

/** Crude stem: "surfing" -> "surf", "wedding" -> "wed", "drums" -> "drum". */
export const stem = (w: string): string => {
  let s = w;
  for (const suf of ['ing', 'ers', 'er', 'es', 'ed', 's']) {
    if (s.endsWith(suf) && s.length - suf.length >= 3) {
      s = s.slice(0, -suf.length);
      if ((suf === 'ing' || suf === 'ed') && s.length >= 4 && s[s.length - 1] === s[s.length - 2]) s = s.slice(0, -1);
      break;
    }
  }
  return s;
};

const sharedPrefix = (a: string, b: string): number => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};

/**
 * True when a clue is the secret word or a trivial variant of it: contains it, is a
 * piece of it, shares its stem, or is one typo away. Insiders only (a bluffer does not
 * know the word, and telling them "too close" would leak it).
 */
export const tooCloseToWord = (rawClue: string, rawWord: string): boolean => {
  const c = norm(rawClue);
  const w = lettersOf(rawWord);
  if (!c || !w) return false;
  if (c === w) return true;
  if (c.includes(w)) return true;
  if (c.length >= 3 && w.includes(c)) return true;
  const ws = stem(w);
  if (ws.length >= 3 && c.includes(ws)) return true;
  const cs = stem(c);
  if (cs.length >= 4 && w.includes(cs)) return true;
  const p = sharedPrefix(c, w);
  if (p >= 4 && p >= 0.6 * Math.min(c.length, w.length)) return true;
  if (w.length >= 5 && levenshtein(c, w) <= 1) return true;
  return false;
};

/** Two clues that are "the same word" for line-up purposes ("key" / "keys"). */
export const sameClue = (a: string, b: string): boolean => {
  const x = norm(a);
  const y = norm(b);
  return x === y || stem(x) === stem(y);
};

/** Does a bluffer's guess name the secret word? Forgiving about plurals, spacing and one typo. */
export const guessMatches = (rawGuess: string, word: string, aliases: readonly string[] = []): boolean => {
  let g = lettersOf(rawGuess);
  if (g.startsWith('the') && g.length > 5) g = g.slice(3);
  if (!g) return false;
  const targets = [lettersOf(word), ...aliases.map(lettersOf)];
  for (const t of targets) {
    if (g === t || stem(g) === stem(t)) return true;
    const d = levenshtein(g, t);
    if (t.length >= 9 ? d <= 2 : t.length >= 5 ? d <= 1 : false) return true;
  }
  return false;
};

/** Insider clue score once other players have judged it. */
export const trustScore = (shown: number, accused: number, leaked: number): number => {
  if (shown <= 0) return -Math.min(PTS.leakCap, PTS.leak * leaked);
  const trust = Math.round(PTS.trustMax * (1 - accused / shown));
  return trust - Math.min(PTS.leakCap, PTS.leak * leaked);
};

/** Bluffer clue score once other players have judged it. */
export const bluffScore = (shown: number, accused: number): number =>
  shown <= 0 ? 0 : Math.round(PTS.bluffMax * ((shown - accused) / shown));
