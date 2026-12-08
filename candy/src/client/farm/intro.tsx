// The first screen inside the game, in the same look as the feed card: the name comes in over the farm island while the farm and its
// models load, then it fades away. A tap skips it once everything is ready. The second visit of the
// day plays a shorter version.
import { useEffect, useRef, useState } from 'react';
import { todayUTC } from '../../shared/core';
import type { CandyId } from '../../shared/farm/candies';
import heroUrl from '../img/diorama.webp';
import { CandyArt } from './art';

// Candy drifting around the island: where (percent of the screen), how big, its tilt and when its bob starts.
const FLOAT: { c: CandyId; x: number; y: number; s: number; r: number; d: number }[] = [
  { c: 'lollipop', x: 8, y: 27, s: 50, r: -18, d: 0 },
  { c: 'gumdrop', x: 90, y: 24, s: 44, r: 12, d: 0.6 },
  { c: 'cane', x: 92, y: 74, s: 46, r: 20, d: 1.1 },
  { c: 'jellybean', x: 8, y: 76, s: 38, r: -8, d: 1.6 },
];

// What the loading bar says as it fills.
const STEPS = ['Sowing seeds…', 'Watering plots…', 'Calling the vans…'];
// Local look test: game.html?intro=hold keeps this screen up.
const HOLD = new URLSearchParams(location.search).get('intro') === 'hold';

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
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setStep((n) => Math.min(STEPS.length - 1, n + 1)), short ? 550 : 950);
    return () => window.clearInterval(id);
  }, [short]);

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
  const leaving = ready && minDone && !HOLD;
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
        <h1 aria-label="Taffy Town">
          {['Taffy', 'Town'].map((word, w) => {
            const letters = word.split('').map((ch, i) => (
              <span key={i} style={{ animationDelay: `${(short ? 0 : 150) + (w * 6 + i) * (short ? 20 : 55)}ms` }}>
                {ch}
              </span>
            ));
            return w ? <b key={w}> {letters}</b> : <span key={w} className="cf-intro-word">{letters}</span>;
          })}
        </h1>
        <p className="cf-intro-tag">Grow candy. Fill the vans!</p>
      </div>
      <div className="cf-intro-float" aria-hidden="true">
        {FLOAT.map((f) => (
          <span key={f.c} style={{ left: `${f.x}%`, top: `${f.y}%`, rotate: `${f.r}deg`, animationDelay: `${-f.d}s` }}>
            <CandyArt c={f.c} size={f.s} />
          </span>
        ))}
      </div>
      <img src={heroUrl} alt="" />
      <div className={`cf-intro-load ${ready ? 'done' : ''}`}>
        <i aria-hidden="true">
          <u />
        </i>
        <span>{ready && step === STEPS.length - 1 ? 'Here we go!' : STEPS[step]}</span>
      </div>
    </div>
  );
};
