// The first screen inside the game, in the same look as the feed card: the name comes in over the farm island while the farm and its
// models load, then it fades away. A tap skips it once everything is ready. The second visit of the
// day plays a shorter version.
import { useEffect, useRef, useState } from 'react';
import { todayUTC } from '../../shared/core';
import heroUrl from '../img/diorama.webp';

const SEEN = 'cf-intro-day';

export const Intro = ({ ready, onLeave, onDone }: { ready: boolean; onLeave: () => void; onDone: () => void }) => {
  const [short] = useState(() => {
    try {
      return localStorage.getItem(SEEN) === todayUTC();
    } catch {
      return false;
    }
  });
  const [minDone, setMinDone] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setMinDone(true), short ? 1800 : 3200);
    return () => window.clearTimeout(id);
  }, [short]);

  // The parent passes new callbacks on every render; keep the latest without restarting timers.
  const cb = useRef({ onLeave, onDone });
  useEffect(() => {
    cb.current = { onLeave, onDone };
  });

  // It leaves once the farm is ready and the name has had its moment (or the player tapped).
  const leaving = ready && minDone;
  useEffect(() => {
    if (!leaving) return;
    cb.current.onLeave();
    try {
      localStorage.setItem(SEEN, todayUTC());
    } catch {
      /* private mode */
    }
    const id = window.setTimeout(() => cb.current.onDone(), 650);
    return () => window.clearTimeout(id);
  }, [leaving]);

  return (
    <div className={`cf-intro ${leaving ? 'out' : ''} ${short ? 'short' : ''}`} onPointerDown={() => setMinDone(true)}>
      <div className="cf-intro-rays" aria-hidden="true" />
      <div className="cf-intro-title">
        <h1 aria-label="Candy Farm">
          {['Candy', 'Farm'].map((word, w) => {
            const letters = word.split('').map((ch, i) => (
              <span key={i} style={{ animationDelay: `${(short ? 0 : 150) + (w * 6 + i) * (short ? 20 : 55)}ms` }}>
                {ch}
              </span>
            ));
            return w ? <b key={w}> {letters}</b> : <span key={w} className="cf-intro-word">{letters}</span>;
          })}
        </h1>
      </div>
      <img src={heroUrl} alt="" />
      <div className="cf-intro-load">
        <i className={ready ? 'done' : ''} aria-hidden="true" />
      </div>
    </div>
  );
};
