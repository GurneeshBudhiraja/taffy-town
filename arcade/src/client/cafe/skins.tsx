// Four candidate looks for the whole UI (HUD, buttons, menus and the win screen), for review.
// Each one is modelled on how a well-loved game does it:
//   chalk  – Overcooked's printed "Kitchen Complete" card and Good Pizza's in-world tablet: the result
//            appears on the cafe's own specials board.
//   juicy  – Royal Match / Candy Crush: dim the scene, light rays, one hero object (a lid lifts and the
//            stars burst out), numbers tick up, one giant button.
//   calm   – NYT Games / A Little to the Left: a quiet frosted overlay, a serif word, a row of big
//            numbers with tiny labels, a live countdown, one dark pill.
//   soft   – Duolingo / Animal Crossing Pocket Camp: the cast celebrates, a coloured headline,
//            colour-coded stat tiles, a full-width button, soft shapes with no hard outlines.
// All four reveal in beats (scene → stars → numbers → buttons), count numbers up, and keep one button
// clearly on top. REVIEW shows a small switcher so the looks can be compared on a phone.
import '@fontsource/fraunces/400.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/gochi-hand/400.css';
import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/800.css';
import './skins.css';
import { useEffect, useState, type ReactNode } from 'react';
import { msToNextDay } from '../../shared/core';
import { formatTime } from '../../shared/cafe/play';
import { sfx } from './audio';
import { UI } from './icons';

export type Skin = 'chalk' | 'juicy' | 'calm' | 'soft';
export const SKINS: { id: Skin; name: string }[] = [
  { id: 'chalk', name: 'Chalk' },
  { id: 'juicy', name: 'Reward' },
  { id: 'calm', name: 'Calm' },
  { id: 'soft', name: 'Party' },
];
/** Shows the look switcher. Turn off before submitting. */
export const REVIEW = true;

const SKIN_KEY = 'lunchbunch:skin';
const readSkin = (): Skin => {
  const q = new URLSearchParams(location.search).get('look');
  const pick = q ?? (() => {
    try {
      return localStorage.getItem(SKIN_KEY);
    } catch {
      return null;
    }
  })();
  return SKINS.some((s) => s.id === pick) ? (pick as Skin) : 'juicy';
};

export const useSkin = (): [Skin, (s: Skin) => void] => {
  const [skin, set] = useState<Skin>(readSkin);
  const choose = (s: Skin) => {
    set(s);
    try {
      localStorage.setItem(SKIN_KEY, s);
    } catch {
      /* private mode */
    }
  };
  return [skin, choose];
};

export const SkinSwitch = ({ skin, onPick }: { skin: Skin; onPick: (s: Skin) => void }) =>
  REVIEW ? (
    <div className="lk-switch" role="radiogroup" aria-label="Look">
      <span>Look</span>
      {SKINS.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={skin === s.id} className={skin === s.id ? 'on' : ''} onClick={() => onPick(s.id)}>
          {s.name}
        </button>
      ))}
    </div>
  ) : null;

/** A number that ticks up from 0 after a delay. */
const useCount = (to: number, delay: number, dur = 600): number => {
  const [v, setV] = useState(0);
  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const t0 = performance.now() + (calm ? 0 : delay);
    const step = (now: number) => {
      const k = calm ? 1 : Math.min(1, Math.max(0, (now - t0) / dur));
      setV(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, delay, dur]);
  return v;
};

/** The main button's words: a short label and an optional small line under it. */
const Label = ({ p }: { p: WinData['primary'] }) => (
  <>
    <span className="lk-l">{p.label}</span>
    {p.sub && <small className="lk-sub">{p.sub}</small>}
  </>
);

