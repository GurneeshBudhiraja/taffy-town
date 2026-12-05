// Draw a picture; it becomes a puzzle for everyone else.
import { useEffect, useRef, useState } from 'react';
import type { DrawingResp, Me, SimpleResp } from '../../shared/paint/api';
import { PALETTE } from '../../shared/paint/palette';
import { TITLE_MAX, checkDrawing } from '../../shared/paint/quality';
import { CELLS, N, decodeCells, encodeCells } from '../../shared/paint/sim';
import { goTo, subredditName, toast } from '../lib/platform';
import { sfx, unlockAudio } from './audio';
import { send } from './net';
import { Art, Icon, PixelText } from './ui';

type Props = { me: Me; onBack: () => void; onPlay: (id: string) => void };
type Tool = 'pen' | 'fill' | 'erase';

const DRAFT = 'paint:draft';
const blank = (): number[] => Array.from({ length: CELLS }, () => 0);
const loadDraft = (): number[] => {
  try {
    return decodeCells(localStorage.getItem(DRAFT) ?? '') ?? blank();
  } catch {
    return blank();
  }
};

export const Editor = ({ me, onBack, onPlay }: Props) => {
  const [cells, setCells] = useState<number[]>(loadDraft);
  const [color, setColor] = useState(4);
  const [tool, setTool] = useState<Tool>('pen');
  const [mirror, setMirror] = useState(false);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ id: string; carts: number; already: boolean } | null>(null);
  const [postUrl, setPostUrl] = useState<string | null>(null);
  const [posted, setPosted] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const work = useRef<number[]>(cells);
  const undoStack = useRef<number[][]>([]);
  const drag = useRef<{ last: number } | null>(null);

  // paint the editor canvas
  useEffect(() => {
    const el = cv.current;
    if (!el) return;
    const size = el.getBoundingClientRect().width || 300;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    el.width = Math.round(size * dpr);
    el.height = Math.round(size * dpr);
    const ctx = el.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = size / N;
    ctx.fillStyle = PALETTE[0]!.hex;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < CELLS; i++) {
      const c = cells[i]!;
      if (!c) continue;
      ctx.fillStyle = PALETTE[c]!.hex;
      ctx.fillRect((i % N) * s - 0.3, Math.floor(i / N) * s - 0.3, s + 0.6, s + 0.6);
    }
    ctx.strokeStyle = 'rgba(46,42,69,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 1; k < N; k++) {
      ctx.moveTo(k * s, 0);
      ctx.lineTo(k * s, size);
      ctx.moveTo(0, k * s);
      ctx.lineTo(size, k * s);
    }
    ctx.stroke();
    if (mirror) {
      ctx.strokeStyle = 'rgba(46,42,69,0.6)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(size / 2, 0);
      ctx.lineTo(size / 2, size);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [cells, mirror]);

  const commit = (next: number[]) => {
    work.current = next;
    setCells(next);
    setError(null);
    try {
      localStorage.setItem(DRAFT, encodeCells(next));
    } catch {
      /* ignore */
    }
  };

  const snapshot = () => {
    undoStack.current.push(work.current.slice());
    if (undoStack.current.length > 60) undoStack.current.shift();
    setCanUndo(true);
  };

  const cellAt = (e: React.PointerEvent<HTMLCanvasElement>): number => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(N - 1, Math.floor(((e.clientX - r.left) / r.width) * N)));
    const y = Math.max(0, Math.min(N - 1, Math.floor(((e.clientY - r.top) / r.height) * N)));
    return y * N + x;
  };

  const dab = (next: number[], i: number, value: number): boolean => {
    let changed = false;
    const put = (j: number) => {
      if (next[j] !== value) {
        next[j] = value;
        changed = true;
      }
    };
    put(i);
    if (mirror) put(Math.floor(i / N) * N + (N - 1 - (i % N)));
    return changed;
  };

  const stroke = (from: number, to: number) => {
    const value = tool === 'erase' ? 0 : color;
    const next = work.current.slice();
    let x0 = from % N;
    let y0 = Math.floor(from / N);
    const x1 = to % N;
    const y1 = Math.floor(to / N);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let changed = false;
    for (let guard = 0; guard < 40; guard++) {
      if (dab(next, y0 * N + x0, value)) changed = true;
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    if (changed) {
      commit(next);
      sfx.dab(value);
    }
  };

  const flood = (start: number) => {
    const next = work.current.slice();
    const target = next[start]!;
    if (target === color) return;
    const queue = [start];
    while (queue.length) {
      const i = queue.pop()!;
      if (next[i] !== target) continue;
      next[i] = color;
      const x = i % N;
      if (x > 0) queue.push(i - 1);
      if (x < N - 1) queue.push(i + 1);
      if (i >= N) queue.push(i - N);
      if (i < CELLS - N) queue.push(i + N);
    }
    commit(next);
    sfx.splat(3);
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    unlockAudio();
    e.currentTarget.setPointerCapture(e.pointerId);
    const i = cellAt(e);
    snapshot();
    if (tool === 'fill') {
      flood(i);
      return;
    }
    drag.current = { last: i };
    stroke(i, i);
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const i = cellAt(e);
    if (i === d.last) return;
    stroke(d.last, i);
    d.last = i;
  };
  const onUp = () => {
    drag.current = null;
  };

  const undo = () => {
    const prev = undoStack.current.pop();
    if (!prev) return;
    commit(prev);
    setCanUndo(undoStack.current.length > 0);
    sfx.undo();
  };
  const clear = () => {
    if (work.current.every((c) => c === 0)) return;
    snapshot();
    commit(blank());
    sfx.undo();
  };

  const check = checkDrawing(cells);
  const titleOk = title.trim().length >= 2;

  const submit = async () => {
    unlockAudio();
    if (!me.name) {
      setError('Log in to Reddit to add your drawing to the game.');
      return;
    }
    if (!check.ok) {
      setError(check.problem);
      return;
    }
    if (!titleOk) {
      setError('Give it a short title.');
      return;
    }
    setBusy(true);
    const r = await send<DrawingResp>('/api/paint/drawing', { cells: encodeCells(cells), title });
    setBusy(false);
    if (!r) setError('Could not reach the server. Try again.');
    else if (!r.ok) setError(r.error);
    else {
      sfx.win();
      setMade({ id: r.id, carts: r.carts, already: r.already });
      try {
        localStorage.removeItem(DRAFT);
      } catch {
        /* ignore */
      }
    }
  };

  const post = async () => {
    if (!made) return;
    setBusy(true);
    const r = await send<SimpleResp>('/api/paint/post', { id: made.id });
    setBusy(false);
    if (r && r.ok) {
      setPosted(true);
      setPostUrl(r.url ?? null);
      toast('Your drawing has its own post now');
    } else setError(r?.error ?? 'Could not create the post.');
  };

  if (made) {
    return (
      <div className="pl-page">
        <div className="pl-made">
          <PixelText text={made.already ? 'ALREADY ON THE WALL' : "IT'S A PUZZLE NOW!"} px={3} />
          <div className="pl-frame drop">
            <span className="pl-tape pl-tape-l" />
            <span className="pl-tape pl-tape-r" />
            <Art cells={encodeCells(cells)} className="pl-frame-art" />
            <div className="pl-frame-cap">
              <div className="pl-frame-title">“{title.trim()}”</div>
              <div className="pl-frame-by">drawn by u/{me.name}</div>
            </div>
          </div>
          <p className="pl-made-note">
            We cut it into <b>{made.carts} paint wagons</b> and checked it can be solved. It is in the gallery for everyone, and well-liked drawings become the daily puzzle.
          </p>
          {error ? <p className="pl-error">{error}</p> : null}
          <div className="pl-next">
            <button className="pl-btn pl-btn-primary pl-btn-big" onClick={() => onPlay(made.id)}>
              Play it yourself
            </button>
            <div className="pl-next-row">
              {posted ? (
                postUrl ? (
                  <button className="pl-btn pl-btn-cream" onClick={() => goTo(postUrl)}>
                    Open its post
                  </button>
                ) : (
                  <span className="pl-dim">Posted</span>
                )
              ) : (
                <button className="pl-btn pl-btn-cream" disabled={busy} onClick={() => void post()}>
                  Give it its own post in r/{subredditName}
                </button>
              )}
              <button className="pl-btn pl-btn-cream" onClick={onBack}>
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const status = error ?? (check.ok ? (titleOk ? 'Ready. Any picture works: we build a fair puzzle from it.' : 'Looking good. Give it a title.') : check.painted === 0 ? 'Draw anything: an animal, a snack, your cat.' : check.problem);

  return (
    <div className="pl-page">
      <header className="pl-top">
        <button className="pl-icon-btn" onClick={onBack} aria-label="Back">
          <Icon.back />
        </button>
        <div className="pl-brand">
          <PixelText text="DRAW A PUZZLE" px={2.5} />
          <div className="pl-sub">Others will solve it to reveal your picture</div>
        </div>
      </header>
      <div className="pl-editor">
        <div className="pl-ed-canvas-wrap">
          <canvas ref={cv} className="pl-ed-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
        </div>
        <div className="pl-ed-side">
          <div className="pl-tools">
            <button className={`pl-tool ${tool === 'pen' ? 'on' : ''}`} onClick={() => setTool('pen')} aria-label="Pencil" aria-pressed={tool === 'pen'}>
              <Icon.pencil />
            </button>
            <button className={`pl-tool ${tool === 'fill' ? 'on' : ''}`} onClick={() => setTool('fill')} aria-label="Fill" aria-pressed={tool === 'fill'}>
              <Icon.bucket />
            </button>
            <button className={`pl-tool ${tool === 'erase' ? 'on' : ''}`} onClick={() => setTool('erase')} aria-label="Eraser" aria-pressed={tool === 'erase'}>
              <Icon.eraser />
            </button>
            <button className={`pl-tool ${mirror ? 'on' : ''}`} onClick={() => setMirror(!mirror)} aria-label="Mirror" aria-pressed={mirror}>
              <Icon.mirror />
            </button>
            <span className="pl-tools-gap" />
            <button className="pl-tool" onClick={undo} disabled={!canUndo} aria-label="Undo">
              <Icon.undo />
            </button>
            <button className="pl-tool" onClick={clear} aria-label="Clear">
              <Icon.trash />
            </button>
          </div>
          <div className="pl-pots" role="radiogroup" aria-label="Colour">
            {PALETTE.slice(1).map((sw, i) => (
              <button
                key={sw.name}
                className={`pl-pot ${color === i + 1 && tool !== 'erase' ? 'on' : ''}`}
                style={{ background: sw.hex, borderColor: sw.dark }}
                role="radio"
                aria-checked={color === i + 1}
                aria-label={sw.name}
                onClick={() => {
                  unlockAudio();
                  setColor(i + 1);
                  if (tool === 'erase') setTool('pen');
                  sfx.dab(i + 1);
                }}
              />
            ))}
          </div>
          <input
            className="pl-title-in"
            value={title}
            maxLength={TITLE_MAX}
            placeholder="Title (it is revealed when solved)"
            onChange={(e) => {
              setTitle(e.target.value);
              setError(null);
            }}
            aria-label="Title"
          />
          <p className={`pl-status ${error ? 'bad' : check.ok && titleOk ? 'good' : ''}`}>{status}</p>
          <button className="pl-btn pl-btn-primary pl-btn-big" disabled={busy} onClick={() => void submit()}>
            {busy ? 'Building your puzzle…' : 'Make it a puzzle'}
          </button>
        </div>
      </div>
    </div>
  );
};
