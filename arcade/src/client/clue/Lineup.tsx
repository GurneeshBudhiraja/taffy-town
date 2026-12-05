// Scene 2: five clues, one of them from a bluffer. Tap it, accuse, and the same screen
// turns into the reveal and then the end screen (score, your clue's fate, today's table).
import { useEffect, useRef, useState } from 'react';
import { LINEUP_SIZE } from '../../shared/clue/rules';
import type { ClueState, RevealClue, StateReply } from '../../shared/clue/types';
import { api } from '../lib/platform';
import { Blob, type Mood } from './Blob';
import { BLOB_COLORS } from './blobParts';
import { End } from './End';
import { fitText } from './fit';
import { sfx } from './sfx';
import { Btn, Confetti, IconFlag, Sheet, wait } from './ui';

type Props = { st: ClueState; onState: (s: ClueState) => void; say: (t: string) => void };
type Stage = 'pick' | 'drum' | 'reveal' | 'settled';

const sizeClass = (text: string): string => (text.length <= 6 ? 'len-s' : text.length <= 9 ? 'len-m' : text.length <= 12 ? 'len-l' : 'len-xl');


type TileProps = {
  id: string;
  text: string;
  color: string;
  rv: RevealClue | null;
  revealed: boolean;
  stage: Stage;
  selected: boolean;
  onTap: () => void;
  onReport: () => void;
};

const Tile = ({ id, text, color, rv, revealed, stage, selected, onTap, onReport }: TileProps) => {
  const open = revealed && rv !== null;
  const bluff = open && rv.role === 'bluffer';
  const mood: Mood = open ? (bluff ? 'busted' : 'happy') : stage === 'drum' || selected ? 'nervous' : 'idle';
  const picked = rv?.picked ?? selected;
  return (
    <li className={`tile ${selected ? 'is-sel' : ''} ${open ? (bluff ? 'is-bluff' : 'is-honest') : ''} ${picked && stage !== 'pick' ? 'is-picked' : ''}`}>
      <button type="button" className="tile-btn" onClick={onTap} disabled={stage !== 'pick'} aria-pressed={selected} aria-label={`Clue: ${text}`}>
        <Blob seed={id} color={color} mood={mood} disguise={bluff} drop />
        <span className="sign">
          <b className={`sign-text ${sizeClass(text)}`} style={fitText(text, 26)}>
            {rv?.hidden ? 'removed' : text}
          </b>
          {open && rv.shown >= 2 && (
            <span className="meter" title={`Accused by ${rv.accused} of ${rv.shown} players`}>
              <i style={{ width: `${Math.round((rv.accused / rv.shown) * 100)}%` }} />
              <em>
                {rv.accused}/{rv.shown} accused
              </em>
            </span>
          )}
        </span>
      </button>
      {open && <span className="who">{rv.author ? `u/${rv.author}` : 'the house'}</span>}
      {bluff && <span className="stamp stamp-bluff">BLUFF!</span>}
      {picked && stage !== 'pick' && <span className="pickflag">{stage === 'drum' ? 'accused' : 'your pick'}</span>}
      {stage === 'settled' && rv?.canReport && (
        <button type="button" className="flag" onClick={onReport} aria-label={`Report the clue ${text}`} title="Report this clue">
          <IconFlag size={13} />
        </button>
      )}
    </li>
  );
};

