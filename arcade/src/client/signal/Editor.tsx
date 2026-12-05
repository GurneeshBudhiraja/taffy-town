import { useMemo, useRef, useState } from 'react';
import { MAX_DEVICES, draftFromPlan, draftProblem, encodeCustom, planFromDraft, type Draft } from '../../shared/signal/custom';
import { ADJ, DEVICE_KINDS, H, PIECE_SETS, PLACE, W, type Plan } from '../../shared/signal/plan';
import { api, goTo, subredditName, username } from '../lib/platform';
import { Icon, Router } from './art';
import { Board } from './Board';
import { sfx } from './sfx';

type Tool = 'floor' | 'wall' | 'gadget';
const TOOL_HELP: Record<Tool, string> = {
  floor: 'Tap or drag squares to add or remove floor.',
  wall: 'Tap the line between two squares: wall, brick, then nothing.',
  gadget: 'Tap a square to add a gadget. Tap again to change it.',
};
const PIECE_LABEL = { big: 'Big', std: 'Router', mini: 'Mini' } as const;
const randomName = () => `The ${ADJ[Math.floor(Math.random() * ADJ.length)]} ${PLACE[Math.floor(Math.random() * PLACE.length)]}`;

/** Draw-your-own-flat editor. A finished flat is published as its own post for others to play. */
export const Editor = ({ base, onClose }: { base: Plan; onClose: () => void }) => {
  const [draft, setDraft] = useState<Draft>(() => ({ ...draftFromPlan(base), name: randomName() }));
  const [tool, setTool] = useState<Tool>('wall');
  const [status, setStatus] = useState<'idle' | 'posting' | 'error'>('idle');
  const [error, setError] = useState('');
  const [postedId, setPostedId] = useState<string | null>(null);
  const boardRef = useRef<SVGSVGElement>(null);
  const paint = useRef<{ value: number } | null>(null);
  const cycles = useRef(new Map<number, number>());

  const plan = useMemo(() => planFromDraft(draft), [draft]);
  const zero = useMemo(() => new Uint8Array(W * H), []);
  const problem = draftProblem(draft);

  const locate = (e: { clientX: number; clientY: number }) => {
    const r = boardRef.current!.getBoundingClientRect();
    const ux = ((e.clientX - r.left) / r.width) * (W * 10 + 4) - 2;
    const uy = ((e.clientY - r.top) / r.height) * (H * 10 + 4) - 2;
    const x = Math.floor(ux / 10);
    const y = Math.floor(uy / 10);
    if (x < 0 || y < 0 || x >= W || y >= H) return null;
    return { cell: y * W + x, x, y, fx: ux / 10 - x, fy: uy / 10 - y };
  };

  const applyFloor = (cell: number, value: number) =>
    setDraft((d) => {
      if ((d.floor[cell] ? 1 : 0) === value) return d;
      const floor = d.floor.slice();
      floor[cell] = value;
      return { ...d, floor, devices: value ? d.devices : d.devices.filter((g) => g.cell !== cell) };
    });

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const hit = locate(e);
    if (!hit) return;
    sfx.tap();
    if (tool === 'floor') {
      const value = draft.floor[hit.cell] ? 0 : 1;
      paint.current = { value };
      applyFloor(hit.cell, value);
      (e.target as Element).setPointerCapture?.(e.pointerId);
      return;
    }
    if (!draft.floor[hit.cell]) return;
    if (tool === 'gadget') {
      setDraft((d) => {
        const i = d.devices.findIndex((g) => g.cell === hit.cell);
        const devices = d.devices.slice();
        if (i < 0) {
          if (devices.length >= MAX_DEVICES) return d;
          cycles.current.set(hit.cell, 0);
          devices.push({ cell: hit.cell, kind: devices.length % DEVICE_KINDS.length });
        } else {
          // Tapping a gadget cycles through the kinds, then removes it.
          const n = (cycles.current.get(hit.cell) ?? 0) + 1;
          if (n >= DEVICE_KINDS.length) {
            cycles.current.delete(hit.cell);
            devices.splice(i, 1);
          } else {
            cycles.current.set(hit.cell, n);
            devices[i] = { cell: hit.cell, kind: (devices[i]!.kind + 1) % DEVICE_KINDS.length };
          }
        }
        return { ...d, devices };
      });
      return;
    }
    // Wall tool: pick the nearest edge of the tapped square.
    const dists = [
      { d: hit.fx, kind: 'e' as const, i: hit.cell - 1, ok: hit.x > 0 },
      { d: 1 - hit.fx, kind: 'e' as const, i: hit.cell, ok: hit.x < W - 1 },
      { d: hit.fy, kind: 's' as const, i: hit.cell - W, ok: hit.y > 0 },
      { d: 1 - hit.fy, kind: 's' as const, i: hit.cell, ok: hit.y < H - 1 },
    ]
      .filter((c) => c.ok)
      .sort((a, b) => a.d - b.d);
    const edge = dists[0];
    if (!edge) return;
    const other = edge.kind === 'e' ? edge.i + 1 : edge.i + W;
    if (!draft.floor[edge.i] || !draft.floor[other]) return;
    setDraft((d) => {
      const key = edge.kind === 'e' ? 'wallE' : 'wallS';
      const arr = d[key].slice();
      arr[edge.i] = ((arr[edge.i] ?? 0) + 1) % 3;
      return { ...d, [key]: arr };
    });
  };

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (tool !== 'floor' || !paint.current) return;
    const hit = locate(e);
    if (hit) applyFloor(hit.cell, paint.current.value);
  };

  const publish = async () => {
    if (problem || status === 'posting') return;
    setStatus('posting');
    try {
      const res = await api<{ ok: boolean; postId?: string; error?: string }>('/api/signal/publish', { custom: encodeCustom(draft, username ?? 'someone') });
      if (res.ok && res.postId) {
        sfx.live();
        setPostedId(res.postId);
        setStatus('idle');
      } else {
        setError(res.error ?? 'Could not post that.');
        setStatus('error');
      }
    } catch {
      setError('Could not post that. Try again.');
      setStatus('error');
    }
  };

  if (postedId) {
    return (
      <div className="fb editor">
        <div className="postedCard">
          <div className="big">Posted!</div>
          <p>
            <b>{plan.name}</b> is now its own post. Anyone in the community can try to wire it up, and you will see how they do.
          </p>
          <button className="primary" onClick={() => goTo(`https://www.reddit.com/r/${subredditName}/comments/${postedId.replace(/^t3_/, '')}`)}>
            Open my flat
          </button>
          <button className="ghostBtn light" onClick={onClose}>
            Back to today
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fb editor">
      <header className="top">
        <div className="titles">
          <div className="eyebrow">Draw your own flat</div>
          <div className="nameRow">
            <input value={draft.name} maxLength={32} aria-label="Flat name" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <button className="icon" aria-label="Random name" onClick={() => (sfx.tap(), setDraft({ ...draft, name: randomName() }))}>
              <Icon name="dice" />
            </button>
          </div>
        </div>
        <button className="icon" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>

      <div className="seg dark" role="tablist">
        {(['floor', 'wall', 'gadget'] as Tool[]).map((t) => (
          <button key={t} role="tab" aria-selected={tool === t} className={tool === t ? 'on' : ''} onClick={() => (sfx.tap(), setTool(t))}>
            {t === 'floor' ? 'Floor' : t === 'wall' ? 'Walls' : 'Gadgets'}
          </button>
        ))}
      </div>
      <div className="fine">{TOOL_HELP[tool]}</div>

      <div className="stage">
        <div className="boardWrap">
          <div className="boardBox" style={{ ['--ratio' as string]: `${W * 10 + 4} / ${H * 10 + 4}` }}>
            <svg className="editGrid" viewBox={`-2 -2 ${W * 10 + 4} ${H * 10 + 4}`}>
              {Array.from({ length: W * H }, (_, i) => (
                <rect key={i} x={(i % W) * 10 + 0.4} y={Math.floor(i / W) * 10 + 0.4} width="9.2" height="9.2" rx="1.6" />
              ))}
            </svg>
            <Board ref={boardRef} plan={plan} bars={zero} placement={plan.pieces.map(() => -1)} />
            <svg className="editCatch" viewBox={`-2 -2 ${W * 10 + 4} ${H * 10 + 4}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (paint.current = null)} onPointerCancel={() => (paint.current = null)} />
          </div>
        </div>

        <footer className="dock">
          <button className="kit" onClick={() => (sfx.tap(), setDraft({ ...draft, pieceSet: (draft.pieceSet + 1) % PIECE_SETS.length }))} aria-label="Change the router kit">
            <span className="kitLabel">Kit</span>
            {plan.pieces.map((p, k) => (
              <span key={k} className="kitPiece">
                <svg viewBox="0 0 10 10">
                  <Router kind={p.kind} />
                </svg>
                {PIECE_LABEL[p.kind]} · {p.power}
              </span>
            ))}
            <span className="kitSwap">swap ↻</span>
          </button>
          <div className="row wide">
            <button
              className="ghostBtn light"
              onClick={() =>
                setDraft({ ...draft, floor: new Array(W * H).fill(1), wallE: new Array(W * H).fill(0), wallS: new Array(W * H).fill(0), devices: [] })
              }
            >
              Clear
            </button>
            <button className="go" disabled={!!problem || status === 'posting' || !username} onClick={publish}>
              {status === 'posting' ? 'Posting…' : 'Post my flat'}
            </button>
          </div>
          <div className={`fine ${status === 'error' ? 'bad' : ''}`}>
            {status === 'error' ? error : !username ? 'Log in to Reddit to post a flat.' : (problem ?? 'Looks good. Posting makes it a new post for everyone to play.')}
          </div>
        </footer>
      </div>
    </div>
  );
};
