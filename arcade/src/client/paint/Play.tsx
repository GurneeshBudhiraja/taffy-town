// The puzzle screen: HUD + the canvas scene. All rules come from the shared simulator.
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Result, SolveResp, StateResp } from '../../shared/paint/api';
import { DIFF_NAMES } from '../../shared/paint/daily';
import { applyMove, cartCount, decodeCells, initSim, starsFor, type Sim } from '../../shared/paint/sim';
import { api } from '../lib/platform';
import { isMuted, setMuted, sfx, unlockAudio } from './audio';
import { Scene } from './scene';
import { Icon, PixelText, Star } from './ui';

type Props = {
  data: StateResp;
  canGoBack: boolean;
  onBack: () => void;
  onSolved: (resp: SolveResp | null, local: Result) => void;
};

const COACH_KEY = 'paint:coached';
const PARK_KEY = 'paint:parktip';
const seen = (key: string): boolean => {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};
const mark = (key: string): void => {
  try {
    localStorage.setItem(key, '1');
  } catch {
    /* ignore */
  }
};

export const Play = ({ data, canGoBack, onBack, onSolved }: Props) => {
  const { puzzle, level } = data;
  const cells = useMemo(() => decodeCells(puzzle.cells) ?? [], [puzzle.cells]);
  const total = useMemo(() => cartCount(level), [level]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const g = useRef<{ sim: Sim; history: { sim: Sim; move: number }[]; undos: number; t0: number; won: boolean; parkTip: boolean }>({
    sim: initSim(cells, level),
    history: [],
    undos: 0,
    t0: 0,
    won: false,
    parkTip: false,
  });
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [jam, setJam] = useState(false);
  const [teaching] = useState(() => data.me.solved === 0 && !data.result && !seen(COACH_KEY));
  const [tip, setTip] = useState<string | null>(teaching ? 'Tap a wagon to send it round the track' : null);
  const [help, setHelp] = useState(false);
  const [muted, setMute] = useState(isMuted());
  const moveRef = useRef<(m: number) => void>(() => undefined);

  moveRef.current = (move: number) => {
    unlockAudio();
    const game = g.current;
    const scene = sceneRef.current;
    if (!scene || game.won) return;
    if (game.sim.jammed) {
      sfx.locked();
      return;
    }
    const res = applyMove(cells, level, game.sim, move);
    if (!res.ok) return;
    if (game.history.length === 0 && game.t0 === 0) game.t0 = Date.now();
    game.history.push({ sim: game.sim, move });
    game.sim = res.sim;
    scene.attract = false;
    sfx.tap();

    const n = res.sim.sends;
    if (res.leftover > 0 && !res.jam && !game.parkTip && !seen(PARK_KEY)) {
      game.parkTip = true;
      mark(PARK_KEY);
      setTip('Paint left over? It waits in the siding. Tap it to send it again');
    } else if (teaching && n === 1) setTip('It paints the squares of its colour that it can see from the track');
    else if (teaching && n === 2) setTip('Fewest sends wins three stars. Undo is free');
    else if (!teaching || n >= 4) {
      setTip(null);
      if (teaching) mark(COACH_KEY);
    }

    if (res.win) {
      game.won = true;
      scene.frozen = true;
      const sends = res.sim.sends;
      const ms = Date.now() - game.t0;
      const local: Result = { sends, par: level.par, stars: starsFor(sends, level.par), undos: game.undos, ms, opening: '' };
      const saving = api<SolveResp>('/api/paint/solve', {
        key: puzzle.key,
        moves: game.history.map((h) => h.move),
        undos: game.undos,
        ms,
        day: puzzle.day,
      }).catch(() => null);
      scene.play(res, move, () => {
        scene.celebrate(() => {
          void saving.then((resp) => onSolved(resp, local));
        });
      });
    } else {
      scene.play(res, move, () => {
        if (res.jam) setJam(true);
      });
    }
    bump();
  };

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const scene = new Scene(cv, { onMove: (m) => moveRef.current(m) });
    scene.setPuzzle(cells, level, g.current.sim);
    scene.attract = teaching;
    sceneRef.current = scene;
    return () => {
      scene.destroy();
      sceneRef.current = null;
    };
  }, [cells, level, teaching]);

  const undo = () => {
    unlockAudio();
    const game = g.current;
    const last = game.history.pop();
    if (!last || game.won) return;
    game.sim = last.sim;
    game.undos++;
    sceneRef.current?.snap(last.sim);
    sfx.undo();
    setJam(false);
    bump();
  };

  const restart = () => {
    unlockAudio();
    const game = g.current;
    if (game.history.length === 0 || game.won) return;
    const first = game.history[0]!.sim;
    game.undos++;
    game.history = [];
    game.sim = first;
    sceneRef.current?.snap(first);
    sfx.undo();
    setJam(false);
    bump();
  };

  const toggleMute = () => {
    unlockAudio();
    const m = !muted;
    setMuted(m);
    setMute(m);
    if (!m) sfx.ui();
  };

  const sim = g.current.sim;
  const waiting = level.lanes.reduce((n, lane, l) => n + lane.length - sim.heads[l]!, 0) + sim.bay.filter(Boolean).length;
  const projected = starsFor(sim.sends + waiting, level.par);
  const credit = puzzle.artist ? `by u/${puzzle.artist}` : 'a house drawing';
  const label = puzzle.kind === 'daily' && puzzle.dayNum !== null ? `#${puzzle.dayNum}` : puzzle.kind === 'house' ? 'Sketchbook' : 'Community';

  return (
    <div className="pl-play">
      <header className="pl-top">
        {canGoBack ? (
          <button className="pl-icon-btn" onClick={onBack} aria-label="Back">
            <Icon.back />
          </button>
        ) : null}
        <div className="pl-brand">
          <PixelText text="PAINT LINE" px={2.5} />
          <div className="pl-sub">
            <b>{label}</b> · {DIFF_NAMES[level.diff] ?? 'Medium'} · <span className="pl-credit">{credit}</span>
          </div>
        </div>
        <div className="pl-top-right">
          <button className="pl-icon-btn" onClick={toggleMute} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}>
            {muted ? <Icon.soundOff /> : <Icon.soundOn />}
          </button>
          <button
            className="pl-icon-btn"
            onClick={() => {
              unlockAudio();
              sfx.ui();
              setHelp(true);
            }}
            aria-label="How to play"
          >
            <Icon.help />
          </button>
        </div>
      </header>

      <div className="pl-stage">
        <canvas ref={canvasRef} className="pl-canvas" />
        {tip && !jam ? (
          <div className="pl-tip" key={tip}>
            {tip}
          </div>
        ) : null}
        {jam ? (
          <div className="pl-jam">
            <PixelText text="JAM!" px={5} />
            <p>No free siding for that wagon.</p>
            <button className="pl-btn pl-btn-primary" onClick={undo}>
              <Icon.undo /> Undo
            </button>
          </div>
        ) : null}
      </div>

      <footer className="pl-bar">
        <button className="pl-btn pl-btn-wood" onClick={undo} disabled={g.current.history.length === 0}>
          <Icon.undo /> Undo
        </button>
        <button className="pl-icon-btn pl-icon-wood" onClick={restart} disabled={g.current.history.length === 0} aria-label="Start again">
          <Icon.restart />
        </button>
        <div className="pl-score" aria-live="polite">
          <span className="pl-stars pl-stars-live" title="Stars still possible">
            {[0, 1, 2].map((i) => (
              <Star key={i} on={i < projected} size={20} />
            ))}
          </span>
          <div className="pl-score-nums">
            <span>
              Sends <b>{sim.sends}</b>
            </span>
            <span className="pl-dim">
              best line <b>{level.par}</b>
            </span>
          </div>
        </div>
      </footer>

      {help ? (
        <div className="pl-modal" onClick={() => setHelp(false)}>
          <div className="pl-sheet" onClick={(e) => e.stopPropagation()}>
            <PixelText text="HOW TO PLAY" px={3} />
            <ol className="pl-rules">
              <li>
                <b>Tap a front wagon.</b> It rides once round the track, clockwise from the yellow pad.
              </li>
              <li>
                <b>At each stop it looks straight in.</b> If the first unpainted square it sees is its colour, splat. Big dots are the squares the track can see now.
              </li>
              <li>
                <b>Paint left over?</b> The wagon parks in the siding and can go again. No free siding means a jam.
              </li>
              <li>
                <b>Fewest sends wins.</b> Match the best line ({level.par} sends for these {total} wagons) for three stars. Undo is free.
              </li>
            </ol>
            <button className="pl-btn pl-btn-primary" onClick={() => setHelp(false)}>
              Got it
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