export const Lineup = ({ st, onState, say }: Props) => {
  const res = st.result;
  const bluffing = st.role === 'bluffer';
  const [stage, setStage] = useState<Stage>(res ? 'settled' : 'pick');
  const [sel, setSel] = useState<string | null>(null);
  const [opened, setOpened] = useState(res ? LINEUP_SIZE : 0);
  const [fresh, setFresh] = useState(false);
  const [asking, setAsking] = useState<{ id: string; text: string } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (!res) for (let i = 0; i < LINEUP_SIZE; i++) sfx.deal(i);
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
    // Deal sound once, when the line-up first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tiles = res ? res.lineup.map((c) => ({ id: c.id, text: c.text, rv: c })) : (st.lineup ?? []).map((c) => ({ id: c.id, text: c.text, rv: null }));
  // Honest clues open first, the bluffer last.
  const order = res ? [...res.lineup.filter((c) => c.role !== 'bluffer'), ...res.lineup.filter((c) => c.role === 'bluffer')].map((c) => c.id) : [];
  const selText = tiles.find((t) => t.id === sel)?.text ?? '';

  const accuse = async () => {
    if (!sel || stage !== 'pick') return;
    setStage('drum');
    sfx.drumroll(1.25);
    try {
      const body = st.user ? { id: sel } : { id: sel, ids: tiles.map((t) => t.id), clue: st.myClue };
      const [r] = await Promise.all([api<StateReply>('/api/clue/accuse', body), wait(1300)]);
      if (!r.ok || !r.state.result) {
        say(r.ok ? 'Something went wrong. Try again.' : r.error);
        setStage('pick');
        return;
      }
      const caught = r.state.result.caught;
      onState(r.state);
      setFresh(true);
      setStage('reveal');
      for (let k = 0; k < LINEUP_SIZE; k++) {
        const last = k === LINEUP_SIZE - 1;
        timers.current.push(
          setTimeout(
            () => {
              setOpened(k + 1);
              if (last) sfx.stamp();
              else sfx.clear(k);
            },
            last ? 300 * k + 520 : 300 * k + 150
          )
        );
      }
      timers.current.push(
        setTimeout(
          () => {
            setStage('settled');
            if (caught) sfx.win();
            else sfx.lose();
          },
          300 * (LINEUP_SIZE - 1) + 520 + 850
        )
      );
    } catch {
      say('Could not reach the game. Try again.');
      setStage('pick');
    }
  };

  const report = async (id: string) => {
    try {
      const r = await api<{ ok: boolean; hidden?: boolean }>('/api/clue/report', { id });
      say(r.hidden ? 'Reported. That clue is now hidden for everyone.' : 'Reported. Thanks for keeping it friendly.');
      const next = await api<StateReply>('/api/clue/state');
      if (next.ok) onState(next.state);
    } catch {
      say('Could not send the report. Try again.');
    }
  };

  const settled = stage === 'settled' && res !== null;

  return (
    <main className={`lineup stage-${stage} ${settled ? (res.caught ? 'won' : 'lost') : ''}`}>
      <div className="context">
        {st.word ? (
          <span className={`chip chip-yellow ${bluffing && fresh ? 'chip-pop' : ''}`}>
            <small>{bluffing ? 'the word was' : 'the word'}</small> {st.word}
          </span>
        ) : (
          <span className="chip chip-tomato">
            <small>all you know</small> {st.category}
          </span>
        )}
        {st.myClue && (
          <span className="chip chip-paper">
            <small>{bluffing ? 'your bluff' : 'your clue'}</small> {st.myClue}
          </span>
        )}
      </div>

      {settled ? (
        <header className={`verdict ${fresh ? 'verdict-slam' : ''}`}>
          {fresh && res.caught && <Confetti />}
          <h1>{res.caught ? 'Got ’em!' : 'Fooled!'}</h1>
          <p>
            {res.caught ? (
              <>
                <b>{res.bluffText}</b> never saw the word.
              </>
            ) : (
              <>
                <b>{res.pickText}</b> was honest. The bluff was <b>{res.bluffText}</b>.
              </>
            )}
            {res.guess && (
              <>
                {' '}
                {res.guess.ok ? (
                  <>
                    And you named the word. <b>Nice.</b>
                  </>
                ) : res.guess.text ? (
                  <>
                    You guessed <b>{res.guess.text}</b>. Nope.
                  </>
                ) : null}
              </>
            )}
          </p>
        </header>
      ) : (
        <header className="question">
          <h1>
            Who&rsquo;s <span>bluffing?</span>
          </h1>
          <p>{stage === 'pick' ? (bluffing ? 'Four knew the word. One was winging it, like you.' : 'Four knew the word. One was winging it.') : stage === 'drum' ? 'Let’s see…' : 'The honest ones first…'}</p>
        </header>
      )}

      <ul className="tiles">
        {tiles.map((t, i) => (
          <Tile
            key={t.id}
            id={t.id}
            text={t.text}
            color={BLOB_COLORS[(i * 2 + st.num) % BLOB_COLORS.length]!}
            rv={t.rv}
            revealed={t.rv !== null && order.indexOf(t.id) < opened}
            stage={stage}
            selected={sel === t.id}
            onTap={() => {
              sfx.select();
              setSel(t.id);
            }}
            onReport={() => setAsking({ id: t.id, text: t.text })}
          />
        ))}
      </ul>

      {!settled && (
        <div className="actions actions-accuse">
          <Btn kind="danger" onClick={() => void accuse()} disabled={!sel} busy={stage !== 'pick'} className="btn-big">
            {stage !== 'pick' ? 'Drumroll…' : sel ? <>Accuse &ldquo;{selText.toUpperCase()}&rdquo;</> : 'Tap the clue that smells wrong'}
          </Btn>
        </div>
      )}

      {settled && <End st={st} res={res} fresh={fresh} onState={onState} say={say} />}

      {asking && (
        <Sheet title="Report this clue?" onClose={() => setAsking(null)}>
          <p className="fine">
            Report <b>{asking.text.toUpperCase()}</b> if it is offensive or not a real clue. After three reports a clue is hidden for everyone.
          </p>
          <div className="actions">
            <Btn
              kind="danger"
              onClick={() => {
                void report(asking.id);
                setAsking(null);
              }}
            >
              Report it
            </Btn>
            <Btn kind="ghost" onClick={() => setAsking(null)}>
              Cancel
            </Btn>
          </div>
        </Sheet>
      )}
    </main>
  );
};
