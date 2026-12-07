// The candy market: every player's stall, browsed by candy type, cheapest first.
// Stock lives in its own keys so a buyer never writes to a seller's farm: the money waits in the
// seller's inbox and is moved into their farm the next time they play.
import { Hono } from 'hono';
import { CANDY, CANDY_IDS, type CandyId } from '../shared/farm/candies';
import { HOUSE_NAME, housePrice, priceBand, todayPrice, type Listing, type Sale } from '../shared/farm/market';
import type { MarketList, MarketOp, MyStall, Street, StreetStall } from '../shared/farm/api';
import { inboxKey, prepareFarm, salesKey, saveFarm } from './farm';
import type { Services } from './services';

const lstKey = (id: string) => `lst:${id}`;
const mktKey = (c: CandyId) => `mkt:${c}`;
const stallKey = (user: string) => `stall:${user}`;
const SHOW = 25;
/** How many other players' stalls the market street shows at once. */
const STREET = 6;

const isCandy = (c: unknown): c is CandyId => typeof c === 'string' && (CANDY_IDS as string[]).includes(c);

const readListing = async (svc: Services, id: string): Promise<Listing | null> => {
  const h = await svc.kv.hGetAll(lstKey(id));
  if (!h.seller || !isCandy(h.c)) return null;
  return { id, seller: h.seller, c: h.c, q: Number(h.q ?? 0), price: Number(h.price ?? 0) };
};

