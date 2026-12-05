import { useEffect, type ReactNode } from 'react';
import { sfx } from './sfx';

export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

type IconProps = { size?: number };
const svgProps = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true });

export const IconSound = ({ size = 20, off = false }: IconProps & { off?: boolean }) => (
  <svg {...svgProps(size)}>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
    {off ? <path d="M16 9.5l5 5m0-5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />}
  </svg>
);

export const IconHelp = ({ size = 20 }: IconProps) => (
  <svg {...svgProps(size)}>
    <path d="M8.5 9a3.5 3.5 0 1 1 5.6 2.8c-1.2.9-2.1 1.5-2.1 3.2" />
    <circle cx="12" cy="19" r="0.6" fill="currentColor" />
  </svg>
);

export const IconFlag = ({ size = 16 }: IconProps) => (
  <svg {...svgProps(size)}>
    <path d="M6 21V4" />
    <path d="M6 5c4-2.5 6 2.5 11 0v8c-5 2.5-7-2.5-11 0z" fill="currentColor" />
  </svg>
);

export const IconFlame = ({ size = 16 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2 1-4 2-5 0 2 1 3 2 3 0-4 1-7 2-10z" fill="#ff9a3d" stroke="#17102e" strokeWidth="2" strokeLinejoin="round" />
    <path d="M12 12c.6 2 2.6 3 2.6 5a2.6 2.6 0 0 1-5.2 0c0-2 1.6-3 2.6-5z" fill="#ffcb3d" />
  </svg>
);

export const IconClose = ({ size = 20 }: IconProps) => (
  <svg {...svgProps(size)}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const IconCheck = ({ size = 14 }: IconProps) => (
  <svg {...svgProps(size)} strokeWidth={3.6}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

type BtnProps = {
  children: ReactNode;
  onClick: () => void;
  kind?: 'go' | 'danger' | 'ghost' | 'plain';
  disabled?: boolean;
  busy?: boolean;
  className?: string;
};

/** The chunky press-me button. Plays a tap sound; `busy` shows a wobble and blocks taps. */
export const Btn = ({ children, onClick, kind = 'go', disabled = false, busy = false, className = '' }: BtnProps) => (
  <button
    type="button"
    className={`btn btn-${kind} ${busy ? 'is-busy' : ''} ${className}`}
    disabled={disabled || busy}
    onClick={() => {
      sfx.tap();
      onClick();
    }}
  >
    {children}
  </button>
);

/** Bottom sheet on phones, centred card on wide screens. Closes on backdrop tap or Escape. */
export const Sheet = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="sheet-wrap" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="iconbtn iconbtn-dark" onClick={onClose} aria-label="Close">
            <IconClose />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

/** Confetti burst, pure CSS. Rendered once when the player catches the bluffer. */
export const Confetti = () => {
  const colors = ['#ffcb3d', '#ff5d4d', '#37d6a0', '#58c7ff', '#ff8cc6', '#fff6e0'];
  const bits = Array.from({ length: 36 }, (_, i) => i);
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: colors[i % colors.length],
            animationDelay: `${(i % 9) * 45}ms`,
            animationDuration: `${1100 + ((i * 53) % 900)}ms`,
            transform: `rotate(${(i * 47) % 360}deg)`,
            borderRadius: i % 3 === 0 ? '50%' : '2px',
          }}
        />
      ))}
    </div>
  );
};
