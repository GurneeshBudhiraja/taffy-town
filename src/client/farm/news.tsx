// The bell: what happened while you were busy. Sales from your stall and neighbours who watered your plots.
import { useEffect, type ReactNode } from 'react';
import type { Farm } from '../../shared/farm/rules';
import { CandyArt, Coin, Drop, MenuIcon } from './art';
import { store } from './store';
import { buyerName, candyName, count } from './util';

const ago = (ms: number): string => {
  const m = Math.round(ms / 60000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`;
};

type Item = { at: number; key: string; icon: ReactNode; who: string; what: string; coins?: number };

export const NewsSheet = ({ farm }: { farm: Farm }) => {
  useEffect(() => {
    if (store.farm.unread) store.act({ t: 'seen' });
  }, []);
  const items: Item[] = [
    ...farm.sales.map((s, k) => ({ at: s.at, key: `s${s.at}${k}`, icon: <CandyArt c={s.c} size={34} />, who: buyerName(s.buyer), what: s.buyer === '#royalty' ? `${s.q} crates of your candy delivered` : s.buyer === '#coop' ? `bought your leftover ${count(s.q, candyName(farm, s.c), s.c !== 'special')}` : `bought ${count(s.q, candyName(farm, s.c), s.c !== 'special')}`, coins: s.coins })),
    ...(farm.helps ?? []).map((h, k) => ({ at: h.at, key: `h${h.at}${k}`, icon: <Drop size={30} />, who: `u/${h.by}`, what: 'watered a plot' })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 20);
  const now = store.now();
  return (
    <>
      {items.length ? (
        <ul className="cf-news">
          {items.map((it) => (
            <li key={it.key}>
              <span className="cf-news-icon">{it.icon}</span>
              <span>
                <b>{it.who}</b> {it.what}
              </span>
              {it.coins !== undefined && (
                <span className="cf-news-coins">
                  +{it.coins} <Coin size={14} />
                </span>
              )}
              <small>{ago(now - it.at)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <div className="cf-news-none">
          <MenuIcon name="bell" size={56} />
          <b>No news yet</b>
          <small>When someone buys from your stall, it shows up here</small>
        </div>
      )}
    </>
  );
};
