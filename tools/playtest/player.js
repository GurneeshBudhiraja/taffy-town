// A paced player for the real game, in the real page, in real time. It only does what a person can
// do: it presses what is on screen (plots' bubbles, vans, menu buttons, panel buttons) with human pauses.
//   window.startPlayer('adult' | 'grade5' | 'kid')   starts it
//   window.report()                                  its diary, counters and minute-by-minute record
// Personas:
//   adult   an average grown-up: reads Granny, keeps a rough order of what matters, plans a little.
//   grade5  a ten-year-old: reads short lines, goes for what is bright or new, spends coins at once,
//           forgets things, rarely sells or plans.
//   kid     a five-year-old: cannot read, taps whatever moves or shines.
(() => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const t0 = (window.__t0 = window.__t0 || Date.now());
  const T = () => Math.round((Date.now() - t0) / 1000);
  const log = (window.__log = window.__log || []);
  const series = (window.__series = window.__series || []);
  const counts = (window.__counts = window.__counts || {});
  const say = (m) => log.push(`${String(Math.floor(T() / 60)).padStart(3)}:${String(T() % 60).padStart(2, '0')} ${m}`);
  const bump = (k, n = 1) => (counts[k] = (counts[k] || 0) + n);
  const txt = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const NAMES = { lollipop: 'Lollipop', gumdrop: 'Gumdrop', cane: 'Candy cane', jellybean: 'Jelly bean', cotton: 'Cotton candy', choco: 'Chocolate', marsh: 'Marshmallow', licorice: 'Licorice', rock: 'Rock candy', caramel: 'Caramel apple' };

  // ------------------------------------------------------------------ fingers
  const field = () => $('.rs-play .cf-field') ?? $('.cf-field');
  const ev = (x, y, id = 31) => ({ bubbles: true, clientX: x, clientY: y, pointerType: 'touch', pointerId: id, buttons: 1, isPrimary: true });
  const tapAt = async (x, y) => {
    const f = field();
    if (!f) return;
    f.dispatchEvent(new PointerEvent('pointerdown', ev(x, y)));
    await sleep(rnd(50, 90));
    f.dispatchEvent(new PointerEvent('pointerup', ev(x, y)));
  };
  /** One finger down on the first point, across the others, then up: a swipe. */
  const dragThrough = async (pts) => {
    const f = field();
    if (!f || pts.length < 2) return;
    f.dispatchEvent(new PointerEvent('pointerdown', ev(pts[0][0], pts[0][1], 32)));
    await sleep(120);
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1], [bx, by] = pts[k];
      for (let s = 1; s <= 6; s++) { f.dispatchEvent(new PointerEvent('pointermove', ev(ax + ((bx - ax) * s) / 6, ay + ((by - ay) * s) / 6, 32))); await sleep(22); }
    }
    const [lx, ly] = pts[pts.length - 1];
    f.dispatchEvent(new PointerEvent('pointerup', ev(lx, ly, 32)));
  };
  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const tapEl = async (el) => { const [x, y] = centre(el); await tapAt(x, y); };
  const press = async (el, pause = [350, 700]) => { el.click(); await sleep(rnd(...pause)); };
  const seen = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  /** Covered by a menu button, the top bar or the vans? Then a finger cannot really press it. */
  const reachable = (el) => { if (!seen(el)) return false; const [x, y] = centre(el); const top = document.elementFromPoint(x, y); return !!top && (el.contains(top) || top.closest('.cf-labels, .cf-field, canvas') !== null); };

  const sheetOpen = () => !!$('.cf-sheet');
  const marketOpen = () => !!$('.mk') && !$('.lb');
  const labOpen = () => !!$('.lb');
  /** The Candy Lab, the grown-up way: three candies in, Mix, a pattern, Enter; then a couple of votes. */
  const lab = async (careful) => {
    if (!(await openMenu('Lab'))) return false;
    await sleep(rnd(1500, 2500));
    if (!labOpen()) return false;
    bump('labVisits');
    say('lab: opens the Candy Lab');
    const jars = $$('.lb-jar:not(:disabled)');
    const n = careful ? pick([2, 3, 3]) : pick([1, 2, 3]);
    for (let k = 0; k < n && jars.length; k++) await press(pick(jars), [500, 900]);
    const mix = $('.lb-mix');
    if (mix && !mix.disabled) { await press(mix, [3200, 3800]); bump('brewed'); }
    if (careful) {
      const tabs = $$('.lb-parts button');
      if (tabs[1]) { await press(tabs[1], [500, 800]); const pats = $$('.lb-pat'); if (pats.length) await press(pick(pats), [500, 800]); }
      if (tabs[0] && Math.random() < 0.6) { await press(tabs[0], [400, 700]); const sw = $$('.lb-sw:not(.lb-sw-any)'); if (sw.length) await press(pick(sw), [400, 700]); }
    }
    const recipe = txt($('.lb-recipe'));
    const enter = $('.lb-enter');
    if (enter && !enter.disabled) { say(`lab: enters "${txt($('.lb-name'))}" (${recipe})`); await press(enter, [1500, 2200]); bump('entered'); }
    // the taste test: a vote or two for whatever looks good
    const tab = $$('.lb-tabs .mk-tab')[1];
    if (tab) await press(tab, [900, 1300]);
    for (const v of $$('.lb-vote:not(:disabled)').slice(0, careful ? 2 : 1)) { await press(v, [700, 1100]); bump('voted'); }
    say(`lab: votes left ${txt($('.lb-pill'))}`);
    const back = $('.mk-back');
    if (back) await press(back, [500, 800]);
    return true;
  };
  const rushCard = () => $('.rs-card');
  const rushPlaying = () => !!$('.rs-play');
  const closeSheet = async () => { const x = $('.cf-sheet .cf-close'); if (x) await press(x, [300, 450]); };
  const coins = () => +(txt($('.cf-coins b')).replace(/\D/g, '') || 0);
  const levelNow = () => +(txt($('.cf-level')).match(/\d+/)?.[0] ?? 0);

  // ------------------------------------------------------------------ the diary (reads the server's copy; never used to cheat)
  let farm = null;
  let last = null;
  const poll = async () => {
    try {
      const u = new URLSearchParams(location.search).get('u');
      const d = await fetch(`/api/farm/state?_u=${u}`).then((r) => r.json());
      farm = d.farm;
      const snap = { t: T(), lv: levelNow(), xp: farm.xp, coins: farm.coins, plots: farm.plots.length, unlocked: farm.unlocked.length, delivered: farm.stats.delivered, missed: farm.stats.missed, melted: farm.stats.melted, harvested: farm.stats.harvested, pantry: Object.values(farm.pantry).reduce((a, b) => a + b, 0), vans: farm.trucks.length, seeds: Object.values(farm.seeds).reduce((a, b) => a + b, 0) };
      if (last) {
        if (snap.lv > last.lv) say(`LEVEL ${snap.lv} (xp ${snap.xp}, coins ${snap.coins}, plots ${snap.plots})`);
        if (snap.missed > last.missed) say(`van LEFT unfilled (missed ${snap.missed})`);
        if (snap.melted > last.melted) say(`candy melted (${snap.melted} so far)`);
        if (snap.plots > last.plots) say(`plot ${snap.plots}, coins left ${snap.coins}`);
        if (snap.unlocked > last.unlocked) say(`unlocked ${farm.unlocked[farm.unlocked.length - 1]} (${snap.unlocked}/10), coins left ${snap.coins}`);
      }
      if (!last || snap.t - (series[series.length - 1]?.t ?? -99) >= 60) series.push(snap);
      last = snap;
      window.__snap = snap;
    } catch { /* the server was busy; next time */ }
  };

  // ------------------------------------------------------------------ moves both older players share
  const loadVan = async (slot) => {
    await press(slot, [700, 1200]);
    const b = $('.cf-sheet .vn-load');
    if (b && !b.disabled) { await press(b, [450, 650]); bump('loaded'); return true; }
    await closeSheet();
    return false;
  };
  const openMenu = async (name) => {
    const b = $$('.cf-menu button').find((x) => txt(x).includes(name));
    if (!b || getComputedStyle(b.closest('.cf-menu')).pointerEvents === 'none') return false;
    await press(b, [700, 1100]);
    return true;
  };
  /** Presses a grey "0 seeds" bubble: the plot's panel opens with a button that buys seeds and sows. */
  const buySeedsAt = async (bubble) => {
    await tapEl(bubble);
    await sleep(rnd(700, 1100));
    if (!sheetOpen()) return false;
    const b = $$('.cf-sheet .cf-wide.cf-primary').find((x) => /Buy \d+ seed/.test(txt(x)));
    if (b && !b.disabled) { await press(b, [400, 600]); bump('seedPacks'); if (sheetOpen()) await closeSheet(); return true; }
    const sell = $$('.cf-sheet .cf-wide').find((x) => /Sell candy for coins/.test(txt(x)));
    bump('seedsUnaffordable');
    say(`no coins for seeds (coins ${coins()})${sell ? ': the panel offers "Sell candy for coins"' : ': the panel offers nothing to do'}`);
    if (sell) { await press(sell, [700, 1000]); await sellSpare('out of coins'); return true; }
    await closeSheet();
    return false;
  };
  /** In the Pantry (already open): open the fullest jar and sell what it offers. */
  const sellSpare = async (why) => {
    const jars = $$('.cf-sheet .cf-tile.jar').map((el) => ({ el, n: +(txt(el.querySelector('.cf-tile-big')).replace(/\D/g, '') || 0) })).sort((a, b) => b.n - a.n);
    if (!jars.length) { await closeSheet(); return false; }
    await press(jars[0].el, [600, 1000]);
    const b = $$('.cf-tile-acts .cf-tile-buy').find((x) => /^Sell \d/.test(txt(x)));
    if (b) { say(`Co-op (${why}): ${txt(jars[0].el.querySelector('b'))} | ${txt(b)}`); await press(b, [450, 650]); bump('coopSales'); }
    await closeSheet();
    return !!b;
  };
  /** Bubbles of one kind that a finger could reach, front to back. */
  const bubbles = (tool) => $$(`[data-tool="${tool}"]`).filter(reachable);
  /** Swipe from one bubble across every other bubble of the same kind. */
  const swipeAll = async (tool) => {
    const els = bubbles(tool);
    if (els.length < 2) return false;
    await dragThrough(els.map(centre));
    bump(`swipe:${tool}`);
    bump({ harvest: 'picked', water: 'watered', plant: 'sown' }[tool], els.length);
    await sleep(rnd(350, 650));
    return true;
  };
  /** Plots a finger cannot reach right now (under the menu, the top bar or the vans, or off screen). */
  const hiddenPlots = () => $$('.a3').filter((el) => el.firstElementChild && !reachable(el.firstElementChild)).length;
  const dragLand = async () => {
    window.__panK = (window.__panK || 0) + 1;
    const dir = [1, 1, -1, -1][window.__panK % 4];
    const x0 = innerWidth * 0.8, y0 = innerHeight * 0.34;
    const f = field();
    f.dispatchEvent(new PointerEvent('pointerdown', ev(x0, y0, 77)));
    for (let k = 1; k <= 8; k++) { await sleep(30); f.dispatchEvent(new PointerEvent('pointermove', ev(x0 + dir * 20 * k, y0 + dir * 22 * k, 77))); }
    f.dispatchEvent(new PointerEvent('pointerup', ev(x0 + dir * 160, y0 + dir * 176, 77)));
    bump('landDrags');
    await sleep(500);
  };

  // In the Rush there are no bubbles to aim at for ripe candy: the player looks at the plots themselves.
  const playRush = async (reaction) => {
    const ps = (window.__plots?.() ?? []).filter((p) => p.tool);
    const order = { harvest: 0, water: 1, plant: 2 };
    ps.sort((a, b) => order[a.tool] - order[b.tool]);
    const ready = $$('.rs-play .cf-slot.ready:not(.off)');
    if (ready.length) { ready[0].click(); bump('rushLoads'); await sleep(rnd(...reaction)); return; }
    if (ps.length) { await tapAt(ps[0].x, ps[0].y); bump('rushTaps'); await sleep(rnd(...reaction)); return; }
    await sleep(300);
  };
  const rushCardStep = async (keen) => {
    const h = txt($('.rs-card h2'));
    if (/of \d+ vans/.test(h)) {
      say(`RUSH result: ${h} | ${txt($('.rs-coins'))} | ${$$('.rs-stars svg.on').length} stars | ${txt($('.rs-stats'))}`);
      window.__rushDone = true;
      await sleep(rnd(2500, 5000));
      const share = $$('.rs-card button').find((b) => /Share my result/.test(txt(b)));
      if (share && keen) bump('rushShareSeen');
      const back = $$('.rs-card button').find((b) => /Back to my farm/.test(txt(b)));
      if (back) await press(back, [900, 1300]);
      return;
    }
    const go = $('.rs-card .rs-go');
    if (go && /roll/i.test(txt(go))) { say(`Rush intro: "${txt($('.rs-card h2'))}" | ${txt($('.rs-chips'))}`); await sleep(rnd(2000, 4500)); await press(go, [600, 900]); }
    else await sleep(600);
  };
  const awayCard = () => $$('button').find((x) => /Back to it|Let.s go|Carry on/.test(txt(x)) && seen(x));

  // ------------------------------------------------------------------ the adult
  const adult = async () => {
    let lastSeedsLook = -999, lastMarketLook = T(), idleUntil = 0, lastBoost = -999, lastCoop = T(), knowsSwipe = false, lastPan = 0, lastMore = 0, lastPlotTry = -999;
    for (;;) {
      await sleep(rnd(500, 900));
      try {
        if (window.__stop) return;
        if (Date.now() < idleUntil) continue;
        if (Math.random() < 0.012) { idleUntil = Date.now() + rnd(4000, 15000); bump('lookedAway'); continue; }
        if (rushPlaying()) { await playRush([260, 520]); continue; }
        if (rushCard()) { await rushCardStep(true); continue; }
        if (marketOpen() || labOpen()) { await press($('.mk-back'), [500, 700]); continue; }
        const sayGo = $('.cf-say-go');
        if (sayGo && seen(sayGo)) {
          const line = $('.cf-say p')?.innerText ?? '';
          say(`Granny: "${line}"`);
          await sleep(rnd(2200, 4200));
          await press(sayGo);
          if (/swipe/i.test(line)) knowsSwipe = true;
          if (/Daily Rush/.test(line) && !window.__rushDone && T() > 240) { say('opens the Daily Rush (Granny pointed at it)'); await press($('.cf-menu-rush'), [1200, 1600]); }
          if (/Open the Pantry/.test(line) && (await openMenu('Pantry'))) await sellSpare('Granny said so');
          if (/unlocked in Seeds/.test(line)) lastSeedsLook = -999;
          continue;
        }
        const away = awayCard();
        if (away) { say(`away card: ${txt(away.closest('div'))?.slice(0, 120)}`); await sleep(rnd(1500, 3000)); await press(away); continue; }
        if (sheetOpen()) { await closeSheet(); continue; }

        // 1. ripe candy first (it melts)
        const ripe = bubbles('harvest');
        if (ripe.length) { if (!(knowsSwipe && ripe.length >= 3 && (await swipeAll('harvest')))) { await tapEl(ripe[0]); bump('picked'); await sleep(rnd(250, 600)); } continue; }
        // 2. a van that can be loaded (a green tag, or the green "+N vans" chip)
        const ready = $$('.cf-slot.ready:not(.off)');
        if (ready.length) { await sleep(rnd(300, 800)); await loadVan(ready[0]); continue; }
        const more = $('.cf-more');
        if (more && seen(more) && (more.classList.contains('ready') || T() - lastMore > 60)) {
          lastMore = T();
          await press(more, [700, 1100]);
          const b = $('.cf-sheet .vn-load');
          if (b && !b.disabled) { await press(b, [450, 650]); bump('loaded'); bump('loadedHidden'); } else await closeSheet();
          continue;
        }
        // 3. a new candy, when the level allows one and the coins are there (looks every so often, or when Granny says)
        if ((T() - lastSeedsLook > 45 && levelNow() >= 2 && !$('.cf-menu .cf-badge')) || ($('.cf-menu .cf-badge.new') && T() - lastSeedsLook > 8)) {
          lastSeedsLook = T();
          if (await openMenu('Seeds')) {
            const un = $$('.cf-sheet .cf-tile-buy').find((b) => /Unlock/.test(txt(b)) && !b.disabled);
            if (un) { say(`unlocks: ${txt(un.closest('.cf-tile')?.querySelector('b'))} | ${txt(un)} | note: "${txt(un.closest('.cf-tile')?.querySelector('.cf-tile-gift'))}"`); await press(un, [900, 1400]); bump('unlocks'); }
            if (sheetOpen()) await closeSheet();
            continue;
          }
        }
        // 4. more land when the pill turns green
        const goal = $('.cf-goal.can');
        if (goal && seen(goal) && T() - lastPlotTry > 20) {
          lastPlotTry = T();
          await press(goal, [1200, 2200]);
          const tiles = $$('.cf-sheet .cf-tile.pick:not(.locked)');
          // a candy the vans keep asking for and the pantry is short of; otherwise the newest
          const short = farm ? Object.keys(NAMES).filter((c) => farm.trucks.some((t) => t.items.some((i) => i.c === c)) && (farm.pantry[c] ?? 0) < 2 && farm.unlocked.includes(c)) : [];
          const want = short.length ? NAMES[short[short.length - 1]] : null;
          const t = tiles.find((x) => want && txt(x.querySelector('b')) === want) ?? tiles[tiles.length - 1];
          if (t) await press(t, [500, 900]);
          const buy = $('.cf-stick .cf-wide');
          if (buy && !buy.disabled) { say(`buys a plot: ${txt(buy)}`); await press(buy, [600, 800]); bump('plotsBought'); } else await closeSheet();
          continue;
        }
        // 5. water, then sow
        const dry = bubbles('water');
        if (dry.length) { if (!(knowsSwipe && dry.length >= 3 && (await swipeAll('water')))) { await tapEl(dry[0]); bump('watered'); await sleep(rnd(250, 600)); } continue; }
        const sow = bubbles('plant');
        if (sow.length) {
          // sows what the vans want; a careful player does not fill every plot when the pantry is already full of that candy
          const el = sow.find((b) => { const c = Object.keys(NAMES).find((k) => (b.querySelector('img')?.getAttribute('src') ?? '').includes(k)); return !farm || !c || (farm.pantry[c] ?? 0) < 6; });
          if (el) { if (!(knowsSwipe && sow.length >= 3 && (await swipeAll('plant')))) { await tapEl(el); bump('sown'); await sleep(rnd(250, 600)); } continue; }
        }
        const bag = $$('.b3.seed.buy').filter(reachable);
        if (bag.length) { await tapEl(bag[0]); bump('seedPacks'); bump('sown'); await sleep(rnd(300, 650)); continue; }
        const none = $$('.b3.seed.none').filter(reachable);
        if (none.length && T() - (window.__lastNone || 0) > 6) { window.__lastNone = T(); await buySeedsAt(none[0]); continue; }
        // 6. coins are short and jars are full: sell the spare to the Co-op
        if (T() - lastCoop > 70 && farm && Object.values(farm.pantry).some((n) => n >= 9)) { lastCoop = T(); if (await openMenu('Pantry')) await sellSpare('pantry full'); continue; }
        // 7. the boost potion, once noticed
        const potion = $$('[data-boost]').filter(reachable);
        if (potion.length && T() - lastBoost > 60 && T() > 240) { lastBoost = T(); await tapEl(potion[0]); bump('boosted'); continue; }
        // 8. the Daily Rush, once, if Granny has not already sent us
        if (!window.__rushDone && !window.__rushTried && T() > 600) { window.__rushTried = true; say('opens the Daily Rush (saw the badge)'); await press($('.cf-menu-rush'), [1200, 1600]); continue; }
        // 9. the market every few minutes
        if (T() - lastMarketLook > 240 && T() > 300) { lastMarketLook = T(); await market(true); continue; }
        // 10. the Candy Lab once it has appeared (after the first van), a few minutes in
        if (!window.__labDone && $$('.cf-menu button').some((b) => /Lab/.test(txt(b))) && T() > 420) { window.__labDone = true; if (await lab(true)) continue; }
        // 10. plots out of reach: drag the land
        if (hiddenPlots() > 0 && T() - lastPan > 14) { lastPan = T(); bump('hadHiddenPlots'); await dragLand(); continue; }
        bump('idleBeats');
      } catch (e) { say(`ERROR ${e?.message ?? e}`); await sleep(1000); }
    }
  };

  const market = async (careful) => {
    if (!(await openMenu('Market'))) return;
    await sleep(1200);
    bump('marketVisits');
    const plus = $$('.mk-basket.empty:not(.off)');
    if (plus.length && farm && Object.values(farm.pantry).some((n) => n >= (careful ? 6 : 2))) {
      await press(plus[0], [900, 1200]);
      const put = $$('.mk-pop .cf-wide').find((b) => /Sell for/.test(txt(b)));
      if (put && !put.disabled) { say(`market: lists ${$('.mk-pick button.on')?.getAttribute('aria-label')} x${txt($('.mk-dial b'))} | ${txt(put)}`); await press(put, [800, 1000]); bump('listed'); }
      else { const x = $('.mk-pop .cf-close'); if (x) await press(x, [300, 400]); }
    }
    for (const s of $$('.mk-basket.sold')) { await press(s, [600, 800]); const b = $$('.mk-pop .cf-wide').find((x) => /Empty/.test(txt(x))); if (b) { await press(b, [400, 600]); bump('soldBaskets'); say('market: a basket had sold out'); } }
    const tab = $$('.mk-tab')[1];
    if (tab) await press(tab, [1000, 1400]);
    const need = $$('.mk-cat').find((c) => c.querySelector('.cf-badge') && !c.classList.contains('locked'));
    const angry = farm?.trucks.some((t) => t.wait / t.waitMax < 0.35);
    if (need && (angry || !careful)) {
      await press(need, [900, 1200]);
      const b = $$('.mk-item .cf-buy').find((x) => !x.disabled);
      if (b) { say(`market: buys ${txt(need)} | ${txt(b.closest('.mk-item')?.querySelector('.mk-item-who b'))} | ${txt(b)}`); await press(b, [800, 1000]); bump('bought'); }
    }
    const back = $('.mk-back');
    if (back) await press(back, [500, 700]);
  };

  // ------------------------------------------------------------------ the ten-year-old (Grade 5)
  const grade5 = async () => {
    let idleUntil = 0, knowsSwipe = false, lastMarket = T(), lastSeeds = T(), lastPan = 0, lastWander = T(), rushAsked = false;
    for (;;) {
      await sleep(rnd(800, 1900));
      try {
        if (window.__stop) return;
        if (Date.now() < idleUntil) continue;
        if (Math.random() < 0.03) { idleUntil = Date.now() + rnd(5000, 20000); bump('lookedAway'); continue; }
        if (rushPlaying()) { await playRush([350, 800]); continue; }
        if (rushCard()) { await rushCardStep(false); continue; }
        if (labOpen()) { const b = $('.mk-back'); if (b) await press(b, [500, 700]); continue; }
        if (marketOpen()) {
          // pokes about: a basket, a tab, a candy, a buy button, and then finds the way out
          const c = [...$$('.mk-pop button').filter(seen), ...($('.mk-pop') ? [] : [...$$('.mk-basket'), ...$$('.mk-tab'), ...$$('.mk-cat:not(.locked)'), ...$$('.mk-item .cf-buy:not(:disabled)')].filter(seen))];
          window.__mkTaps = (window.__mkTaps || 0) + 1;
          if (window.__mkTaps > 5 || !c.length) { window.__mkTaps = 0; const b = $('.mk-back'); if ($('.mk-pop')) await press($('.mk-pop .cf-close'), [300, 400]); if (b) { await press(b, [500, 700]); bump('leftMarket'); } continue; }
          const el = pick(c);
          if (/Sell for|Buy \d|Take back|Empty/.test(txt(el))) say(`grade5 in Market presses "${txt(el).slice(0, 40)}"`);
          await press(el, [600, 1200]);
          continue;
        }
        const sayGo = $('.cf-say-go');
        if (sayGo && seen(sayGo)) {
          const line = $('.cf-say p')?.innerText ?? '';
          say(`Granny: "${line}"`);
          await sleep(rnd(1200, 3000));
          await press(sayGo);
          if (/swipe/i.test(line) && Math.random() < 0.6) knowsSwipe = true;
          if (/Daily Rush/.test(line)) rushAsked = true;
          if (/Open the Pantry/.test(line) && (await openMenu('Pantry'))) await sellSpare('Granny said so');
          if (/unlocked in Seeds/.test(line)) lastSeeds = -999;
          continue;
        }
        const away = awayCard();
        if (away) { await sleep(rnd(800, 2000)); await press(away); continue; }
        if (sheetOpen()) {
          // in a panel: goes for the green button, otherwise closes it
          const green = $$('.cf-sheet .cf-primary:not(:disabled), .cf-sheet .cf-tile-buy:not(:disabled):not(.alt)').filter(seen);
          const title = txt($('.cf-win-h b'));
          if (green.length && Math.random() < 0.8) {
            const el = /Seeds/.test(title) ? (green.find((b) => /Unlock/.test(txt(b))) ?? pick(green)) : green[0];
            say(`grade5 in "${title}" presses "${txt(el).slice(0, 40)}"`);
            await press(el, [600, 1000]);
            bump(`panel:${/Unlock/.test(txt(el)) ? 'unlock' : /seed/i.test(txt(el)) || /Buy 5|Buy 20/.test(txt(el)) ? 'seeds' : /Load/.test(txt(el)) ? 'load' : /plot/.test(txt(el)) ? 'plot' : 'other'}`);
            if (/Sell candy for coins/.test(txt(el))) await sellSpare('panel said so');
            if (sheetOpen() && Math.random() < 0.7) await closeSheet();
          } else {
            const skip = $$('.cf-sheet .cf-textbtn').find((b) => /Skip/.test(txt(b)));
            if (skip && Math.random() < 0.12) { say('grade5 presses Skip on a van'); await press(skip); bump('skippedVan'); } else await closeSheet();
          }
          continue;
        }
        // the green "!" on Seeds (a candy can be unlocked): a ten-year-old goes straight for it
        const seedsBadge = $('.cf-menu .cf-badge.new');
        if (seedsBadge && seen(seedsBadge) && T() - (window.__lastBadge || 0) > 8) { window.__lastBadge = T(); bump('followedSeedsBadge'); await openMenu('Seeds'); continue; }
        if (rushAsked && !window.__rushDone) { rushAsked = false; say('opens the Daily Rush (Granny pointed at it)'); await press($('.cf-menu-rush'), [1200, 1600]); continue; }

        // On the farm: whatever catches the eye, bright things first.
        const c = [];
        const add = (els, w, kind) => els.forEach((el) => c.push({ el, w, kind }));
        add(bubbles('harvest'), 7, 'pick');
        add($$('.cf-slot.ready:not(.off)'), 7, 'readyVan');
        add($$('.cf-more.ready').filter(seen), 5, 'readyChip');
        add($$('[data-boost]').filter(reachable), 3, 'potion');
        add(bubbles('water'), 5, 'water');
        add(bubbles('plant'), 5, 'sow');
        add($$('.b3.seed.buy').filter(reachable), 4, 'seedbag');
        add($$('.b3.seed.none').filter(reachable), 3, 'noseed');
        add($$('.cf-goal.can').filter(seen), 6, 'newplot');
        add($$('.cf-slot:not(.ready):not(.off)').filter(seen), 0.6, 'van');
        if (!c.length) {
          // nothing to do: wanders into a menu
          if (T() - lastWander > 12) {
            lastWander = T();
            const where = !window.__labDone && $$('.cf-menu button').some((b) => /Lab/.test(txt(b))) ? 'Lab' : T() - lastSeeds > 50 ? 'Seeds' : T() - lastMarket > 150 ? 'Market' : pick(['Pantry', 'Seeds', 'Rush', 'Market']);
            if (where === 'Lab') { window.__labDone = true; say('grade5 wanders into the Lab'); await lab(false); continue; }
            if (where === 'Seeds') lastSeeds = T();
            if (where === 'Market') lastMarket = T();
            if (where === 'Rush' && window.__rushDone) continue;
            bump(`wander:${where}`);
            await openMenu(where);
          } else if (hiddenPlots() > 0 && T() - lastPan > 20) { lastPan = T(); bump('hadHiddenPlots'); await dragLand(); }
          else bump('idleBeats');
          continue;
        }
        let r = Math.random() * c.reduce((s, x) => s + x.w, 0);
        const ch = c.find((x) => (r -= x.w) <= 0) ?? c[0];
        if (ch.kind === 'pick' || ch.kind === 'water' || ch.kind === 'sow') {
          const tool = { pick: 'harvest', water: 'water', sow: 'plant' }[ch.kind];
          if (!(knowsSwipe && bubbles(tool).length >= 3 && Math.random() < 0.7 && (await swipeAll(tool)))) { await tapEl(ch.el); bump({ pick: 'picked', water: 'watered', sow: 'sown' }[ch.kind]); }
        } else if (ch.kind === 'potion') { await tapEl(ch.el); bump('boosted'); }
        else if (ch.kind === 'seedbag') { await tapEl(ch.el); bump('seedPacks'); bump('sown'); }
        else if (ch.kind === 'noseed') await buySeedsAt(ch.el);
        else if (ch.kind === 'readyVan') await loadVan(ch.el);
        else if (ch.kind === 'readyChip') { await press(ch.el, [700, 1100]); const b = $('.cf-sheet .vn-load'); if (b && !b.disabled) { await press(b); bump('loaded'); bump('loadedHidden'); } }
        else if (ch.kind === 'newplot') {
          await press(ch.el, [900, 1800]);
          const tiles = $$('.cf-sheet .cf-tile.pick:not(.locked)');
          const t = Math.random() < 0.6 ? tiles[tiles.length - 1] : pick(tiles);
          if (t) await press(t, [400, 800]);
          const buy = $('.cf-stick .cf-wide');
          if (buy && !buy.disabled) { say(`grade5 buys a plot: ${txt(buy)}`); await press(buy, [600, 800]); bump('plotsBought'); } else await closeSheet();
        } else { await press(ch.el, [700, 1100]); bump('openedVan'); }
      } catch (e) { say(`ERROR ${e?.message ?? e}`); await sleep(1000); }
    }
  };

  // ------------------------------------------------------------------ the five-year-old
  const kid = async () => {
    for (;;) {
      await sleep(rnd(700, 2300));
      try {
        if (window.__stop) return;
        if (rushPlaying()) { const any = $$('.rs-play .b3, .rs-play .b3t, .rs-play .cf-slot'); const t = pick(any); if (t) { if (t.classList.contains('cf-slot')) t.click(); else { const [x, y] = centre(t); await tapAt(x + rnd(-20, 20), y + rnd(0, 50)); } bump('rushTaps'); } continue; }
        const c = [];
        const add = (els, w, kind) => els.filter(seen).forEach((el) => c.push({ el, w, kind }));
        if (rushCard()) add($$('.rs-card button'), 3, 'rushBtn');
        else if ($('.mk-pop')) add($$('.mk-pop button'), 2, 'popBtn');
        else if (marketOpen()) { add($$('.mk-basket'), 3, 'basket'); add($$('.mk-tab'), 2, 'tab'); add($$('.mk-cat'), 1.5, 'cat'); add($$('.mk-item .cf-buy:not(:disabled)'), 2, 'mkBuy'); add($$('.mk-back'), 1.2, 'back'); }
        else if (sheetOpen()) {
          add($$('.cf-sheet .cf-primary:not(:disabled), .cf-sheet .cf-tile-buy:not(:disabled):not(.alt), .cf-sheet .cf-buy:not(:disabled)'), 4, 'green');
          add($$('.cf-sheet .cf-tile-buy.alt, .cf-sheet .cf-wide:not(.cf-primary):not(:disabled)'), 2, 'gold');
          add($$('.cf-sheet .cf-textbtn, .cf-sheet .cf-close'), 2.5, 'red');
          add($$('.cf-sheet .cf-tile.pick:not(:disabled), .cf-sheet .cf-tile.jar, .cf-sheet .cf-pager button:not(:disabled)'), 1.5, 'tile');
        } else {
          add($$('.cf-say-go'), 6, 'granny');
          add($$('[data-tool="harvest"]'), 6, 'pick');
          add($$('[data-tool="water"]'), 3, 'water');
          add($$('[data-tool="plant"]'), 3, 'sow');
          add($$('.b3.seed.none'), 1.5, 'noseed');
          add($$('[data-boost]'), 4, 'potion');
          add($$('.cf-slot:not(.off)'), 2.5, 'van');
          add($$('.cf-goal.can, .cf-sale'), 3, 'newplot');
          add($$('.cf-menu button').filter((b) => getComputedStyle(b.closest('.cf-menu')).pointerEvents !== 'none'), 1, 'menu');
          add($$('.cf-bell, .cf-sound, .cf-level'), 0.4, 'hud');
          add($$('button').filter((b) => /Back to it|Let.s go|Carry on|Got it/.test(txt(b))), 5, 'card');
        }
        if (!c.length) { bump('nothingToTap'); continue; }
        let r = Math.random() * c.reduce((s, x) => s + x.w, 0);
        const ch = c.find((x) => (r -= x.w) <= 0) ?? c[0];
        bump(`tap:${ch.kind}`);
        if (['pick', 'water', 'sow', 'noseed', 'potion'].includes(ch.kind)) await tapEl(ch.el);
        else if (ch.kind === 'newplot' && ch.el.classList.contains('cf-sale')) await tapEl(ch.el);
        else ch.el.click();
      } catch (e) { say(`ERROR ${e?.message ?? e}`); await sleep(800); }
    }
  };

  window.startPlayer = (who) => {
    window.__stop = false;
    say(`--- ${who} starts (window ${innerWidth}x${innerHeight})`);
    void poll();
    window.__poll = setInterval(poll, 5000);
    void ({ kid, grade5, adult }[who] ?? adult)();
    return 'started';
  };
  window.stopPlayer = () => { window.__stop = true; clearInterval(window.__poll); return 'stopped'; };
  window.report = (n = 40) => ({ t: T(), last, counts, hiddenPlots: hiddenPlots(), log: log.slice(-n), series });
})();
