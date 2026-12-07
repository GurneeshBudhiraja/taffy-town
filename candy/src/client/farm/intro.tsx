// The first screen inside the game: the name comes in over the farm picture while the farm and its
// models load, then it fades away. A tap skips it once everything is ready. The second visit of the
// day plays a shorter version.
import { useEffect, useRef, useState } from 'react';
import { dayNumber, todayUTC } from '../../shared/core';
import heroUrl from '../img/hero.webp';
import { postData } from '../lib/platform';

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
  const [leaving, setLeaving] = useState(false);
  const skip = useRef(false);

  useEffect(() => {
    const id = window.setTimeout(() => setMinDone(true), short ? 500 : 1700);
    return () => window.clearTimeout(id);
  }, [short]);

  useEffect(() => {
    if (!ready || leaving || !(minDone || skip.current)) return;
    setLeaving(true);
    onLeave();
    try {
      localStorage.setItem(SEEN, todayUTC());
    } catch {
      /* private mode */
    }
    const id = window.setTimeout(onDone, 650);
    return () => window.clearTimeout(id);
  }, [ready, minDone, leaving, onLeave, onDone]);

  return (
    <div
      className={`cf-intro ${leaving ? 'out' : ''} ${short ? 'short' : ''}`}
      onPointerDown={() => {
        skip.current = true;
        setMinDone(true);
      }}
    >
      <img src={heroUrl} alt="" />
      <div className="cf-intro-title">
        <p>Day {dayNumber(postData.day)}</p>
        <h1 aria-label="Candy Farm">
          {'Candy Farm'.split('').map((ch, i) => (
            <span key={i} style={{ animationDelay: `${(short ? 0 : 150) + i * (short ? 20 : 55)}ms` }}>
              {ch === ' ' ? ' ' : ch}
            </span>
          ))}
        </h1>
        <i className={ready ? 'done' : ''} aria-hidden="true" />
      </div>
    </div>
  );
};
