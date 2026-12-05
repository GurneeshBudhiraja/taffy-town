// Dev tool: plays whole rounds against the LOCAL test server as a crowd of pretend
// players, checking the server's promises as it goes. Also handy for filling the local
// server before you open the game yourself, so the line-up and boards are busy.
//
//   npx tsx tools/local/server.ts 5203          (in one terminal)
//   npx tsx src/shared/clue/sim.ts [port] [day] [players]
//
// Local testing only. Nothing here runs on Reddit and no fake players are ever shown there.
import { secretForDay } from './daily';
import { LINEUP_SIZE, roleFor, sameClue } from './rules';
import type { ClueState, StateReply } from './types';

// `process` is not in this project's type libs (shared code is browser-safe), so read it carefully.
const argv: string[] = (() => {
  const proc: unknown = Reflect.get(globalThis, 'process');
  const list: unknown = typeof proc === 'object' && proc !== null ? Reflect.get(proc, 'argv') : null;
  return Array.isArray(list) ? list.slice(2).map(String) : [];
})();
const PORT = argv[0] ?? '5203';
const DAY = argv[1] ?? '2026-12-05';
const PLAYERS = Number(argv[2] ?? 40);
const sec = secretForDay(DAY);

let failures = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failures++;
    console.log('  FAIL', msg);
  }
};

const call = async (who: string | null, path: string, body?: unknown): Promise<{ status: number; json: StateReply }> => {
  const q = new URLSearchParams({ _day: DAY, _game: 'clue' });
  if (who) q.set('_u', who);
  const res = await fetch(`http://localhost:${PORT}/api/clue${path}?${q}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const json: StateReply = await res.json();
  return { status: res.status, json };
};

const stateOf = (r: { json: StateReply }): ClueState => {
  if (!r.json.ok) throw new Error(`expected ok, got: ${r.json.error}`);
  return r.json.state;
};

// What pretend players write. Insiders mostly write decent clues, sometimes vague ones.
const VAGUE = ['fun', 'outside', 'nice', 'thing', 'big', 'weekend', 'classic', 'summer'];
const BLUFFY = ['holiday', 'relax', 'trip', 'party', 'friends', 'sunny', 'photos'];
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]!;

const play = async (who: string | null, skill: number): Promise<ClueState> => {
  const role = roleFor(DAY, who);
  let st = stateOf(await call(who, '/state'));
  check(st.role === role, `${who}: role ${st.role} != ${role}`);
  if (st.phase === 'done') return st;

  if (role === 'bluffer') {
    check(st.word === null, `${who}: bluffer was sent the word before the reveal`);
    check(st.overheard.length === 2, `${who}: bluffer should overhear 2 clues`);
    check(!JSON.stringify(st).toUpperCase().includes(`"${sec.word}"`), `${who}: word found somewhere in a bluffer's state`);
  } else {
    check(st.word === sec.word, `${who}: insider should see the word`);
  }

  if (st.phase === 'clue') {
    // A few things that must be refused.
    for (const badClue of ['two words', 'x', 'abc123', 'zzzzzz']) {
      const r = await call(who, '/clue', { text: badClue });
      check(!r.json.ok, `${who}: "${badClue}" should be refused`);
    }
    if (role === 'insider') {
      const r = await call(who, '/clue', { text: sec.word.toLowerCase() + 's' });
      check(!r.json.ok && r.json.problem === 'tooclose', `${who}: the word itself should be refused for an insider`);
    } else {
      const r = await call(who, '/clue', { text: st.overheard[0]! });
      check(!r.json.ok && r.json.problem === 'copied', `${who}: copying an overheard clue should be refused`);
    }
    const options = role === 'insider' ? (Math.random() < 0.8 ? sec.insiders : VAGUE) : Math.random() < 0.6 ? sec.bluffs : BLUFFY;
    let text = pick(options);
    for (let i = 0; i < 20 && st.overheard.some((o) => sameClue(o, text)); i++) text = pick(options);
    st = stateOf(await call(who, '/clue', { text }));
    check(st.myClue === text, `${who}: clue not stored`);
  }

  if (st.phase === 'guess') {
    check(st.word === null && st.result === null, `${who}: guess phase leaked something`);
    const guess = Math.random() < 0.4 ? sec.word.toLowerCase() : Math.random() < 0.5 ? 'holiday' : '';
    st = stateOf(await call(who, '/guess', { text: guess }));
    check(st.word === null && st.result === null, `${who}: guess reply leaked something`);
  }

  check(st.phase === 'lineup', `${who}: expected line-up, got ${st.phase}`);
  const lineup = st.lineup ?? [];
  check(lineup.length === LINEUP_SIZE, `${who}: line-up has ${lineup.length} clues`);
  check(new Set(lineup.map((c) => c.text)).size === lineup.length, `${who}: duplicate clue in the line-up`);
  check(!lineup.some((c) => sameClue(c.text, st.myClue ?? '')), `${who}: own clue in own line-up`);
  check(!lineup.some((c) => st.overheard.some((o) => sameClue(o, c.text))), `${who}: overheard clue in own line-up`);
  check(role === 'insider' || st.word === null, `${who}: bluffer was sent the word with the line-up`);

  // A pretend player spots obviously wrong clues `skill` of the time.
  const odd = lineup.filter((c) => !sec.insiders.includes(c.text));
  const choice = Math.random() < skill && odd.length ? pick(odd) : pick(lineup);
  const before = who ? null : st;
  st = stateOf(await call(who, '/accuse', who ? { id: choice.id } : { id: choice.id, ids: lineup.map((c) => c.id), clue: before?.myClue }));
  check(st.phase === 'done' && st.result !== null, `${who}: no result after accusing`);
  const res = st.result!;
  check(st.word === sec.word && res.word === sec.word, `${who}: reveal should show the word`);
  check(res.lineup.filter((c) => c.role === 'bluffer').length === 1, `${who}: line-up must hold exactly one bluffer clue`);
  check(res.lineup.filter((c) => c.picked).length === 1, `${who}: exactly one clue is picked`);
  check(res.caught === (res.lineup.find((c) => c.picked)?.role === 'bluffer'), `${who}: caught flag wrong`);
  check(res.total === Math.max(0, res.lines.reduce((n, l) => n + l.points, 0)), `${who}: total != sum of lines`);

  if (who) {
    // A second accusation must change nothing.
    const again = stateOf(await call(who, '/accuse', { id: lineup[0]!.id }));
    check(again.result?.lineup.find((c) => c.picked)?.id === choice.id, `${who}: second accusation changed the pick`);
    const second = stateOf(await call(who, '/clue', { text: 'sneaky' }));
    check(second.myClue === st.myClue, `${who}: second clue replaced the first`);
  }
  return st;
};

