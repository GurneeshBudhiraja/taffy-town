import { INK, disguisePaths, lookFor } from './blobParts';

export type Mood = 'idle' | 'curious' | 'nervous' | 'happy' | 'busted' | 'smug';

type Props = {
  seed: string;
  /** Overrides the seed's colour (the line-up gives every clue-giver a different one). */
  color?: string;
  mood?: Mood;
  /** Fake glasses, nose and moustache. `drop` makes them fall onto the face. */
  disguise?: boolean;
  drop?: boolean;
  hands?: boolean;
  className?: string;
};

/** A clue-giver peeking over whatever is below it. Purely decorative. */
export const Blob = ({ seed, color: tint, mood = 'idle', disguise = false, drop = false, hands = true, className = '' }: Props) => {
  const look = lookFor(seed);
  const { shape, topper } = look;
  const color = tint ?? look.color;
  const y = shape.eyeY;
  const dx = shape.eyeDx;
  const d = disguisePaths(y, dx);
  const happy = mood === 'happy';
  const mouthY = y + 19;

  return (
    <svg className={`blob blob-${mood} ${className}`} viewBox="0 0 120 104" aria-hidden="true">
      <g className="blob-body">
        {topper === 'tuft' && <path d={`M56 ${shape.top + 2}c-8-12-2-20 4-20-2 8 2 10 8 8-2 6-6 10-6 14`} fill={color} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />}
        {topper === 'antenna' && (
          <>
            <path d={`M60 ${shape.top + 2}v-12`} stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
            <circle className="blob-bobble" cx="60" cy={shape.top - 13} r="5.5" fill="#fff6e0" stroke={INK} strokeWidth="3.5" />
          </>
        )}
        {topper === 'sprout' && (
          <path d={`M60 ${shape.top + 2}v-8m0 0c-2-8-12-9-14-4 4 5 10 6 14 4zm0 0c2-8 12-9 14-4-4 5-10 6-14 4z`} fill="#37d6a0" stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        )}
        <path d={shape.body} fill={color} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <path d={shape.body} fill="url(#blobShine)" opacity="0.35" />

        {(happy || mood === 'busted') && (
          <>
            <ellipse cx={60 - dx - 12} cy={y + 12} rx="6" ry="4" fill="#ff4f7b" opacity="0.5" />
            <ellipse cx={60 + dx + 12} cy={y + 12} rx="6" ry="4" fill="#ff4f7b" opacity="0.5" />
          </>
        )}

        {happy ? (
          <g fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round">
            <path d={`M${60 - dx - 8} ${y + 2}q8 -11 16 0`} />
            <path d={`M${60 + dx - 8} ${y + 2}q8 -11 16 0`} />
          </g>
        ) : (
          <g className="blob-eyes">
            <circle cx={60 - dx} cy={y} r={mood === 'busted' ? 11.5 : 10} fill="#fff" stroke={INK} strokeWidth="3" />
            <circle cx={60 + dx} cy={y} r={mood === 'busted' ? 11.5 : 10} fill="#fff" stroke={INK} strokeWidth="3" />
            <g className="blob-pupils">
              <circle cx={60 - dx} cy={y} r={mood === 'busted' ? 3 : 4.6} fill={INK} />
              <circle cx={60 + dx} cy={y} r={mood === 'busted' ? 3 : 4.6} fill={INK} />
            </g>
          </g>
        )}

        {!disguise && (
          <g fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round">
            {mood === 'idle' && <path d={`M53 ${mouthY}q7 5 14 0`} />}
            {mood === 'curious' && <ellipse cx="60" cy={mouthY + 1} rx="4" ry="4.5" fill={INK} />}
            {mood === 'nervous' && <path d={`M49 ${mouthY + 1}q3.5 -5 7 0t7 0 7 0`} />}
            {happy && <path d={`M48 ${mouthY - 2}q12 13 24 0z`} fill="#fff6e0" strokeLinejoin="round" />}
            {mood === 'busted' && <ellipse cx="60" cy={mouthY + 2} rx="5" ry="6.5" fill={INK} />}
            {mood === 'smug' && <path d={`M51 ${mouthY}q11 7 19 -4`} />}
          </g>
        )}

        {mood === 'nervous' && (
          <path className="blob-sweat" d={`M${60 + dx + 22} ${y - 16}c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13z`} fill="#bfeaff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        )}

        {disguise && (
          <g className={drop ? 'blob-disguise blob-disguise-drop' : 'blob-disguise'}>
            <path d={d.brows} fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <circle {...d.lensL} fill="rgba(255,255,255,0.22)" stroke={INK} strokeWidth="4.5" />
            <circle {...d.lensR} fill="rgba(255,255,255,0.22)" stroke={INK} strokeWidth="4.5" />
            <path d={d.bridge} fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
            <ellipse {...d.nose} fill="#ffb38a" stroke={INK} strokeWidth="3" />
            <path d={d.tache} fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          </g>
        )}
      </g>

      {hands && (
        <g className="blob-hands" fill={color} stroke={INK} strokeWidth="3.5">
          <rect x="18" y="90" width="22" height="20" rx="9" />
          <rect x="80" y="90" width="22" height="20" rx="9" />
        </g>
      )}
    </svg>
  );
};

/** One shared gradient for every blob on the page. Render once near the root. */
export const BlobDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs>
      <linearGradient id="blobShine" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
        <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </defs>
  </svg>
);
