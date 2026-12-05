// Proves the word list and the daily schedule are sound.
//   npx tsx src/shared/clue/verify.ts            checks + prints the next 84 days
// Fails (throws) if any house clue breaks the rules a player's clue must follow, if any
// day repeats a word inside one pass of the list, or if a first-player line-up cannot be
// built for either role.
import { addDays, EPOCH, makeRng } from '../core';
import { secretForDay } from './daily';
import { CATEGORIES, checkFormat, guessMatches, LINEUP_SIZE, OVERHEARD, roleFor, sameClue, tooCloseToWord } from './rules';
import { WORDS } from './words';

const problems: string[] = [];
const bad = (m: string) => problems.push(m);

// 1. Every word and every house clue.
const seenWords = new Set<string>();
for (const w of WORDS) {
  if (seenWords.has(w.word)) bad(`${w.word}: duplicate secret word`);
  seenWords.add(w.word);
  if (!/^[A-Z]+$/.test(w.word)) bad(`${w.word}: secret must be one upper-case word`);
  if (!CATEGORIES.some((c) => c === w.category)) bad(`${w.word}: unknown category ${w.category}`);
  if (w.insiders.length < 8) bad(`${w.word}: needs 8 insider clues, has ${w.insiders.length}`);
  if (w.bluffs.length < 4) bad(`${w.word}: needs 4 bluff clues, has ${w.bluffs.length}`);
  const all = [...w.insiders, ...w.bluffs];
  for (const c of all) {
    const p = checkFormat(c);
    if (p) bad(`${w.word}: clue "${c}" fails format (${p})`);
    if (tooCloseToWord(c, w.word)) bad(`${w.word}: clue "${c}" is a variant of the word`);
    if (guessMatches(c, w.word, w.aliases) && !w.aliases.includes(c)) bad(`${w.word}: clue "${c}" would count as guessing the word`);
  }
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) if (sameClue(all[i]!, all[j]!)) bad(`${w.word}: clues "${all[i]}" and "${all[j]}" are the same`);
  if (!guessMatches(w.word, w.word, w.aliases)) bad(`${w.word}: exact guess does not match`);
  if (!guessMatches(w.word.toLowerCase() + 's', w.word, w.aliases) && !w.word.endsWith('S')) bad(`${w.word}: plural guess does not match`);
}

// 2. The schedule: one full pass has no repeats, and neighbours differ in category.
const DAYS = WORDS.length;
const used = new Map<string, string>();
let prevCat = '';
const rows: string[] = [];
for (let i = 0; i < DAYS; i++) {
  const day = addDays(EPOCH, i);
  const sec = secretForDay(day);
  if (used.has(sec.word)) bad(`${day}: ${sec.word} already used on ${used.get(sec.word)}`);
  used.set(sec.word, day);
  if (sec.category === prevCat) bad(`${day}: same category two days running (${sec.category})`);
  prevCat = sec.category;

  // 3. A first-player line-up exists for both roles, even when the player's own clue
  //    collides with a house clue. (Mirrors the server's fill-from-the-house logic.)
  const rng = makeRng(`verify:${day}`);
  for (const role of ['insider', 'bluffer'] as const) {
    const mine = role === 'insider' ? rng.pick(sec.insiders) : rng.pick(sec.bluffs);
    const overheard = role === 'bluffer' ? rng.shuffle(sec.insiders).slice(0, OVERHEARD) : [];
    const skip = [mine, ...overheard];
    const ok = (c: string) => !skip.some((x) => sameClue(x, c));
    const insiders = sec.insiders.filter(ok);
    const bluffs = sec.bluffs.filter(ok);
    if (insiders.length < LINEUP_SIZE - 1 || bluffs.length < 1) bad(`${day} ${sec.word}: cannot fill a ${role} line-up from the house`);
  }
  rows.push(`#${String(i + 1).padStart(2)} ${day}  ${sec.word.padEnd(12)} ${sec.category}`);
}

// 4. Roles: about one player in four bluffs.
let bluffers = 0;
const N = 4000;
for (let i = 0; i < N; i++) if (roleFor('2026-12-05', `player${i}`) === 'bluffer') bluffers++;
const share = bluffers / N;
if (share < 0.2 || share > 0.3) bad(`bluffer share is ${share.toFixed(3)}, expected about 0.25`);

console.log(rows.join('\n'));
console.log(`\n${WORDS.length} words, ${CATEGORIES.length} categories, ${WORDS.reduce((n, w) => n + w.insiders.length + w.bluffs.length, 0)} house clues`);
console.log(`bluffer share over ${N} names: ${(share * 100).toFixed(1)}%`);
if (problems.length) {
  console.log('\nPROBLEMS:\n' + problems.join('\n'));
  throw new Error(`${problems.length} problem(s) in the word list`);
}
console.log('all checks passed');
