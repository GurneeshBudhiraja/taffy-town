// The one end screen: the finished picture, who drew it, how you did, what everyone else did,
// and the next step (draw your own).
import { useEffect, useState } from 'react';
import { msToNextDay } from '../../shared/core';
import type { LikeResp, SimpleResp, StateResp } from '../../shared/paint/api';
import { commentText } from '../../shared/paint/text';
import { api, toast } from '../lib/platform';
import { sfx, unlockAudio } from './audio';
import { Art, Icon, PixelText, Stars, fmtTime } from './ui';

type Props = {
  data: StateResp;
  fresh: boolean; // just solved now (animate the stars)
  saved: boolean; // false if the server could not record it
  isHome: boolean; // this is the post's own puzzle
  onDraw: () => void;
  onGallery: () => void;
  onReplay: () => void;
  onHome: () => void;
  onLiked: (liked: boolean, likes: number) => void;
  onReported: () => void;
};

const countdown = (): string => {
  const ms = msToNextDay();
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

export const End = ({ data, fresh, saved, isHome, onDraw, onGallery, onReplay, onHome, onLiked, onReported }: Props) => {
  const { puzzle, result, stats, me } = data;
  const [confirming, setConfirming] = useState(false);
  const [commented, setCommented] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reportAsk, setReportAsk] = useState(false);
  const [next, setNext] = useState(countdown());

  useEffect(() => {
    const id = setInterval(() => setNext(countdown()), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!fresh || !result) return;
    const timers = Array.from({ length: result.stars }, (_, i) => setTimeout(() => sfx.star(i), 380 + i * 260));
    return () => timers.forEach(clearTimeout);
  }, [fresh, result]);

  if (!result) return null;
  const over = result.sends - result.par;
  const others = Math.max(0, stats.solves - (me.name && saved ? 1 : 0));
  const three = stats.solves > 0 ? Math.round((stats.stars[2] / stats.solves) * 100) : 0;

  const like = async () => {
    unlockAudio();
    if (!me.name) {
      toast('Log in to Reddit to like drawings');
      return;
    }
    const want = !data.liked;
    onLiked(want, Math.max(0, stats.likes + (want ? 1 : -1)));
    sfx.dab(want ? 9 : 2);
    try {
      const r = await api<LikeResp>('/api/paint/like', { id: puzzle.id, on: want });
      onLiked(r.liked, r.likes);
    } catch {
      onLiked(!want, stats.likes);
    }
  };

  const comment = async () => {
    setBusy(true);
    try {
      const r = await api<SimpleResp>('/api/paint/comment', { key: puzzle.key, day: puzzle.day });
      if (r.ok) {
        setCommented(true);
        toast('Comment posted');
      }
    } catch {
      toast('Could not post the comment');
    }
    setBusy(false);
    setConfirming(false);
  };

  const report = async () => {
    setReportAsk(false);
    try {
      await api<SimpleResp>('/api/paint/report', { id: puzzle.id });
      toast('Thanks. That drawing is hidden for you now.');
      onReported();
    } catch {
      toast('Could not send the report');
    }
  };

  const headline = result.stars === 3 ? (over < 0 ? 'BETTER THAN OUR BEST!' : 'PERFECT LINE!') : result.stars === 2 ? 'NICELY DONE!' : 'FINISHED!';

  return (
    <div className="pl-end">
      <div className="pl-end-inner">
        <div className="pl-end-head">
          <PixelText text={headline} px={3.2} />
        </div>

        <div className={`pl-frame ${fresh ? 'drop' : ''}`}>
          <span className="pl-tape pl-tape-l" />
          <span className="pl-tape pl-tape-r" />
          <Art cells={puzzle.cells} className="pl-frame-art" />
          <div className="pl-frame-cap">
            <div className="pl-frame-title">“{puzzle.title}”</div>
            <div className="pl-frame-by">{puzzle.artist ? `drawn by u/${puzzle.artist}` : 'a house drawing'}</div>
          </div>
          <button className={`pl-heart ${data.liked ? 'on' : ''}`} onClick={() => void like()} aria-pressed={data.liked} aria-label="Like this drawing">
            <Icon.heart filled={data.liked} />
            <span>{stats.likes}</span>
          </button>
        </div>

        <div className="pl-result">
          <Stars n={result.stars} size={40} animate={fresh} />
          <div className="pl-result-line">
            <b>{result.sends}</b> sends
            {over > 0 ? <span className="pl-dim"> · best line {result.par}</span> : <span className="pl-dim"> · that is the best line</span>}
            <span className="pl-dim">
              {' '}
              · {result.undos === 0 ? 'no undos' : `${result.undos} undo${result.undos === 1 ? '' : 's'}`}
              {result.ms > 0 ? ` · ${fmtTime(result.ms)}` : ''}
            </span>
          </div>
        </div>

        <div className="pl-chips">
          {me.name && puzzle.kind === 'daily' && me.streak > 0 ? (
            <div className="pl-chip pl-chip-hot">
              <b>{me.streak}</b> day streak
            </div>
          ) : null}
          {others === 0 ? (
            <div className="pl-chip">{me.name ? 'You are the first to finish this one' : 'Finished!'}</div>
          ) : (
            <>
              <div className="pl-chip">
                <b>{stats.solves}</b> finished it
              </div>
              <div className="pl-chip">
                <b>{three}%</b> got 3 stars
              </div>
              {stats.beat !== null ? (
                <div className="pl-chip">
                  fewer sends than <b>{stats.beat}%</b>
                </div>
              ) : null}
            </>
          )}
          {!me.name ? <div className="pl-chip pl-chip-quiet">Log in to Reddit to keep a streak</div> : null}
          {!saved && me.name ? <div className="pl-chip pl-chip-quiet">Could not save this result</div> : null}
        </div>

        <div className="pl-next">
          <button className="pl-btn pl-btn-primary pl-btn-big" onClick={onDraw}>
            <Icon.pencil /> Draw your own puzzle
          </button>
          <div className="pl-next-row">
            <button className="pl-btn pl-btn-cream" onClick={onGallery}>
              More drawings
            </button>
            {isHome ? null : (
              <button className="pl-btn pl-btn-cream" onClick={onHome}>
                Back to today
              </button>
            )}
            {result.stars < 3 ? (
              <button className="pl-btn pl-btn-cream" onClick={onReplay}>
                Go for 3 stars
              </button>
            ) : null}
          </div>
          <div className="pl-links">
            {me.name && saved && isHome ? (
              commented ? (
                <span className="pl-dim">Comment posted</span>
              ) : (
                <button className="pl-link" onClick={() => setConfirming(true)}>
                  Comment my result
                </button>
              )
            ) : null}
            {puzzle.kind === 'daily' ? <span className="pl-dim">Next drawing in {next}</span> : null}
            {puzzle.artist && !puzzle.mine ? (
              <button className="pl-link pl-link-quiet" onClick={() => (me.name ? setReportAsk(true) : toast('Log in to Reddit to report a drawing'))}>
                <Icon.flag /> Report
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {confirming ? (
        <div className="pl-modal" onClick={() => setConfirming(false)}>
          <div className="pl-sheet" onClick={(e) => e.stopPropagation()}>
            <PixelText text="POST THIS COMMENT?" px={2.6} />
            <p className="pl-quote">{commentText(puzzle, result)}</p>
            <p className="pl-dim pl-small">It is posted on this post, as you. Nothing is ever posted without this button.</p>
            <div className="pl-next-row">
              <button className="pl-btn pl-btn-cream" onClick={() => setConfirming(false)}>
                Cancel
              </button>
              <button className="pl-btn pl-btn-primary" disabled={busy} onClick={() => void comment()}>
                Post comment
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {reportAsk ? (
        <div className="pl-modal" onClick={() => setReportAsk(false)}>
          <div className="pl-sheet" onClick={(e) => e.stopPropagation()}>
            <PixelText text="REPORT THIS DRAWING?" px={2.6} />
            <p>Use this for drawings or titles that break the rules. It is hidden for you straight away, and for everyone after a few reports.</p>
            <div className="pl-next-row">
              <button className="pl-btn pl-btn-cream" onClick={() => setReportAsk(false)}>
                Cancel
              </button>
              <button className="pl-btn pl-btn-danger" onClick={() => void report()}>
                Report
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
