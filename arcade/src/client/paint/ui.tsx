// Small shared pieces: pixel lettering, pixel-art thumbnails, stars, icons.
import { useEffect, useRef, type ReactNode } from 'react';
import { PALETTE } from '../../shared/paint/palette';
import { N, decodeCells } from '../../shared/paint/sim';
import { layoutPixelText } from './pixelfont';

export const PixelText = ({ text, px = 3, color = 'currentColor', className }: { text: string; px?: number; color?: string; className?: string }) => {
  const r = layoutPixelText(text);
  return (
    <svg className={className} width={r.width * px} height={5 * px} viewBox={`0 0 ${r.width} 5`} shapeRendering="crispEdges" role="img" aria-label={text}>
      {r.rects.map((p, i) => (
        <rect key={i} x={p.x} y={p.y} width={1.03} height={1.03} fill={color} />
      ))}
    </svg>
  );
};

/** A drawing. `dots` shows it the way an unsolved puzzle looks: a dot per square. */
export const Art = ({ cells, dots = false, className }: { cells: string; dots?: boolean; className?: string }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const data = decodeCells(cells);
    if (!cv || !data) return;
    const u = dots ? 10 : 1;
    cv.width = N * u;
    cv.height = N * u;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = PALETTE[0]!.hex;
    ctx.fillRect(0, 0, N * u, N * u);
    for (let i = 0; i < data.length; i++) {
      const c = data[i]!;
      if (!c) continue;
      const x = (i % N) * u;
      const y = Math.floor(i / N) * u;
      ctx.fillStyle = PALETTE[c]!.hex;
      if (dots) {
        ctx.beginPath();
        ctx.arc(x + u / 2, y + u / 2, u * 0.26, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(x, y, 1, 1);
    }
  }, [cells, dots]);
  return <canvas ref={ref} className={`pl-art ${dots ? 'pl-art-dots' : ''} ${className ?? ''}`} width={N} height={N} />;
};

export const Star = ({ on, size = 28, delay }: { on: boolean; size?: number; delay?: number }) => (
  <svg
    className={`pl-star ${on ? 'on' : ''} ${delay !== undefined && on ? 'pop' : ''}`}
    style={delay !== undefined ? { animationDelay: `${delay}ms` } : undefined}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path d="M12 1.8l3 6.3 6.9.9-5 4.8 1.3 6.9L12 17.4 5.8 20.7l1.3-6.9-5-4.8 6.9-.9z" strokeLinejoin="round" strokeWidth="2" />
  </svg>
);

export const Stars = ({ n, size, animate }: { n: number; size?: number; animate?: boolean }) => (
  <span className="pl-stars" role="img" aria-label={`${n} of 3 stars`}>
    {[0, 1, 2].map((i) => (
      <Star key={i} on={i < n} size={size} delay={animate ? 350 + i * 260 : undefined} />
    ))}
  </span>
);

const Svg = ({ children, size = 22 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const Icon = {
  undo: () => (
    <Svg>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10a6 6 0 010 12h-3" />
    </Svg>
  ),
  restart: () => (
    <Svg>
      <path d="M20 12a8 8 0 11-2.6-5.9" />
      <path d="M20 4v5h-5" />
    </Svg>
  ),
  back: () => (
    <Svg>
      <path d="M14 5l-7 7 7 7" />
    </Svg>
  ),
  help: () => (
    <Svg>
      <path d="M9 9a3 3 0 115 2.2c-1 .8-2 1.4-2 2.8" />
      <path d="M12 18h.01" />
    </Svg>
  ),
  soundOn: () => (
    <Svg>
      <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
      <path d="M17 8.5a5 5 0 010 7" />
    </Svg>
  ),
  soundOff: () => (
    <Svg>
      <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
      <path d="M17 9.5l4 5M21 9.5l-4 5" />
    </Svg>
  ),
  heart: ({ filled }: { filled: boolean }) => (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20.5S3.5 15 3.5 9.2A4.7 4.7 0 0112 6.6a4.7 4.7 0 018.5 2.6C20.5 15 12 20.5 12 20.5z"
        fill={filled ? '#ff5d8f' : 'none'}
        stroke={filled ? '#b3204e' : 'currentColor'}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  ),
  flag: () => (
    <Svg size={16}>
      <path d="M5 21V4" />
      <path d="M5 4h12l-2.5 4L17 12H5" />
    </Svg>
  ),
  pencil: () => (
    <Svg>
      <path d="M4 20l1-4L16 5l3 3L8 19z" />
      <path d="M14 7l3 3" />
    </Svg>
  ),
  bucket: () => (
    <Svg>
      <path d="M5 11l7-7 7 7-6 6a2 2 0 01-2.8 0L5 11z" />
      <path d="M20 16c1 1.4 1.5 2.3 1.5 3a1.5 1.5 0 01-3 0c0-.7.5-1.6 1.5-3z" fill="currentColor" />
    </Svg>
  ),
  mirror: () => (
    <Svg>
      <path d="M12 3v18" strokeDasharray="2.5 3" />
      <path d="M8 8l-4 4 4 4zM16 8l4 4-4 4z" fill="currentColor" />
    </Svg>
  ),
  trash: () => (
    <Svg>
      <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />
    </Svg>
  ),
  eraser: () => (
    <Svg>
      <path d="M4 16l9-9 6 6-6 6H8z" />
      <path d="M10 10l6 6" />
    </Svg>
  ),
};

export const fmtTime = (ms: number): string => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