const main = async () => {
  console.log(`day ${DAY}: ${sec.word} (${sec.category}), ${PLAYERS} pretend players on :${PORT}`);
  let insiders = 0;
  let bluffers = 0;
  for (let i = 0; i < PLAYERS; i++) {
    const who = `sim_${i}`;
    if (roleFor(DAY, who) === 'bluffer') bluffers++;
    else insiders++;
    await play(who, 0.55 + Math.random() * 0.35);
  }
  await play(null, 0.7); // one logged-out visitor

  // Returning player: stats have moved on, the board is consistent.
  const back = stateOf(await call('sim_0', '/state'));
  const res = back.result!;
  console.log(`\n${insiders} insiders, ${bluffers} bluffers`);
  console.log(`sim_0 came back: "${res.myClue.text}" shown ${res.myClue.shown}, accused ${res.myClue.accused}, overheard ${res.myClue.overheard}, leaked ${res.myClue.leaked}`);
  console.log(res.lines.map((l) => `   ${l.label}: ${l.points}`).join('\n'));
  console.log(`   total ${res.total}, rank ${res.rank}/${res.ranked}`);
  console.log('board:', res.board.map((b) => `${b.name} ${b.score}`).join(' | '));
  console.log('awards:', res.awards.map((a) => `${a.title}: ${a.clue ?? ''} (${a.who ?? 'the house'}, ${a.detail})`).join(' | '));
  console.log(`today: ${back.today.players} clues, ${back.today.judged} judged, ${back.today.caught} caught`);
  // (>= because you may have played on this server yourself before running the crowd.)
  check(back.today.players >= PLAYERS && back.today.players === back.today.judged, 'player count wrong (logged-out visitors must not be counted)');
  check(res.ranked === back.today.judged, 'board size wrong');

  console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
  if (failures) throw new Error('simulation found problems');
};

void main();
