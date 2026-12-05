// The end screen, shown under the revealed line-up: score, your clue's fate, today's
// table, and one optional next step (comment your result).
import { useEffect, useState } from 'react';
import { CATEGORIES } from '../../shared/clue/rules';
import type { BoardRow, ClueState, Result, StateReply } from '../../shared/clue/types';
import { api } from '../lib/platform';
import { Blob } from './Blob';
import { fitText } from './fit';
import { sfx } from './sfx';
import { Btn, IconCheck, IconFlame, Sheet } from './ui';

type Props = { st: ClueState; res: Result; fresh: boolean; onState: (s: ClueState) => void; say: (t: string) => void };

const useCountdown = (ms: number): string => {
  const [target] = useState(() => Date.now() + ms);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.floor((target - now) / 1000));
  const h = Math.floor(left / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const Board = ({ rows, mine, total }: { rows: BoardRow[]; mine: { name: string; rank: number; score: number } | null; total: number }) => (
  <ol className="board">
    {rows.length === 0 && <li className="board-empty">Nobody yet. Be the first name here.</li>}
    {rows.map((r, i) => (
      <li key={r.name} className={r.me ? 'is-me' : ''}>
        <span className="rank">{i + 1}</span>
        <span className="name">{r.me ? `${r.name} (you)` : r.name}</span>
        <span className="pts">{r.score}</span>
      </li>
    ))}
    {mine && !rows.some((r) => r.me) && (
      <li className="is-me board-mine">
        <span className="rank">{mine.rank}</span>
        <span className="name">{mine.name} (you)</span>
        <span className="pts">{mine.score}</span>
      </li>
    )}
    {total > rows.length && (
      <li className="board-more">
        {total} player{total === 1 ? '' : 's'} on the table
      </li>
    )}
  </ol>
);

export const End = ({ st, res, fresh, onState, say }: Props) => {
  const bluffing = st.role === 'bluffer';
  const me = st.user;
  const [tab, setTab] = useState<'day' | 'all'>('day');
  const [commentText, setCommentText] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [pitching, setPitching] = useState(false);
  const [pitchWord, setPitchWord] = useState('');
  const [pitchCat, setPitchCat] = useState<string>('');
  const countdown = useCountdown(st.nextInMs);
  const mc = res.myClue;
  const trusted = mc.shown - mc.accused;

  const refresh = async () => {
    try {
      const r = await api<StateReply>('/api/clue/state');
      if (r.ok) onState(r.state);
    } catch {
      /* keep what we have */
    }
  };

  const openComment = async () => {
    try {
      const r = await api<{ ok: boolean; text?: string }>('/api/clue/comment');
      setCommentText(r.text ?? '');
    } catch {
      say('Could not load the comment. Try again.');
    }
  };

  const postComment = async () => {
    setPosting(true);
    try {
      await api('/api/clue/comment', {});
      sfx.lock();
      say('Posted. See you in the comments.');
      setCommentText(null);
      await refresh();
    } catch {
      say('Could not post the comment. Try again.');
    } finally {
      setPosting(false);
    }
  };

  const sendPitch = async () => {
    if (pitchWord.length < 3 || !pitchCat) return say('A word of 3+ letters and a category, please.');
    setPosting(true);
    try {
      await api('/api/clue/suggest', { word: pitchWord, category: pitchCat });
      sfx.lock();
      say('Sent to the house. Thank you!');
      setPitching(false);
      await refresh();
    } catch {
      say('The house could not take that one. Try another word.');
    } finally {
      setPosting(false);
    }
  };

  const caughtShare = st.today.judged > 0 ? Math.round((st.today.caught / st.today.judged) * 100) : 0;

  return (
    <section className={`end ${fresh ? 'end-fresh' : ''}`}>
      <div className="card card-score">
        <h3>Your round</h3>
        <ul className="lines">
          {res.lines.map((l) => (
            <li key={l.label} className={l.pending ? 'is-pending' : l.points < 0 ? 'is-minus' : l.points > 0 ? 'is-plus' : 'is-zero'}>
              <span>{l.label}</span>
              <b>{l.pending ? 'soon' : l.points > 0 ? `+${l.points}` : l.points}</b>
            </li>
          ))}
        </ul>
        <div className="total">
          <span>Total</span>
          <b>{res.total}</b>
        </div>
        <div className="badges">
          {me && st.me.streak > 0 && (
            <span className="badge badge-streak">
              <IconFlame /> {st.me.streak}-day streak
            </span>
          )}
          {res.rank !== null && (
            <span className="badge">
              #{res.rank} of {res.ranked} today
            </span>
          )}
          {me && st.me.best > 1 && <span className="badge">best streak {st.me.best}</span>}
        </div>
      </div>

      <div className="card card-mine">
        <h3>{bluffing ? 'Your bluff' : 'Your clue'}</h3>
        <div className="mine">
          <div className="mine-sign">
            <Blob seed={me ?? 'visitor'} mood={mc.shown > 0 && trusted * 2 < mc.shown && !bluffing ? 'nervous' : 'happy'} disguise={bluffing} />
            <span className="sign sign-small">
              <b className="sign-text len-l" style={fitText(mc.text, 19)}>
                {mc.text}
              </b>
            </span>
          </div>
          <div className="mine-copy">
            {!me ? (
              <p>
                You played logged out, so <b>{mc.text}</b> was not added to the line-up and your score is not saved. Log in to leave a clue for the next player.
              </p>
            ) : mc.shown === 0 ? (
              <p>
                <b>{mc.text}</b> is in the line-up now, waiting for the next players. Come back later to see {bluffing ? 'who falls for it' : 'who trusts it'}.
              </p>
            ) : bluffing ? (
              <p>
                Fooled <b>{trusted}</b> of <b>{mc.shown}</b> players so far. {trusted * 2 >= mc.shown ? 'Smooth.' : 'They are onto you.'}
              </p>
            ) : (
              <p>
                Trusted by <b>{trusted}</b> of <b>{mc.shown}</b> players so far{mc.accused > 0 ? `, accused ${mc.accused}×` : ''}.
              </p>
            )}
            {me && !bluffing && mc.overheard > 0 && (
              <p className="fine">
                {mc.overheard} bluffer{mc.overheard === 1 ? '' : 's'} overheard it{mc.leaked > 0 ? ` and ${mc.leaked} worked out the word` : ', none worked out the word'}.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="card card-today">
        <h3>
          Today so far <small>#{st.num}</small>
        </h3>
        {st.today.judged >= 3 ? (
          <div className="story">
            <div className="bar">
              <i style={{ width: `${caughtShare}%` }} />
            </div>
            <p>
              <b>{caughtShare}%</b> of {st.today.judged} players caught their bluffer.
            </p>
          </div>
        ) : (
          <p className="story-early">You are one of the first in today. The table fills up as more people play.</p>
        )}
        {res.awards.length > 0 && (
          <ul className="awards">
            {res.awards.map((a) => (
              <li key={a.title}>
                <span className="award-title">{a.title}</span>
                <span className="award-body">
                  {a.clue && <b className="chip chip-paper chip-mini">{a.clue}</b>}
                  <span>
                    {a.who ? (a.who === me ? 'you' : `u/${a.who}`) : 'the house'} · {a.detail}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'day'} className={tab === 'day' ? 'is-on' : ''} onClick={() => setTab('day')}>
            Today
          </button>
          <button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'is-on' : ''} onClick={() => setTab('all')}>
            All time
          </button>
        </div>
        {tab === 'day' ? (
          <Board rows={res.board} mine={me && res.rank !== null ? { name: me, rank: res.rank, score: res.total } : null} total={res.ranked} />
        ) : (
          <Board rows={res.allTime} mine={null} total={0} />
        )}
      </div>

      <div className="card card-next">
        {me ? (
          res.commented ? (
            <p className="done-note">
              <IconCheck /> Your result is in the comments.
            </p>
          ) : (
            <Btn onClick={() => void openComment()} className="btn-big">
              Comment my result
            </Btn>
          )
        ) : (
          <p className="done-note">Log in to Reddit to save your score and leave clues for others.</p>
        )}
        <p className="nextword">
          Next word in <b>{countdown}</b>
        </p>
        {me &&
          (res.suggested ? (
            <p className="fine">Your word pitch is with the house. Thanks!</p>
          ) : (
            <button type="button" className="linkbtn" onClick={() => setPitching(true)}>
              Got a good secret word? Pitch it to the house
            </button>
          ))}
      </div>

      {commentText !== null && (
        <Sheet title="Comment my result" onClose={() => setCommentText(null)}>
          <p className="fine">This is posted as a comment from you. Clues sit behind spoiler tags, so nobody gets today&rsquo;s word spoiled.</p>
          <blockquote className="preview">
            {commentText.split(/(>![^!]*!<)/).map((part, i) =>
              part.startsWith('>!') ? (
                <mark key={i}>{part.slice(2, -2)}</mark>
              ) : (
                <span key={i}>{part}</span>
              )
            )}
          </blockquote>
          <div className="actions">
            <Btn onClick={() => void postComment()} busy={posting} className="btn-big">
              Post comment
            </Btn>
            <Btn kind="ghost" onClick={() => setCommentText(null)}>
              Not now
            </Btn>
          </div>
        </Sheet>
      )}

      {pitching && (
        <Sheet title="Pitch a secret word" onClose={() => setPitching(false)}>
          <p className="fine">Concrete, widely known, fun to clue. The house reads every pitch and adds the best ones to future days.</p>
          <label className="signbox signbox-sheet">
            <input
              value={pitchWord}
              onChange={(e) => setPitchWord(e.target.value.replace(/[^a-zA-Z]/g, '').slice(0, 14))}
              placeholder="your word"
              aria-label="Your word"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>
          <div className="cats">
            {CATEGORIES.map((c) => (
              <button type="button" key={c} className={`cat-pick ${pitchCat === c ? 'is-on' : ''}`} onClick={() => setPitchCat(c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="actions">
            <Btn onClick={() => void sendPitch()} busy={posting} className="btn-big">
              Send to the house
            </Btn>
          </div>
        </Sheet>
      )}
    </section>
  );
};