const Icon = ({ html, className = '' }: { html: string; className?: string }) => <span className={`lk-i ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;

export type WinAct = { key: string; label: string; icon: string; onClick: () => void; done?: boolean };
export type WinData = {
  kind: 'daily' | 'bonus' | 'replay';
  stars: number;
  rating: string;
  place: string;
  moves: number;
  target: number;
  seconds: number;
  streak: number | null;
  crowd: string | null;
  fussy: { svg: string; name: string } | null;
  cast: string[];
  primary: { label: string; sub?: string; onClick: () => void };
  acts: WinAct[];
  meal: string;
  onReplay?: () => void;
  onClose: () => void;
  extra?: ReactNode;
};

/** The stars land one by one, each a note higher. `at` is when the first one lands (ms). */
const useStarSound = (n: number, at: number, gap: number) => {
  useEffect(() => {
    const ids = Array.from({ length: n }, (_, i) => window.setTimeout(() => sfx.happy(i), at + i * gap));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [n, at, gap]);
};

const useNextIn = (): string => {
  const [ms, setMs] = useState(msToNextDay());
  useEffect(() => {
    const id = window.setInterval(() => setMs(msToNextDay()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const s = Math.floor(ms / 1000);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
};

const Close = ({ onClose, className }: { onClose: () => void; className: string }) => (
  <button type="button" className={className} onClick={onClose} aria-label="See the cafe">
    <Icon html={UI.close} />
  </button>
);

// ------------------------------------------------------------------------------------------------
// A · Chalkboard: the specials board drops in on two strings and the result is written in chalk.

const ChalkWin = ({ d }: { d: WinData }) => {
  useStarSound(d.stars, 900, 230);
  const moves = useCount(d.moves, 1500, 500);
  const secs = useCount(d.seconds, 1750, 500);
  const lines: [string, ReactNode][] = [
    ['Moves', <>{moves}<small> / {d.target}</small></>],
    ['Time', formatTime(secs)],
  ];
  if (d.streak) lines.push(['Streak', <>{d.streak} {d.streak === 1 ? 'day' : 'days'}</>]);
  if (d.fussy) lines.push(['Fussiest', <><span className="ch-tok" dangerouslySetInnerHTML={{ __html: d.fussy.svg }} />{d.fussy.name}</>]);
  return (
    <div className="lk-win ch-win">
      <div className="ch-board">
        <Close onClose={d.onClose} className="ch-x" />
        <div className="ch-kicker">{d.kind === 'daily' ? 'Today’s special' : d.kind === 'bonus' ? 'Bonus table' : 'Replay'}</div>
        <h2 className="ch-title">{d.rating}</h2>
        <div className="ch-stars" aria-label={`${d.stars} of 3 stars`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={i < d.stars ? 'on' : ''} style={{ ['--i' as string]: i }}>
              <Icon html={UI.starLine} className="ch-sline" />
              <Icon html={UI.starFlat} className="ch-sfill" />
            </span>
          ))}
        </div>
        <div className="ch-lines">
          {lines.map(([k, v], i) => (
            <div key={k} className="ch-line" style={{ ['--i' as string]: i }}>
              <span>{k}</span>
              <i />
              <b>{v}</b>
            </div>
          ))}
        </div>
        {d.crowd && <p className="ch-note">{d.crowd}</p>}
      </div>
      <div className="ch-actions">
        {d.extra}
        <button className="ch-go" type="button" onClick={d.primary.onClick}>
          <Label p={d.primary} />
        </button>
        <div className="ch-acts">
          {d.acts.map((a) => (
            <button key={a.key} type="button" className="ch-act" disabled={a.done} onClick={a.onClick}>
              <Icon html={a.icon} />
              {a.label}
            </button>
          ))}
        </div>
        <Foot d={d} className="ch-foot" />
      </div>
    </div>
  );
};

// ------------------------------------------------------------------------------------------------
// B · Big reward: rays, a ribbon, the lid lifts off the plate and the stars burst out.

const Cloche = () => (
  <svg className="jz-cloche" viewBox="0 0 160 120" aria-hidden="true">
    <defs>
      <linearGradient id="jzLid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffe9a3" />
        <stop offset="0.55" stopColor="#f6c445" />
        <stop offset="1" stopColor="#d9971f" />
      </linearGradient>
      <radialGradient id="jzGlow" cx="0.5" cy="0.8" r="0.6">
        <stop offset="0" stopColor="#fff8d6" stopOpacity="1" />
        <stop offset="1" stopColor="#fff8d6" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse className="jz-glow" cx="80" cy="80" rx="70" ry="44" fill="url(#jzGlow)" />
    <ellipse cx="80" cy="98" rx="66" ry="13" fill="#fffaf0" stroke="#c98a2b" strokeWidth="4" />
    <ellipse cx="80" cy="96" rx="46" ry="7" fill="#f3e3c3" />
    <g className="jz-food">
      <path d="M58 94 Q58 70 72 62 Q80 57 88 62 Q102 70 102 94 Z" fill="#fffdf8" stroke="#8a6a4a" strokeWidth="3" strokeLinejoin="round" />
      <rect x="66" y="80" width="28" height="14" rx="3" fill="#2f4a3a" />
      <circle cx="73" cy="73" r="2.200" fill="#3b2a20" /><circle cx="87" cy="73" r="2.200" fill="#3b2a20" />
      <path d="M76 77 Q80 80 84 77" fill="none" stroke="#3b2a20" strokeWidth="2" strokeLinecap="round" />
      <circle cx="68" cy="77" r="2.600" fill="#ff9fb0" opacity=".8" /><circle cx="92" cy="77" r="2.600" fill="#ff9fb0" opacity=".8" />
    </g>
    <g className="jz-lid">
      <path d="M22 94 Q22 36 80 33 Q138 36 138 94 Z" fill="url(#jzLid)" stroke="#b97f0f" strokeWidth="4" strokeLinejoin="round" />
      <path d="M40 80 Q44 52 70 44" fill="none" stroke="#fff6cf" strokeWidth="6" strokeLinecap="round" opacity=".8" />
      <rect x="16" y="90" width="128" height="9" rx="4.5" fill="#e8a92c" stroke="#b97f0f" strokeWidth="4" />
      <circle cx="80" cy="27" r="8" fill="#f6c445" stroke="#b97f0f" strokeWidth="4" />
    </g>
  </svg>
);

const JuicyWin = ({ d }: { d: WinData }) => {
  useStarSound(d.stars, 1000, 200);
  useEffect(() => {
    const id = window.setTimeout(() => sfx.pop(), 620);
    return () => window.clearTimeout(id);
  }, []);
  const moves = useCount(d.moves, 1700, 500);
  const secs = useCount(d.seconds, 1850, 500);
  return (
    <div className="lk-win jz-win">
      <div className="jz-rays" aria-hidden="true" />
      <Close onClose={d.onClose} className="jz-x" />
      <div className="jz-panel">
        <div className="jz-ribbon">
          <span>{d.kind === 'bonus' ? 'Level done!' : `${d.meal} served!`}</span>
        </div>
        <div className="jz-hero">
          <Cloche />
          {[0, 1, 2].map((i) => (
            <span key={i} className={`jz-star jz-s${i} ${i < d.stars ? 'on' : ''}`}>
              <Icon html={UI.star} />
            </span>
          ))}
        </div>
        <h2 className="jz-rate">{d.rating}</h2>
        <div className="jz-stats">
          <div>
            <Icon html={UI.moves} className="jz-ic jz-ic-m" />
            <b>{moves}</b>
            <small>/{d.target}</small>
          </div>
          <div>
            <Icon html={UI.clock} className="jz-ic jz-ic-t" />
            <b>{formatTime(secs)}</b>
          </div>
          {d.streak ? (
            <div>
              <Icon html={UI.flameFlat} className="jz-ic jz-ic-s" />
              <b>{d.streak}</b>
            </div>
          ) : null}
        </div>
        {d.crowd && <p className="jz-crowd">{d.crowd}</p>}
        {d.extra}
        <button className="jz-go" type="button" onClick={d.primary.onClick}>
          <Label p={d.primary} />
        </button>
        <div className="jz-acts">
          {d.acts.map((a) => (
            <button key={a.key} type="button" className="jz-act" disabled={a.done} onClick={a.onClick} aria-label={a.label}>
              <Icon html={a.icon} />
              <span>{a.label}</span>
            </button>
          ))}
        </div>
        <Foot d={d} className="jz-foot" />
      </div>
    </div>
  );
};

// ------------------------------------------------------------------------------------------------
// C · Calm daily: frosted overlay, a serif word, big numbers, a live countdown, one dark pill.

const CALM_WORD = ['Done.', 'Nicely done.', 'Lovely.', 'Perfect.'];

const CalmWin = ({ d }: { d: WinData }) => {
  useStarSound(d.stars, 500, 180);
  const next = useNextIn();
  const moves = useCount(d.moves, 700, 700);
  const secs = useCount(d.seconds, 800, 700);
  const streak = useCount(d.streak ?? 0, 900, 700);
  return (
    <div className="lk-win cm-win">
      <button type="button" className="cm-back" onClick={d.onClose}>
        See your cafe <Icon html={UI.close} />
      </button>
      <div className="cm-body">
        <div className="cm-stars" aria-label={`${d.stars} of 3 stars`}>
          {[0, 1, 2].map((i) => (
            <Icon key={i} html={i < d.stars ? UI.starFlat : UI.starLine} className={i < d.stars ? 'on' : ''} />
          ))}
        </div>
        <h2 className="cm-title">{CALM_WORD[d.stars] ?? d.rating}</h2>
        <p className="cm-sub">{d.place}</p>
        <div className="cm-nums">
          <div>
            <b>{moves}</b>
            <span>Moves</span>
            <em>aim {d.target}</em>
          </div>
          <div>
            <b>{formatTime(secs)}</b>
            <span>Time</span>
          </div>
          {d.streak !== null && (
            <div>
              <b>{streak}</b>
              <span>Streak</span>
            </div>
          )}
        </div>
        {d.crowd && <p className="cm-crowd">{d.crowd}</p>}
        {d.kind === 'daily' && (
          <div className="cm-next">
            <span>Next {d.meal}</span>
            <b>{next}</b>
          </div>
        )}
        {d.extra}
        <button className="cm-go" type="button" onClick={d.primary.onClick}>
          <Label p={d.primary} />
        </button>
        <div className="cm-links">
          {d.acts.map((a) => (
            <button key={a.key} type="button" disabled={a.done} onClick={a.onClick}>
              <Icon html={a.icon} />
              {a.label}
            </button>
          ))}
          {d.onReplay && (
            <button type="button" onClick={d.onReplay}>
              <Icon html={UI.replay} />
              Replay
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ------------------------------------------------------------------------------------------------
// D · Cast party: today's guests hop in one by one, then a ribbon, colour tiles and a big button.

const SoftWin = ({ d }: { d: WinData }) => {
  useStarSound(d.stars, 1300, 200);
  const moves = useCount(d.moves, 1700, 500);
  const secs = useCount(d.seconds, 1800, 500);
  const streak = useCount(d.streak ?? 0, 1900, 500);
  return (
    <div className="lk-win sf-win">
      <div className="sf-cast" aria-hidden="true">
        {d.cast.map((svg, i) => (
          <span key={i} className="sf-g" style={{ ['--i' as string]: i }}>
            <i className="sf-heart" />
            <span dangerouslySetInnerHTML={{ __html: svg }} />
          </span>
        ))}
      </div>
      <div className="sf-card">
        <Close onClose={d.onClose} className="sf-x" />
        <div className="sf-stars">
          {[0, 1, 2].map((i) => (
            <Icon key={i} html={i < d.stars ? UI.starFlat : UI.starLine} className={i < d.stars ? 'on' : ''} />
          ))}
        </div>
        <h2 className="sf-head">{d.kind === 'bonus' ? 'Level done!' : 'Everyone’s fed!'}</h2>
        <p className="sf-sub">{d.rating}</p>
        <div className="sf-tiles">
          <div className="sf-t sf-t-m">
            <span>Moves</span>
            <b>
              {moves}
              <small>/{d.target}</small>
            </b>
          </div>
          <div className="sf-t sf-t-t">
            <span>Time</span>
            <b>{formatTime(secs)}</b>
          </div>
          <div className="sf-t sf-t-s">
            <span>{d.streak !== null ? 'Streak' : 'Stars'}</span>
            <b>{d.streak !== null ? streak : d.stars}</b>
          </div>
        </div>
        {d.crowd && <p className="sf-crowd">{d.crowd}</p>}
        {d.extra}
        <button className="sf-go" type="button" onClick={d.primary.onClick}>
          <Label p={d.primary} />
        </button>
        <div className="sf-acts">
          {d.acts.map((a) => (
            <button key={a.key} type="button" className="sf-act" disabled={a.done} onClick={a.onClick}>
              <Icon html={a.icon} />
              {a.label}
            </button>
          ))}
        </div>
        <Foot d={d} className="sf-foot" />
      </div>
    </div>
  );
};

const Foot = ({ d, className }: { d: WinData; className: string }) => {
  const next = useNextIn();
  if (d.kind !== 'daily' && !d.onReplay) return null;
  return (
    <p className={className}>
      {d.kind === 'daily' && <span>Next {d.meal} in {next.slice(0, 5).replace(':', 'h ')}m</span>}
      {d.onReplay && (
        <button type="button" onClick={d.onReplay}>
          Replay
        </button>
      )}
    </p>
  );
};

export const WinScreen = ({ skin, d }: { skin: Skin; d: WinData }) =>
  skin === 'chalk' ? <ChalkWin d={d} /> : skin === 'calm' ? <CalmWin d={d} /> : skin === 'soft' ? <SoftWin d={d} /> : <JuicyWin d={d} />;
