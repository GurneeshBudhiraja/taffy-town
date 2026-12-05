// Odd Clue Out: entry point. Loads today's state once, then shows one of two scenes:
// Play (peek at your role, write a clue) or Lineup (accuse, reveal, end screen).
import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PTS } from '../../shared/clue/rules';
import type { ClueState, StateReply } from '../../shared/clue/types';
import { api } from '../lib/platform';
import { Blob, BlobDefs } from './Blob';
import { Lineup } from './Lineup';
import { Play } from './Play';
import { isMuted, setMuted, sfx, unlockAudio } from './sfx';
import { Btn, IconFlame, IconHelp, IconSound, Sheet } from './ui';
import './style.css';

const App = () => {
  const [st, setSt] = useState<ClueState | null>(null);
  const [failed, setFailed] = useState(false);
  const [muted, setMute] = useState(isMuted());
  const [help, setHelp] = useState(false);
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => {
    api<StateReply>('/api/clue/state')
      .then((r) => {
        if (r.ok) setSt(r.state);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);

  const retry = () => {
    setFailed(false);
    load();
  };

  // An open on-screen keyboard leaves very little room: tell the layout to tighten up.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => setKeyboard(vv.height < 500 && window.innerWidth < 720);
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  const say = useCallback((text: string) => {
    setToast((t) => ({ text, n: (t?.n ?? 0) + 1 }));
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setMute(next);
    if (!next) {
      unlockAudio();
      sfx.tap();
    }
  };

  return (
    <div className={`app ${keyboard ? 'kb' : ''}`} onPointerDownCapture={unlockAudio}>
      <BlobDefs />
      <div className="backdrop" />
      <nav className="topbar">
        <div className="brand">
          <Blob seed="brand" mood="smug" disguise hands={false} />
          ODD CLUE OUT {st && <small>#{st.num}</small>}
        </div>
        <div className="topbar-right">
          {st && st.user && st.me.streak > 0 && (
            <span className="streak" title={`${st.me.streak}-day streak`}>
              <IconFlame /> {st.me.streak}
            </span>
          )}
          <button type="button" className="iconbtn" onClick={() => setHelp(true)} aria-label="How to play">
            <IconHelp />
          </button>
          <button type="button" className="iconbtn" onClick={toggleSound} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}>
            <IconSound off={muted} />
          </button>
        </div>
      </nav>

      {!st && !failed && (
        <main className="loading">
          <Blob seed="loading" mood="curious" hands={false} />
          <p>Dealing you in…</p>
        </main>
      )}

      {failed && (
        <main className="loading">
          <Blob seed="oops" mood="nervous" hands={false} />
          <p>Could not reach the game.</p>
          <Btn onClick={retry}>Try again</Btn>
        </main>
      )}

      {st && (st.phase === 'clue' || st.phase === 'guess') && <Play key={st.phase} st={st} onState={setSt} say={say} />}
      {st && (st.phase === 'lineup' || st.phase === 'done') && <Lineup st={st} onState={setSt} say={say} />}

      {help && (
        <Sheet title="How it works" onClose={() => setHelp(false)}>
          <ol className="steps">
            <li>
              <b>Peek at your role.</b> Most players see today&rsquo;s secret word. About one in four only sees the category and has to bluff.
            </li>
            <li>
              <b>Write one clue.</b> If you know the word, prove it without giving it away. If you don&rsquo;t, blend in.
            </li>
            <li>
              <b>Catch the bluffer.</b> You get five clues left by other players. Four knew the word. Tap the one that didn&rsquo;t.
            </li>
          </ol>
          <div className="points">
            <span>
              <b>+{PTS.spot}</b> for catching the bluffer.
            </span>
            <span>
              <b>Knew the word?</b> Up to +{PTS.trustMax} as other players trust your clue, and &minus;{PTS.leak} for each bluffer who overheard it and worked out the word.
            </span>
            <span>
              <b>Bluffing?</b> Up to +{PTS.bluffMax} as your bluff fools people, and +{PTS.word} if you name the word.
            </span>
            <span>Early in the day the house fills empty seats with its own clues. They are always labelled &ldquo;the house&rdquo;.</span>
          </div>
        </Sheet>
      )}

      {toast && (
        <div className="toast" key={toast.n} role="status">
          {toast.text}
        </div>
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
