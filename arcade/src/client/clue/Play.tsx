// Scene 1: peek at your role, then write your one-word clue (and, for a bluffer, a
// private guess at the word). One screen: the card flips and the input slides in under it.
import { useRef, useState } from 'react';
import { CLUE_MAX, GUESS_MAX, PROBLEM_TEXT, PTS, checkFormat, sameClue, tooCloseToWord, type ClueProblem } from '../../shared/clue/rules';
import type { ClueState, StateReply } from '../../shared/clue/types';
import { api } from '../lib/platform';
import { Blob } from './Blob';
import { sfx } from './sfx';
import { Btn, wait } from './ui';

type Props = { st: ClueState; onState: (s: ClueState) => void; say: (t: string) => void };

const finePointer = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;

export const Play = ({ st, onState, say }: Props) => {
  const bluffing = st.role === 'bluffer';
  const guessing = st.phase === 'guess';
  const me = st.user ?? 'visitor';
  const [flipped, setFlipped] = useState(st.phase !== 'clue');
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [shakes, setShakes] = useState(0);
  const [bumps, setBumps] = useState(0);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const flip = () => {
    if (flipped) return;
    sfx.flip();
    if (bluffing) sfx.bluffer();
    else sfx.insider();
    setFlipped(true);
    if (finePointer()) setTimeout(() => inputRef.current?.focus(), 900);
  };

  const refuse = (msg: string) => {
    setProblem(msg);
    setShakes((n) => n + 1);
    sfx.bad();
  };

  const onType = (raw: string) => {
    const clean = guessing ? raw.replace(/[^a-zA-Z ]/g, '').replace(/\s+/g, ' ').slice(0, GUESS_MAX) : raw.replace(/[^a-zA-Z]/g, '').slice(0, CLUE_MAX);
    if (clean.length > text.length) sfx.key(clean.length);
    else if (clean.length < text.length) sfx.erase();
    setBumps((n) => n + 1);
    setShakes(0);
    setText(clean);
    if (!guessing && raw !== clean && raw.length <= CLUE_MAX) setProblem(/\s/.test(raw) ? PROBLEM_TEXT.spaces : PROBLEM_TEXT.letters);
    else setProblem(null);
  };

  const localProblem = (): ClueProblem | null => {
    const p = checkFormat(text);
    if (p) return p;
    if (!bluffing && st.word && tooCloseToWord(text, st.word)) return 'tooclose';
    if (bluffing && st.overheard.some((o) => sameClue(o, text))) return 'copied';
    return null;
  };

  const send = async (path: string, body: unknown) => {
    setBusy(true);
    try {
      const r = await api<StateReply>(path, body);
      if (!r.ok) {
        refuse(r.problem ? PROBLEM_TEXT[r.problem] : r.error);
        return;
      }
      sfx.lock();
      setLocked(true);
      await wait(700);
      onState(r.state);
    } catch {
      say('Could not reach the game. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitClue = () => {
    if (busy || locked) return;
    const p = localProblem();
    if (p) return refuse(PROBLEM_TEXT[p]);
    void send('/api/clue/clue', { text });
  };

  const submitGuess = (skip: boolean) => {
    if (busy || locked) return;
    if (!skip && !text.trim()) return refuse('Type a guess, or tap "No idea".');
    void send('/api/clue/guess', { text: skip ? '' : text.trim() });
  };

  const submit = () => (guessing ? submitGuess(false) : submitClue());

  return (
    <main className={`play ${flipped ? 'is-flipped' : 'is-closed'} ${bluffing ? 'is-bluff' : 'is-know'}`}>
      {!flipped && (
        <header className="pitch">
          <h1 className="logo" aria-label="Odd Clue Out">
            <span>ODD</span>
            <span>CLUE</span>
            <span>OUT</span>
          </h1>
          <p>
            Everyone writes one clue for today&rsquo;s secret word. <b>One of them never saw it.</b>
          </p>
        </header>
      )}

      {st.recap && !flipped && (
        <aside className="recap">
          <b>
            #{st.recap.num} {st.recap.word}
          </b>
          <span>
            your {st.recap.role === 'bluffer' ? 'bluff' : 'clue'} <i>{st.recap.clue}</i>{' '}
            {st.recap.shown === 0
              ? 'has not been judged yet'
              : st.recap.role === 'bluffer'
                ? `fooled ${st.recap.shown - st.recap.accused} of ${st.recap.shown}`
                : `was trusted by ${st.recap.shown - st.recap.accused} of ${st.recap.shown}`}
            {' · '}
            {st.recap.total} pts
          </span>
        </aside>
      )}

      <div className="hero">
        <div
          className={`rolecard ${flipped ? 'is-flipped' : ''}`}
          role={flipped ? undefined : 'button'}
          tabIndex={flipped ? undefined : 0}
          onClick={flip}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && flip()}
        >
          <Blob seed={me} mood={!flipped ? 'curious' : bluffing ? 'smug' : 'happy'} disguise={flipped && bluffing} drop className="rolecard-blob" />
          <div className="rolecard-inner">
            <div className="rolecard-face rolecard-back">
              <span className="rolecard-q">?</span>
              <b>TAP TO PEEK</b>
              <small>your role for today</small>
            </div>
            <div className="rolecard-face rolecard-front">
              {bluffing ? (
                <>
                  <small>You never saw the word</small>
                  <b className="secret secret-hidden" aria-label="hidden">
                    ? ? ? ? ?
                  </b>
                  <span className="cat">
                    All you know: <em>{st.category}</em>
                  </span>
                </>
              ) : (
                <>
                  <small>Today&rsquo;s secret word</small>
                  <b className={`secret ${(st.word ?? '').length > 9 ? 'secret-long' : ''}`}>{st.word}</b>
                  <span className="cat">{st.category}</span>
                </>
              )}
            </div>
          </div>
        </div>
        {!flipped && <p className="nudge">tap the card</p>}
        {flipped && <div className={`rolepill ${bluffing ? 'rolepill-bluff' : 'rolepill-know'}`}>{bluffing ? 'You’re bluffing today' : 'You’re in the know'}</div>}
      </div>

      {flipped && (
        <section className="write">
          {bluffing && (
            <div className="heard">
              <span>You overheard</span>
              {st.overheard.map((o) => (
                <b key={o} className="chip chip-paper">
                  {o}
                </b>
              ))}
              {guessing && st.myClue && (
                <>
                  <span>your bluff</span>
                  <b className="chip chip-tomato">{st.myClue}</b>
                </>
              )}
            </div>
          )}

          <h2 className="ask">
            {guessing ? (
              <>Between us: what&rsquo;s the word?</>
            ) : bluffing ? (
              <>
                Write <u>one word</u> that sounds like you know.
              </>
            ) : (
              <>
                Write <u>one word</u> that proves you know it.
              </>
            )}
          </h2>

          {/* Alternating class names restart the CSS animation without remounting the input. */}
          <label
            className={`signbox ${problem ? 'is-bad' : ''} ${shakes ? (shakes % 2 ? 'shake-a' : 'shake-b') : ''} ${bumps ? (bumps % 2 ? 'bump-a' : 'bump-b') : ''} ${locked ? 'is-locked' : ''}`}
          >
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => onType(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              onFocus={() => setTimeout(() => inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 280)}
              placeholder={guessing ? 'your guess' : 'your clue'}
              aria-label={guessing ? 'Your guess at the secret word' : 'Your one-word clue'}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              maxLength={guessing ? GUESS_MAX : CLUE_MAX + 4}
              disabled={locked}
              autoFocus={flipped && st.phase !== 'clue' && finePointer()}
            />
            {!guessing && (
              <span className="count">
                {text.length}/{CLUE_MAX}
              </span>
            )}
            {locked && <span className="stamp stamp-locked">LOCKED IN</span>}
          </label>

          <p className={`hint ${problem ? 'hint-bad' : ''}`} role={problem ? 'alert' : undefined}>
            {problem ??
              (guessing
                ? `+${PTS.word} if you name it. A wrong guess costs nothing.`
                : bluffing
                  ? 'Four honest clues will sit next to yours. Blend in.'
                  : 'Too obvious and bluffers copy you. Too vague and you get accused.')}
          </p>

          <div className="actions">
            <Btn onClick={submit} busy={busy} disabled={locked} className="btn-big">
              {guessing ? 'Lock my guess' : 'Lock it in'}
            </Btn>
            {guessing && (
              <Btn kind="ghost" onClick={() => submitGuess(true)} disabled={busy || locked}>
                No idea
              </Btn>
            )}
          </div>
        </section>
      )}
    </main>
  );
};
