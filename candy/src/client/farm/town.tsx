// The town: other Redditors' farms you can walk around (look, don't touch), with Granny Taffy's
// own farm always there for a first visitor.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Farm } from '../../shared/farm/rules';
import { api } from '../lib/platform';
import { Drop, MenuIcon } from './art';
import { Field } from './field3d/Field3D';
import { Guide } from './guide';
import granny from './img/granny-talk.webp';
import { CANDY } from '../../shared/farm/candies';
import { sfx } from './sound';
import { store, type FarmLike } from './store';

type Neighbour = { name: string; level: number; plots: number; delivered: number; thirsty: number; house?: boolean };

export const TownSheet = ({ visit }: { visit: (name: string) => void }) => {
  const [list, setList] = useState<Neighbour[] | null>(null);
  const [week, setWeek] = useState<{ vans: number; goal: number } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api<{ farmers: Neighbour[]; week?: { vans: number; goal: number } }>('/api/farm/town')
      .then((r) => {
        setList(r.farmers);
        setWeek(r.week ?? null);
      })
      .catch(() => setFailed(true));
  }, []);
  return (
    <>
      <h2>Town</h2>
      <p className="cf-sub">Walk around other farms in this community. Look, but don't pick!</p>
      {week && (
        <div className="cf-week">
          <span>Town goal this week</span>
          <i>
            <b style={{ width: `${Math.min(100, (week.vans / week.goal) * 100)}%` }} />
          </i>
          <span>
            {week.vans} / {week.goal} vans
          </span>
        </div>
      )}
      {failed && <p className="cf-empty">The town is not reachable right now.</p>}
      {!failed && !list && <p className="cf-empty">Finding farms…</p>}
      {list && (
        <ul className="cf-list">
          {list.map((n) => (
            <li key={n.name} className={n.house ? 'house' : ''}>
              {n.house ? <img src={granny} alt="" className="cf-town-granny" /> : <span className="cf-avatar">{n.name.slice(0, 2).toUpperCase()}</span>}
              <div>
                <b>{n.house ? "Granny Taffy's farm" : `u/${n.name}`}</b>
                <small>
                  Level {n.level} · {n.plots} plots · {n.delivered} vans filled
                </small>
                {n.thirsty > 0 && (
                  <span className="cf-thirsty">
                    <Drop size={12} /> {n.thirsty} thirsty {n.thirsty === 1 ? 'plot' : 'plots'}
                  </span>
                )}
              </div>
              <button type="button" className="cf-buy alt" onClick={() => visit(n.name)}>
                Visit
              </button>
            </li>
          ))}
          {list.length === 1 && <li className="cf-town-empty">No neighbours yet. Share today's post and they will show up here.</li>}
        </ul>
      )}
    </>
  );
};

/** Someone else's farm, full screen and read-only, with a way home. */
export const Visit = ({ name, back }: { name: string; back: () => void }) => {
  const [farm, setFarm] = useState<Farm | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api<{ farm: Farm }>(`/api/farm/visit?name=${encodeURIComponent(name)}`)
      .then((r) => setFarm(r.farm))
      .catch(() => setFailed(true));
  }, [name]);
  // A store that only shows: nothing can be done to someone else's farm. It stays the same object
  // (reading the latest farm through a ref), so watering a plot does not rebuild the 3D scene.
  const latest = useRef<Farm | null>(null);
  useEffect(() => {
    latest.current = farm;
  }, [farm]);
  const st = useMemo<FarmLike>(
    () => ({
      get farm() {
        return latest.current!;
      },
      act: () => [],
      now: () => store.now(),
      offline: true,
    }),
    [],
  );
  const [now, setNow] = useState(() => store.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(store.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  const house = name === 'Granny Taffy';
  const [note, setNote] = useState<string | null>(null);
  const [hello, setHello] = useState(false);
  const help = (i: number) => {
    if (!farm || farm.plots[i]?.stage !== 'dry') return;
    api<{ ok: boolean; msg: string }>('/api/farm/help', { name, i })
      .then((r) => {
        setNote(r.msg);
        if (!r.ok) return;
        sfx('water');
        // Show it watered straight away (the server has the real copy).
        setFarm((f) =>
          f
            ? {
                ...f,
                plots: f.plots.map((p, k) => (k === i ? { ...p, stage: 'growing', readyAt: store.now() + CANDY[p.candy].grow * 1000 } : p)),
              }
            : f,
        );
      })
      .catch(() => setNote('Could not reach the farm. Try again.'));
  };
  return (
    <div className="cf cf-visit">
      {farm && <Field st={st} farm={farm} now={now} pops={[]} onSheet={() => {}} readOnly onPlotTap={help} />}
      <header className="cf-visit-bar">
        <button type="button" className="cf-visit-back" onClick={back}>
          ‹ Home
        </button>
        <span className="cf-visit-name">
          <MenuIcon name="town" size={26} />
          {house ? "Granny Taffy's farm" : `u/${name}'s farm`}
        </span>
      </header>
      {house && farm && !hello && (
        <Guide
          step={{ id: 'granny-farm', say: "Welcome to my farm, dear! Two of my plots are thirsty. Would you water them for me?", pose: 'talk', focus: null, done: true }}
          finish={() => setHello(true)}
          ok="Of course!"
        />
      )}
      {failed && <p className="cf-visit-msg">That farm could not be found.</p>}
      {farm && !(house && !hello) && (
        <p className="cf-visit-msg">
          {note ??
            (farm.plots.some((p) => p.stage === 'dry')
              ? 'Thirsty plots! Tap one to water it for them (+2 coins)'
              : `Drag to look around · ${farm.plots.length} plots · ${farm.stats.delivered} vans filled`)}
        </p>
      )}
    </div>
  );
};
