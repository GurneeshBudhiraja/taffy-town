// "More to play": community drawings first, then our own sketchbook. Unsolved drawings are
// shown as dots (the way their puzzle starts), solved ones in full colour.
import { useEffect, useState } from 'react';
import type { CommunityResp, Tile } from '../../shared/paint/api';
import { api } from '../lib/platform';
import { sfx, unlockAudio } from './audio';
import { Art, Icon, PixelText, Stars } from './ui';

type Props = { onPlay: (id: string) => void; onDraw: () => void; onBack: () => void };

const TileCard = ({ t, onPlay }: { t: Tile; onPlay: (id: string) => void }) => (
  <button
    className={`pl-tile ${t.myStars ? 'solved' : ''}`}
    onClick={() => {
      unlockAudio();
      sfx.ui();
      onPlay(t.id);
    }}
  >
    <Art cells={t.cells} dots={!t.myStars && !t.mine} />
    <span className="pl-tile-title">{t.title}</span>
    <span className="pl-tile-by">{t.artist ? `u/${t.artist}` : 'house'}</span>
    <span className="pl-tile-meta">
      {t.myStars ? <Stars n={t.myStars} size={13} /> : <span className="pl-tile-play">Play</span>}
      {t.likes > 0 ? (
        <span className="pl-tile-likes">
          ♥ {t.likes}
        </span>
      ) : null}
    </span>
  </button>
);

const Section = ({ title, note, tiles, onPlay }: { title: string; note?: string; tiles: Tile[]; onPlay: (id: string) => void }) =>
  tiles.length === 0 ? null : (
    <section className="pl-section">
      <h2>
        <PixelText text={title} px={2.4} />
        {note ? <span className="pl-dim pl-small">{note}</span> : null}
      </h2>
      <div className="pl-grid">
        {tiles.map((t) => (
          <TileCard key={t.id} t={t} onPlay={onPlay} />
        ))}
      </div>
    </section>
  );

export const Gallery = ({ onPlay, onDraw, onBack }: Props) => {
  const [data, setData] = useState<CommunityResp | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    api<CommunityResp>('/api/paint/community')
      .then((d) => {
        if (live) setData(d);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, []);

  const empty = data !== null && data.fresh.length === 0 && data.top.length === 0;
  return (
    <div className="pl-page">
      <header className="pl-top">
        <button className="pl-icon-btn" onClick={onBack} aria-label="Back">
          <Icon.back />
        </button>
        <div className="pl-brand">
          <PixelText text="MORE DRAWINGS" px={2.5} />
          <div className="pl-sub">Every one is a puzzle someone drew</div>
        </div>
      </header>
      <div className="pl-scroll">
        {failed ? <p className="pl-note">Could not load the gallery. Try again in a moment.</p> : null}
        {data === null && !failed ? <p className="pl-note">Unrolling the paper…</p> : null}
        {data ? (
          <>
            <Section title="YOUR DRAWINGS" tiles={data.mine} onPlay={onPlay} />
            <Section title="MOST LIKED" tiles={data.top} onPlay={onPlay} />
            <Section title="FRESH FROM REDDITORS" tiles={data.fresh} onPlay={onPlay} />
            {empty ? (
              <section className="pl-section pl-invite">
                <h2>
                  <PixelText text="FROM REDDITORS" px={2.4} />
                </h2>
                <div className="pl-invite-card">
                  <p>
                    <b>This wall is waiting for its first drawing.</b> Draw a little picture and it becomes a puzzle everyone here can play.
                  </p>
                  <button className="pl-btn pl-btn-primary" onClick={onDraw}>
                    <Icon.pencil /> Draw the first one
                  </button>
                </div>
              </section>
            ) : null}
            <Section title="HOUSE SKETCHBOOK" note="by the people who made the game" tiles={data.house} onPlay={onPlay} />
            {!empty ? (
              <div className="pl-center">
                <button className="pl-btn pl-btn-primary" onClick={onDraw}>
                  <Icon.pencil /> Draw your own
                </button>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
};
