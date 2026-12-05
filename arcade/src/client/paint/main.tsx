import './paint.css';
import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Result, SolveResp, StateResp } from '../../shared/paint/api';
import { api } from '../lib/platform';
import { Editor } from './Editor';
import { End } from './End';
import { Gallery } from './Gallery';
import { Play } from './Play';
import { PixelText } from './ui';

type View = 'play' | 'end' | 'gallery' | 'draw';

const App = () => {
  const [data, setData] = useState<StateResp | null>(null);
  const [homeKey, setHomeKey] = useState<string | null>(null);
  const [view, setView] = useState<View>('play');
  const [fresh, setFresh] = useState(false);
  const [saved, setSaved] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const open = useCallback(async (id?: string) => {
    setLoading(true);
    setFailed(false);
    try {
      const d = await api<StateResp>(`/api/paint/state${id ? `?id=${encodeURIComponent(id)}` : ''}`);
      setData(d);
      if (!id) setHomeKey(d.puzzle.key);
      setFresh(false);
      setSaved(true);
      setAttempt((n) => n + 1);
      setView(d.result ? 'end' : 'play');
    } catch (e) {
      console.error('paint: could not load', e);
      setFailed(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void open();
  }, [open]);

  const onSolved = (resp: SolveResp | null, local: Result) => {
    if (!data) return;
    if (resp && resp.ok) {
      // Show this run's numbers, but keep the stored best if this was a worse replay.
      setData({ ...data, result: resp.improved || !data.me.name ? resp.result : { ...resp.result }, stats: resp.stats, me: resp.me });
      setSaved(true);
    } else {
      setData({ ...data, result: local });
      setSaved(false);
    }
    setFresh(true);
    setView('end');
  };

  if (!data) {
    return (
      <div className="pl-root">
        <div className="pl-loading">
          <PixelText text="PAINT LINE" px={5} />
          {failed ? (
            <>
              <p>The paint did not arrive.</p>
              <button className="pl-btn pl-btn-primary" onClick={() => void open()}>
                Try again
              </button>
            </>
          ) : (
            <div className="pl-loading-dots" aria-label="Loading">
              <i />
              <i />
              <i />
              <i />
            </div>
          )}
        </div>
      </div>
    );
  }

  const isHome = data.puzzle.key === homeKey;
  return (
    <div className={`pl-root ${loading ? 'pl-busy' : ''}`}>
      {view === 'play' ? (
        <Play key={`${data.puzzle.key}:${attempt}`} data={data} canGoBack={!isHome || !!data.result} onBack={() => (data.result ? setView('end') : setView('gallery'))} onSolved={onSolved} />
      ) : null}
      {view === 'end' ? (
        <End
          data={data}
          fresh={fresh}
          saved={saved}
          isHome={isHome}
          onDraw={() => setView('draw')}
          onGallery={() => setView('gallery')}
          onReplay={() => {
            setFresh(false);
            setAttempt((n) => n + 1);
            setView('play');
          }}
          onHome={() => void open()}
          onLiked={(liked, likes) => setData((d) => (d ? { ...d, liked, stats: { ...d.stats, likes } } : d))}
          onReported={() => setView('gallery')}
        />
      ) : null}
      {view === 'gallery' ? <Gallery onPlay={(id) => void open(id)} onDraw={() => setView('draw')} onBack={() => void open()} /> : null}
      {view === 'draw' ? <Editor me={data.me} onBack={() => setView(data.result ? 'end' : 'gallery')} onPlay={(id) => void open(id)} /> : null}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
