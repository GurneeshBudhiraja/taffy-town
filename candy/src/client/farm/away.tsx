// "While you were away": one short card when a player comes back after a while.
import type { ReactNode } from 'react';
import type { AwaySummary } from '../../shared/farm/api';
import { CandyArt, Coin, Drop, MenuIcon } from './art';
import { VanIcon } from './trucks';

const ago = (mins: number): string => {
  if (mins < 60) return `${mins} minutes`;
  const h = Math.round(mins / 60);
  if (h < 24) return h === 1 ? 'an hour' : `${h} hours`;
  const d = Math.round(h / 24);
  return d === 1 ? 'a day' : `${d} days`;
};

export const AwayCard = ({ s, close }: { s: AwaySummary; close: () => void }) => {
  const rows: { icon: ReactNode; text: string }[] = [];
  if (s.trucksIn) rows.push({ icon: <VanIcon size={34} />, text: `${s.trucksIn === 1 ? 'A van' : `${s.trucksIn} vans`} pulled up` });
  if (s.helped && s.helpers?.length) {
    const who = s.helpers.map((h) => `u/${h}`);
    const names = who.length > 1 ? `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}` : who[0];
    rows.push({ icon: <Drop size={26} />, text: `${names} watered ${s.helped === 1 ? 'a plot' : `${s.helped} plots`} for you` });
  }
  if (s.ripe) rows.push({ icon: <CandyArt c="lollipop" size={30} />, text: `${s.ripe === 1 ? 'A plot is' : `${s.ripe} plots are`} ripe and waiting` });
  if (s.sold) rows.push({ icon: <MenuIcon name="stall" size={30} />, text: `Your stall sold ${s.sold} candy for ${s.earned} coins` });
  if (s.royalty) rows.push({ icon: <CandyArt c="special" size={30} />, text: `Your invention earned ${s.royalty} coins in royalties` });
  if (s.coop) rows.push({ icon: <MenuIcon name="pantry" size={30} />, text: `The Co-op bought yesterday's leftover Candy of the Day for ${s.coop} coins` });
  if (s.stored) rows.push({ icon: <MenuIcon name="pantry" size={30} />, text: 'Your basket went into the pantry, still fresh' });
  if (!rows.length) return null;
  return (
    <div className="rs-wrap" onClick={close}>
      <div className="rs-card cf-away" role="dialog" onClick={(e) => e.stopPropagation()}>
        <p className="rs-eyebrow">Welcome back</p>
        <h2>While you were away</h2>
        <p>You were gone {ago(s.mins)}.</p>
        <ul>
          {rows.map((r) => (
            <li key={r.text}>
              <span>{r.icon}</span>
              {r.text}
            </li>
          ))}
        </ul>
        {s.earned > 0 && (
          <p className="cf-away-coins">
            <Coin size={18} /> +{s.earned}
          </p>
        )}
        <button type="button" className="rs-go" onClick={close}>
          Back to the farm
        </button>
      </div>
    </div>
  );
};