export const marketRoutes = (svc: Services) => {
  const r = new Hono();

  const who = async () => (await svc.user()).name;

  r.get('/list', async (c) => {
    const user = await who();
    const candy = c.req.query('c');
    if (!isCandy(candy)) return c.json({ error: 'candy' }, 400);
    const now = svc.now().getTime();
    const farm = user ? await prepareFarm(svc, user, now) : null;
    const mult = farm?.mult ?? {};
    const ids = await svc.kv.zLow(mktKey(candy), 0, SHOW - 1);
    const rows = (await Promise.all(ids.map((m) => readListing(svc, m.member)))).filter((x): x is Listing => !!x && x.q > 0);
    const house: Listing = { id: `house:${candy}`, seller: '', c: candy, q: 99, price: housePrice(mult, candy), house: true };
    const out: MarketList = { c: candy, today: todayPrice(mult, candy), listings: [...rows, house] };
    return c.json(out);
  });

  /**
   * The market street: a handful of other players' stalls, never the whole town. Sellers of what
   * your vans need come first, then those with the most cheap stock; the Candy Co-op is always last.
   */
  r.get('/street', async (c) => {
    const user = await who();
    const now = svc.now().getTime();
    const farm = user ? await prepareFarm(svc, user, now) : null;
    const mult = farm?.mult ?? {};
    const need = new Set(farm?.trucks.flatMap((t) => t.items.map((it) => it.c)) ?? []);
    const score = new Map<string, number>();
    const cheap = await Promise.all(CANDY_IDS.map((k) => svc.kv.zLow(mktKey(k), 0, 7)));
    const seen = await Promise.all(cheap.flat().map((m) => readListing(svc, m.member)));
    for (const l of seen) {
      if (!l || l.q <= 0 || l.seller === user) continue;
      score.set(l.seller, (score.get(l.seller) ?? 0) + (need.has(l.c) ? 10 : 1));
    }
    const top = [...score].sort((a, b) => b[1] - a[1]).slice(0, STREET);
    const stalls: StreetStall[] = await Promise.all(
      top.map(async ([name]) => {
        const ids = Object.keys(await svc.kv.hGetAll(stallKey(name)));
        const rows = (await Promise.all(ids.map((id) => readListing(svc, id)))).filter((x): x is Listing => !!x && x.q > 0);
        return { name, listings: rows.slice(0, 4) };
      }),
    );
    const unlocked = farm?.unlocked ?? ['lollipop', 'gumdrop'];
    const order = [...unlocked.filter((k) => need.has(k)), ...unlocked.filter((k) => !need.has(k))].slice(0, 4);
    stalls.push({
      name: HOUSE_NAME,
      house: true,
      listings: order.map((k) => ({ id: `house:${k}`, seller: '', c: k, q: 99, price: housePrice(mult, k), house: true })),
    });
    const out: Street = { stalls };
    return c.json(out);
  });

  r.get('/mine', async (c) => {
    const user = await who();
    if (!user) return c.json({ offline: true }, 401);
    const ids = Object.keys(await svc.kv.hGetAll(stallKey(user)));
    const rows = (await Promise.all(ids.map((id) => readListing(svc, id)))).filter((x): x is Listing => !!x);
    const out: MyStall = { listings: rows };
    return c.json(out);
  });

  /** List crates from the pantry. */
  r.post('/sell', async (c) => {
    const user = await who();
    if (!user) return c.json({ offline: true }, 401);
    const body = (await c.req.json().catch(() => ({}))) as { c?: unknown; q?: unknown; price?: unknown };
    const now = svc.now().getTime();
    const farm = await prepareFarm(svc, user, now);
    const fail = async (msg: string) => {
      await saveFarm(svc, user, farm);
      const out: MarketOp = { ok: false, msg, user, now, farm };
      return c.json(out);
    };
    if (!isCandy(body.c)) return fail('Pick a candy');
    const candy = body.c;
    const q = Math.floor(Number(body.q));
    const price = Math.round(Number(body.price));
    const [lo, hi] = priceBand(farm.mult, candy);
    if (!(q >= 1) || (farm.pantry[candy] ?? 0) < q) return fail('Not enough in your pantry');
    if (!(price >= lo && price <= hi)) return fail(`Price must be ${lo}–${hi}`);
    const mine = Object.keys(await svc.kv.hGetAll(stallKey(user)));
    if (mine.length >= farm.stallSlots) return fail('Your stall is full');
    const id = String(await svc.kv.incrBy('lstseq', 1));
    farm.pantry[candy] = (farm.pantry[candy] ?? 0) - q;
    await svc.kv.hSet(lstKey(id), { seller: user, c: candy, q: String(q), price: String(price) });
    await svc.kv.zAdd(mktKey(candy), { member: id, score: price + Number(id) / 1e9 });
    await svc.kv.hSet(stallKey(user), { [id]: '1' });
    await saveFarm(svc, user, farm);
    const out: MarketOp = { ok: true, msg: `Listed ${q} ${CANDY[candy].name.toLowerCase()}`, user, now, farm };
    return c.json(out);
  });

  /** Take unsold crates back into the pantry. */
  r.post('/unlist', async (c) => {
    const user = await who();
    if (!user) return c.json({ offline: true }, 401);
    const { id } = (await c.req.json().catch(() => ({}))) as { id?: string };
    const now = svc.now().getTime();
    const farm = await prepareFarm(svc, user, now);
    const l = id ? await readListing(svc, id) : null;
    if (!l || l.seller !== user) {
      await saveFarm(svc, user, farm);
      const out: MarketOp = { ok: false, msg: 'That listing is gone', user, now, farm };
      return c.json(out);
    }
    // Take what is left in one step, so a purchase at the same moment cannot be counted twice.
    const left = await svc.kv.hIncrBy(lstKey(l.id), 'q', -l.q);
    let got = l.q;
    if (left < 0) {
      await svc.kv.hIncrBy(lstKey(l.id), 'q', -left);
      got = l.q + left;
    }
    farm.pantry[l.c] = (farm.pantry[l.c] ?? 0) + Math.max(0, got);
    await svc.kv.zRem(mktKey(l.c), [l.id]);
    await svc.kv.hDel(stallKey(user), [l.id]);
    await svc.kv.del(lstKey(l.id));
    await saveFarm(svc, user, farm);
    const out: MarketOp = { ok: true, msg: got > 0 ? `${got} back in your pantry` : 'It had already sold', user, now, farm };
    return c.json(out);
  });

  /** Buy crates from a stall (or the house). */
  r.post('/buy', async (c) => {
    const user = await who();
    if (!user) return c.json({ offline: true }, 401);
    const body = (await c.req.json().catch(() => ({}))) as { id?: string; q?: unknown };
    const want = Math.max(1, Math.min(20, Math.floor(Number(body.q) || 1)));
    const now = svc.now().getTime();
    const farm = await prepareFarm(svc, user, now);
    const done = async (ok: boolean, msg: string) => {
      await saveFarm(svc, user, farm);
      const out: MarketOp = { ok, msg, user, now, farm };
      return c.json(out);
    };
    const id = String(body.id ?? '');
    if (id.startsWith('house:')) {
      const candy = id.slice(6);
      if (!isCandy(candy)) return done(false, 'Unknown candy');
      if (!farm.unlocked.includes(candy)) return done(false, `Unlock ${CANDY[candy].name} first`);
      const cost = want * housePrice(farm.mult, candy);
      if (farm.coins < cost) return done(false, 'Not enough coins');
      farm.coins -= cost;
      farm.pantry[candy] = (farm.pantry[candy] ?? 0) + want;
      return done(true, `Bought ${want} from the ${HOUSE_NAME}`);
    }
    const l = await readListing(svc, id);
    if (!l || l.q <= 0) return done(false, 'Just sold out');
    if (l.seller === user) return done(false, 'That is your own stall');
    if (!farm.unlocked.includes(l.c)) return done(false, `Unlock ${CANDY[l.c].name} first`);
    const q = Math.min(want, l.q);
    const cost = q * l.price;
    if (farm.coins < cost) return done(false, 'Not enough coins');
    // Take the stock first, in one step; if someone beat us to it, give it back.
    const left = await svc.kv.hIncrBy(lstKey(l.id), 'q', -q);
    if (left < 0) {
      await svc.kv.hIncrBy(lstKey(l.id), 'q', q);
      return done(false, 'Just sold out');
    }
    if (left === 0) await svc.kv.zRem(mktKey(l.c), [l.id]);
    farm.coins -= cost;
    farm.pantry[l.c] = (farm.pantry[l.c] ?? 0) + q;
    // Pay the seller through their inbox, with a line of news for their stall's bell.
    await svc.kv.hIncrBy(inboxKey(l.seller), 'coins', cost);
    const sale: Sale = { at: now, buyer: user, c: l.c, q, coins: cost };
    await svc.kv.hSet(salesKey(l.seller), { [`${now}-${l.id}-${user}`]: JSON.stringify(sale) });
    return done(true, `Bought ${q} from u/${l.seller}`);
  });

  return r;
};
