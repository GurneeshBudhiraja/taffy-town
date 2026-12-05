import { forwardRef, useMemo } from 'react';
import type { Plan } from '../../shared/signal/plan';
import { BAR_COLORS, Gadget, Router } from './art';

export type BoardProps = {
  plan: Plan;
  bars: Uint8Array;
  /** placement[k] = cell or -1 */
  placement: number[];
  /** Piece being dragged/hovered over a cell (drawn as a ghost). */
  ghost?: { k: number; cell: number; ok: boolean } | null;
  selected?: number | null;
  hidePiece?: number | null;
  gold?: boolean;
  /** cell -> count, drawn as crowd dots. */
  heat?: Record<string, number> | null;
  /** Gadgets that just reached full bars (for a little hop). */
  pulse?: Set<number>;
  live?: boolean;
  /** Cell the signal should ripple out from (the piece that was just placed). */
  waveFrom?: number | null;
  onPointerDown?: (e: React.PointerEvent<SVGSVGElement>) => void;
};

const HEAT_OPACITY = [0, 0.4, 0.52, 0.8];

export const Board = forwardRef<SVGSVGElement, BoardProps>(function Board({ plan, bars, placement, ghost, selected, hidePiece, gold, heat, pulse, live, waveFrom, onPointerDown }, ref) {
  const { w, h, floor, wallE, wallS, roomOf, rooms } = plan;
  const n = w * h;

  const geometry = useMemo(() => {
    const outline: string[] = [];
    const inner: { d: string; s: number }[] = [];
    const doorArcs: string[] = [];
    for (let i = 0; i < n; i++) {
      if (!floor[i]) continue;
      const x = (i % w) * 10;
      const y = Math.floor(i / w) * 10;
      const cx = i % w;
      const cy = Math.floor(i / w);
      if (cy === 0 || !floor[i - w]) outline.push(`M${x} ${y} h10`);
      if (cy === h - 1 || !floor[i + w]) outline.push(`M${x} ${y + 10} h10`);
      if (cx === 0 || !floor[i - 1]) outline.push(`M${x} ${y} v10`);
      if (cx === w - 1 || !floor[i + 1]) outline.push(`M${x + 10} ${y} v10`);
      if (wallE[i]) inner.push({ d: `M${x + 10} ${y} v10`, s: wallE[i]! });
      if (wallS[i]) inner.push({ d: `M${x} ${y + 10} h10`, s: wallS[i]! });
    }
    for (const key of plan.doors) {
      const i = Number(key.slice(2));
      const x = (i % w) * 10;
      const y = Math.floor(i / w) * 10;
      if (key[0] === 'e') doorArcs.push(`M${x + 10} ${y + 1.2} a7.6 7.6 0 0 1 -7.6 7.6`);
      else doorArcs.push(`M${x + 1.2} ${y + 10} a7.6 7.6 0 0 0 7.6 -7.6`);
    }
    const devCells = new Set(plan.devices.map((d) => d.cell));
    const labels = rooms
      .filter((r) => r.name && r.cells.length >= 4)
      .map((r) => {
        // Put the name on the first row of the room that has no gadget in the way.
        const rows = new Map<number, number[]>();
        r.cells.forEach((c) => {
          const y = Math.floor(c / w);
          (rows.get(y) ?? rows.set(y, []).get(y)!).push(c % w);
        });
        const ordered = [...rows.entries()].sort((a, b) => a[0] - b[0]);
        const pick = ordered.find(([y, xs]) => xs.length >= 2 && xs.every((x) => !devCells.has(y * w + x))) ?? ordered[0]!;
        const xs = pick[1];
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        return { name: r.name, x: ((minX + maxX + 1) / 2) * 10, y: pick[0] * 10 + 3.7, narrow: maxX - minX < 2 || r.name.length > 8 };
      });
    return { outline: outline.join(' '), inner, doorArcs, labels };
  }, [plan]);

  const deviceCells = useMemo(() => new Set(plan.devices.map((d) => d.cell)), [plan]);
  const maxHeat = heat ? Math.max(1, ...Object.values(heat)) : 1;

  return (
    <svg ref={ref} className={`board ${live ? 'live' : ''}`} viewBox={`-2 -2 ${w * 10 + 4} ${h * 10 + 4}`} style={{ aspectRatio: `${w * 10 + 4} / ${h * 10 + 4}` }} onPointerDown={onPointerDown}>
      <defs>
        <filter id="glow" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <clipPath id="floorclip">
          {floor.map((f, i) => (f ? <rect key={i} x={(i % w) * 10} y={Math.floor(i / w) * 10} width="10.05" height="10.05" /> : null))}
        </clipPath>
        <pattern id="hatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1" height="3" fill="rgba(255,255,255,.13)" />
        </pattern>
        <pattern id="brick" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="2.4" height="2.4" fill="#d9663a" />
          <rect width="1.2" height="2.4" fill="#f08a52" />
        </pattern>
      </defs>

      {/* floor */}
      <g>
        {floor.map((f, i) =>
          f ? <rect key={i} x={(i % w) * 10} y={Math.floor(i / w) * 10} width="10.05" height="10.05" className={`floor r${(roomOf[i] ?? 0) % 4}`} /> : null
        )}
      </g>

      {/* signal glow */}
      <g clipPath="url(#floorclip)">
        <g filter="url(#glow)">
          {floor.map((f, i) => {
            const b = bars[i] ?? 0;
            return f ? (
              <rect key={i} x={(i % w) * 10} y={Math.floor(i / w) * 10} width="10" height="10" className="heat" fill={BAR_COLORS[b]} opacity={HEAT_OPACITY[b]} style={waveFrom != null && waveFrom >= 0 ? { transitionDelay: `${(Math.abs((i % w) - (waveFrom % w)) + Math.abs(Math.floor(i / w) - Math.floor(waveFrom / w))) * 26}ms` } : undefined} />
            ) : null;
          })}
        </g>
      </g>

      {/* rooms where routers are not allowed */}
      {plan.blocked.length > 0 && (
        <g className="noGo">
          {plan.blocked.map((i) => (
            <rect key={i} x={(i % w) * 10} y={Math.floor(i / w) * 10} width="10.05" height="10.05" fill="url(#hatch)" />
          ))}
        </g>
      )}

      {/* faint tile grid */}
      <g className="tiles">
        {floor.map((f, i) => (f && !deviceCells.has(i) ? <circle key={i} cx={(i % w) * 10 + 5} cy={Math.floor(i / w) * 10 + 5} r="0.45" /> : null))}
      </g>

      {/* room names */}
      <g className="labels">
        {geometry.labels.map((l, i) => (
          <text key={i} x={l.x} y={l.y} textAnchor="middle" fontSize={l.narrow ? 2.1 : 2.5}>
            {l.name.toUpperCase()}
          </text>
        ))}
      </g>

      {/* doors and walls */}
      <g fill="none" strokeLinecap="round">
        {geometry.doorArcs.map((d, i) => (
          <path key={i} d={d} className="door" />
        ))}
        {geometry.inner.map((s, i) => (s.s === 2 ? <path key={i} d={s.d} stroke="url(#brick)" strokeWidth="3.4" strokeLinecap="butt" /> : <path key={i} d={s.d} className="wall" />))}
        <path d={geometry.outline} className="outline" />
      </g>

      {/* where the crowd put theirs */}
      {heat && (
        <g className="crowd">
          {Object.entries(heat).map(([cell, count]) => {
            const c = Number(cell);
            const r = 1.4 + 3.1 * Math.sqrt(count / maxHeat);
            return <circle key={cell} cx={(c % w) * 10 + 5} cy={Math.floor(c / w) * 10 + 5} r={r} />;
          })}
        </g>
      )}

      {/* gadgets */}
      {plan.devices.map((d, i) => (
        <g key={i} transform={`translate(${(d.cell % w) * 10} ${Math.floor(d.cell / w) * 10})`}>
          <Gadget kind={d.kind} bars={bars[d.cell] ?? 0} pulse={pulse?.has(d.cell) ?? false} />
        </g>
      ))}

      {/* placed transmitters */}
      {placement.map((cell, k) => {
        if (cell < 0 || k === hidePiece) return null;
        const x = (cell % w) * 10;
        const y = Math.floor(cell / w) * 10;
        return (
          <g key={k} transform={`translate(${x} ${y})`} className={`piece ${selected === k ? 'selected' : ''}`}>
            <circle cx="5" cy="5" r="4.6" className="ring" style={{ animationDelay: `${k * -0.7}s` }} />
            <circle cx="5" cy="5" r="4.6" className="ring" style={{ animationDelay: `${k * -0.7 - 1.1}s` }} />
            <g className="drop">
              <Router kind={plan.pieces[k]!.kind} gold={gold ?? false} />
            </g>
          </g>
        );
      })}

      {ghost && ghost.cell >= 0 && (
        <g transform={`translate(${(ghost.cell % w) * 10} ${Math.floor(ghost.cell / w) * 10})`} className={`ghost ${ghost.ok ? '' : 'bad'}`}>
          <rect x="0.6" y="0.6" width="8.8" height="8.8" rx="2.2" />
          {ghost.ok && <Router kind={plan.pieces[ghost.k]!.kind} ghost />}
        </g>
      )}
    </svg>
  );
});
