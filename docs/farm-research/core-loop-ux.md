# Core loop UX: planting, watering, harvesting, delivering (touch, phone portrait)

*Research note, 6 Dec 2026. For the candy farm (`docs/candy-farm.md`). Target: a Reddit post, phone in portrait, touch only, 1–5 minute visits.*

**How to read the labels**
- **[Verified]**: I opened the cited page and it says this.
- **[Snippet]**: seen only in a search-result excerpt. The page itself was blocked (Fandom wikis returned "402" or a bot check, which I did not try to get around).
- **[Unverified]**: my own knowledge of the game, or a community claim I could not confirm. Check it on a device before relying on it.

---

## 1. How shipped farm games do it

### Hay Day (Supercell, 2012)
- **Planting [Verified]:** tap an empty plot, then pick a crop. Then "drag the crop around the plots until all of the empty plots have seeds planted in them" (Gamezebo).
- **Harvesting [Verified]:** tap one ripe plot, then the sickle icon that pops up. Hold the sickle and "drag across the entire group of crops" (Gamezebo).
- **Yield [Verified]:** each crop planted gives two back ("double its yield upon harvest", iMore).
- **Why it worked [Verified]:** the team says touch controls "for simple actions like weeding or sowing crops" were the twist that made them believe in the game (PocketGamer.biz, 10-year retrospective). Supercell's CEO: swiping controls that copy farm actions "make the genre more engaging and fun" (PocketGamer.biz studio profile).
- **No watering step [Unverified, but well known]:** Hay Day crops grow on a timer alone.
- **Growth and readiness [Unverified]:** crops show visible growth stages on the plot. Tapping a growing plot shows the time left and a pay-to-speed-up button. Ripe crops look full-grown. No source I could open describes this.
- **Order board [Snippet]:** orders are paper notes pinned to a board. When you hold everything an order needs, the note gets a green check mark and the truck can ship it. Orders are all-or-nothing, and you can bin one and wait for a replacement (Hay Day Fandom wiki, search excerpt only).
- **Have/need counts [Unverified]:** each item in an order shows how many you own next to how many it needs.
- **Storage [Verified]:** harvested crops go to the silo, and made goods go to the barn. Running out of space is a regular problem (Pocket Gamer).

**Hay Day plant-to-harvest cost [derived from the verified steps]:** for any number of plots, 1 tap + 1 drag to plant, then 1 tap + 1 drag to harvest. That is about **4 touches per cycle, however many plots**.

### Township (Playrix)
- **Planting [Verified]:** select an empty field, drag seeds onto it, and "slide it across other fields" without lifting your finger.
- **Harvesting [Verified]:** drag the sickle onto a ripe field, then "move across other fields to harvest them too". **Double-tapping** a single ripe field also collects it.
- Source: Playrix help centre.

### Supermarket Village (Codigames) [Verified]
Same pattern: tap a plot, pick a seed, drag over plots. When ripe, tap a plot, pick the sickle, drag over plots. The harvest goes straight to the warehouse.

### FarmVille 2: Country Escape (Zynga)
- **Watering [Verified]:** you "use the dragging motion to water crops, feed animals, or supply buildings". The can refills every 20 sprinkles (Pocket Gamer review).
- **Orders [Verified]:** a Farm Orders board shows nine requests that change over time.
- **Feedback [Verified]:** buildings "moo" when items are ready. The reviewer also found the "tiny pop-up buttons" easy to mis-tap. This is a direct warning about small targets.

### Stardew Valley (mobile)
- **Controls [Unverified]:** you tap a tile to use the right tool, and hold to repeat. The official wiki page returned 403.
- **Harvesting [Unverified, forum]:** players on the official forum complain that on mobile you "tap every single plant", which makes big farms tedious.
- **Lesson:** tapping one tile at a time doesn't scale. Every Hay Day-style game avoids it with a drag across plots.

### Animal Crossing: Pocket Camp
- **Fruit [Verified]:** you shake a tree to drop fruit, and the tree then has a cooldown of about 3 hours (Gameranx). This is one-tap harvesting of a single object, not plots.
- **Status [Verified]:** the online game shut down on 28 Nov 2024 and was replaced by a paid offline "Complete" edition (Nintendo support). It is a weak reference now.

### Farm Heroes Saga [Unverified]
This is a match-3 puzzle game with a farm theme. It has no plots and no plant/harvest loop, so it is not a useful model for our touch loop. Its feedback style (collect counters on a goal bar that tick down as matched pieces fly to them) is a good model for our van's have/need slots.

### The common pattern across these games
1. Pick the action once: tap a plot, then a tool.
2. Apply it with **one continuous drag across many plots**.
3. Collected goods go to storage automatically.
4. Orders compare what you own with what is needed, then ship all at once.

---

## 2. Guidelines from reliable sources

### Touch target size
| Source | Minimum | Notes |
|---|---|---|
| Apple design tips [Verified] | 44 × 44 pt | "Create controls that measure at least 44 points x 44 points" |
| Google / Material, Android accessibility help [Verified] | 48 × 48 dp | "separated by 8dp of space or more" |
| web.dev (Google) [Verified] | ~48 CSS px | Says this is "around 9mm". Space targets "about 8 pixels apart" |
| NN/g [Verified] | 1 cm × 1 cm | A physical size. "fat fingers are not the real culprit; the blame should lie on the tiny targets" |
| WCAG 2.2 SC 2.5.8, AA [Verified] | 24 × 24 CSS px | A legal floor, not a comfort target. AAA (2.5.5) asks for 44 × 44 |
| Steven Hoober, UXmatters 2017 [Verified] | 7 mm at the centre, 12 mm at the corners | ~10 mm buttons work well, ~20 mm when walking. Make things "about 20% larger" |

**Converting to CSS px (my arithmetic):** a 375 px-wide phone (iPhone SE size) is about 58.5 mm wide, so 1 mm ≈ 6.4 CSS px.

| Physical size | CSS px |
|---|---|
| 7 mm | ≈ 45 px |
| 10 mm | ≈ 64 px |
| 12 mm | ≈ 77 px |

### Thumb reach and screen position
- **Hoober's field study [Verified]:** 1,333 observations. 49% of people held the phone one-handed, 36% cradled it (held in one hand, tapped with the other), and 15% used both hands.
- **Hoober's 2017 update [Verified]:** he withdrew his own famous "thumb zone" drawings. People actually "touch the center of the screen", faster and more accurately. Accuracy is worst at the edges and corners.
- **Layout advice [Verified]:**
  - Put primary actions in the middle half to two-thirds of the screen.
  - Put a few secondary items along the top and bottom edges.
  - Make the whole row or card tappable, not just the icon.
  - Keep irreversible actions away from frequently used controls.
- **What this means for us:** the farm, which is where the real touching happens, belongs in the middle. The bars at the top and bottom should hold few, large targets.

### Gestures and accessibility
- **WCAG 2.5.1 Pointer Gestures (level A) [Verified]:** anything done with a path gesture, such as a swipe, must also work with a single pointer without the path, for example a tap.
- **For us:** a swipe across plots is fine, as long as **tapping one plot does the same action to that plot**.
- **Finger occlusion [Verified]:** a Game Developer touch-design post found that "players' hands blocked too much of the screen". Show feedback above or beside the finger, not under it.

### Web platform facts that affect the build
- **`touch-action: none` [Verified, MDN]:** this stops the browser from panning or zooming that element, so our pointer handlers get the gesture. It must be set before the gesture starts, and it disables page zoom on that element.
- **Our own brief already rules:** no gesture capture in the inline feed card. Play happens in the expanded view.
- **Feed scroll conflicts [Unverified, community]:** devs report that in-game drags fight the feed's scroll in the inline view. A Reddit admin post says the expanded "focus" view supports native gestures.
- **Vibration API [Verified, caniuse]:** not supported in iOS Safari, but supported in Chrome for Android. On iOS, haptics will silently do nothing. Never rely on them alone.

### Game feel and "juice"
- **Swink [Verified]:** Steve Swink's *Game Feel* (2008) defines game feel as "real-time control of virtual objects in a simulated space, with interactions emphasized by polish" (Wikipedia).
- **"Juice It or Lose It" [Verified]:**
  - Martin Jonasson and Petri Purho, GDC Europe 2012, Independent Games Summit (GDC Vault).
  - They took a dull Breakout clone and added tweening, squash and stretch, particles and sound, live on stage.
  - Jonasson describes juicy things as ones that "wobble, squirt, bounce around", and calls juice "maximum output for minimum input" (Game Developer write-up).
  - Purho: without that response, a game "feels off" even with weak graphics.
- **Polish techniques [Verified, Wikipedia]:**
  - animation (squash and stretch);
  - particles;
  - sound;
  - screen shake and slow motion;
  - vibration.
- **For a calm farm game:** use squash, stretch, pops, flying counters and sound. Keep screen shake very small, or leave it out.

### Onboarding
- **NN/g [Verified]:**
  - Professionals "avoid creating app onboarding whenever possible".
  - It's "often more effective to train users by showing them tips in context".
  - NN/g does not recommend swipe-through "deck-of-cards" tutorials.
- **NN/g's study [Verified]:** 70 users. Those who read a tutorial succeeded 91% of the time, and those who skipped it 94%. The difference was not significant, but tutorial readers rated the tasks harder.
- **Our brief already says the same:** "hints in context, never a wall of text."

---

## 3. Recommendations for our loop

### 3.1 Gesture model: one context-sensitive stroke, not tool selection

Hay Day and Township need two steps: tap a plot, then pick a tool from a pop-up. That pop-up step is the part we can remove. **The first plot your finger touches decides the action for the whole stroke:**

| First plot touched | Stroke does | Applies only to plots that are |
|---|---|---|
| Empty | Plant the current seed | Empty |
| Planted but dry | Water | Dry |
| Ripe | Harvest | Ripe |
| Growing and watered | Nothing (shows time left) | — |

**Why this is safe:**
- A stroke never does two different things. Starting on a ripe plot can't accidentally plant a neighbouring empty plot.
- This is the same "one action, swept across many plots" model that every verified game uses.
- It drops the tool-picking tap.

**Supporting rules:**
- **Single tap does the same action to one plot.** This meets WCAG 2.5.1 and serves people who don't discover the swipe.
- **Seed choice:** a seed chip in the bottom bar shows the current seed. Default it to whatever the waiting van needs most. Tap it to switch. Planting never opens a menu.
- **Pan vs stroke:**
  - One finger that starts on an actionable plot is a farm stroke.
  - One finger that starts on grass, paths or a non-actionable plot pans the map.
  - Pinch zooms.
  - Lock the decision after the first ~8 px of movement.
  - This matches how Hay Day and Township behave: drags start from a selected plot.
- **Fast swipes:**
  - Pointer samples can skip cells, so fill in the cells along the line between consecutive `pointermove` points.
  - Use `setPointerCapture` and `touch-action: none` on the farm canvas (expanded view only).
- **Show the action icon** (seed, can or sickle) about 40 px above the finger, so the hand doesn't hide it.
- **Per-candy harvest gestures** (snap, pluck, shake) in `candy-farm.md` conflict with a multi-plot stroke and with WCAG 2.5.1.
  - Recommendation: make them the animation that plays as the stroke passes each candy, not a different required gesture.
  - If one is kept as a real gesture, make it an optional bonus (for example a "perfect pick"), never the only way to harvest.
  - This also replaces the ring menu planned in `candy-farm.md` for the core loop. A ring menu can stay for rare actions like fertiliser.

**Touches per cycle:**

| Game | Plant | Water | Harvest | Total for N plots |
|---|---|---|---|---|
| Hay Day | tap + drag | — | tap + drag | ~4 touches |
| Stardew mobile | per tile | per tile | per tile | ~3N taps (forum claim) |
| **Ours** | 1 stroke | 1 stroke | 1 stroke | **3 strokes** (+1 tap only to change seed) |

### 3.2 Plot size on a 375 px-wide screen
- **Hit cell: 64 × 64 CSS px** (≈ 10 mm, Hoober's comfortable size) at the default zoom.
- **Drawn tile:** about 56 px, with the gap drawn inside the cell. The whole 64 px cell is the hit area, so a stroke has no dead gaps.
- **Width:** 5 columns = 320 px, which leaves about 27 px of margin each side. The edges are where touch is least accurate, so that margin helps.
- **Zoom limits:** clamp pinch zoom so a cell never drops below 48 px (Google's minimum), and never goes above about 96 px.
- **Starting layout:** begin new players on a 3 × 2 or 3 × 3 patch centred in the farm area, in the zone Hoober found most accurate.

### 3.3 Screen layout (portrait, top to bottom)
Exact heights depend on Reddit's expanded view, which I could not measure here.

1. **Top HUD, ~44 px:** coins and level. Few targets, display only.
2. **Farm, the remaining middle:** pannable and zoomable. This is where nearly all touches happen, matching Hoober's centre finding.
3. **Van dock, ~96 px tall, full width, just above the bottom bar:**
   - Vans "park" here.
   - Each van is one big card, at least 64 px tall and the full slot width, and the whole card is the tap target.
   - Tap a van to load it from the shed and basket. Drag-a-crate-to-van is an optional extra, never required.
4. **Bottom bar, ~56 px plus the safe area:**
   - basket, with a count;
   - seed chip;
   - Shed;
   - Market.
   - At most 4–5 items, each at least 48 px.
   - Put the basket at the left or centre so harvested crates fly down toward it, and their path crosses the van dock on the way.

Keep the van dock and bottom bar visually separate, with at least 8 px of space, so a tap meant for the basket doesn't load a van.

### 3.4 Progress indicators

**Plots:**
- **Growth:** show 3–4 art stages (seed → sprout → half → ripe). This always-visible cue needs no text.
- **Timer:** while a finger presses a growing plot, show a thin countdown ring and "0:42". Don't keep rings on every plot, which gets noisy.
- **Dry:** paler soil plus a small droplet bubble above the plot. The bubble is the call to action.
- **Ripe:**
  - a gentle idle bounce, a sparkle every few seconds and a slightly brighter tile;
  - the very first time, a one-line contextual hint ("Swipe across ripe candy to pick it").

**Vans:**
- **Slots:** each order item shows an icon plus **have/need, like "2/3"** (in the style of Hay Day's order board and Farm Heroes' goal counters).
  - The number turns green with a check when complete.
  - The van glows and shows "Ready" when every slot is complete (Hay Day's green-check idea).
- **Countdown:**
  - a bar draining across the van card plus "4:12";
  - it changes colour in the last 20%;
  - it pulses only in the last ~10 seconds of a short timer.
  - The top HUD repeats only the nearest van's time.

**Basket and shed:** show a count badge that ticks up as crates land. Show the freshness ring, already designed in `candy-farm.md`, on the crates.

### 3.5 The five feedback moments to polish first
In priority order. These are where the "maximum output for minimum input" principle pays most.

1. **The harvest stroke.** Each ripe candy the finger crosses:
   - squash-stretches and pops (about 120 ms);
   - plays its snap/pluck animation;
   - plays a short "tick" whose **pitch rises one step per plot in the same stroke** (an extra idea of mine, not from the sources);
   - leaves a soft trail behind the finger.

   This is the moment players repeat most.
2. **Crates flying to the basket.**
   - Crates arc from each plot to the basket in the bottom bar, staggered by about 50 ms.
   - The basket squashes as each one lands, and its counter ticks up per crate, not all at once.
3. **Loading a van.**
   - Crates fly from the basket or shed into the van's slots.
   - Each slot's "2/3" ticks with a small bump.
   - A completed slot flips to a green check with a short chime.
4. **The van leaving and paying.**
   - When the order is full: a honk, the van squashes down and springs up, then drives off-screen.
   - A burst of coins flies to the coin counter in the top HUD.
   - The counter rolls up rather than jumping.

   This is the payoff of the whole loop.
5. **Plant and water strokes, as confirmation.**
   - Planting: a soil puff and a seed "plip" per plot.
   - Watering: a splash and a soil colour change per plot.
   - These tell the player the stroke registered.
   - Failure is quiet but clear. Touching a growing plot shows its timer, and a van leaving unfilled gets a gentle "missed" animation, not a punishing one.

**Sound and haptics:**
- Use Web Audio, with sounds unlocked on the first tap.
- Haptics with `navigator.vibrate` work on Android only and do nothing on iOS Safari, so treat them as a bonus.
- Respect `prefers-reduced-motion`: shorter arcs, no bounce.

### 3.6 Onboarding without text walls
- **First visit:** a ripe lollipop patch and a waiting van (as in `candy-farm.md`).
  - A looping ghost finger shows the swipe across the ripe plots, with one line of text.
  - When the player does it, the hint disappears and the next hint appears in place, next to the plots or the van.
- **One hint at a time, each tied to the object it is about:**
  1. swipe to harvest;
  2. tap the van to load;
  3. swipe the empty plots to plant;
  4. swipe to water.

  No deck of cards, no modal (NN/g).
- **Discovering the swipe:** the tap alternative means a player who never discovers the swipe can still play. If someone taps 3 plots one by one with the same action, show the swipe hint once more.

---

## Recommendations for phase 1

1. **Use one context-sensitive stroke.**
   - The first plot touched (empty, dry or ripe) picks plant, water or harvest for the whole stroke.
   - The stroke only affects plots in that same state.
   - No tool menu for the core loop.
2. **A single tap does the same action to one plot.** This meets WCAG 2.5.1 and is the fallback for anyone who doesn't swipe.
3. **Pick the seed with a chip in the bottom bar, not a menu.** Default it to what the waiting van needs.
4. **Separate pan from stroke by where the finger starts.**
   - On an actionable plot, it is a stroke. Anywhere else, it pans. Pinch zooms.
   - Lock the decision after ~8 px of movement.
   - Fill in skipped cells between pointer samples.
   - Use `touch-action: none` and pointer capture, in the expanded view only.
5. **Size plots as 64 × 64 CSS px hit cells** (≈ 10 mm), with a drawn tile of about 56 px.
   - 5 columns fit across 375 px with edge margin.
   - Clamp zoom so cells stay between 48 px and about 96 px.
6. **Lay out the screen in four bands:**
   - top HUD (~44 px, display only);
   - farm in the middle;
   - van dock (~96 px, one big tappable card per van);
   - bottom bar (~56 px plus the safe area, 4–5 items of at least 48 px: basket, seed chip, Shed, Market).

   Keep at least 8 px between the dock and the bar.
7. **Load vans with one tap.**
   - Tapping a van pulls matching crates from the basket and shed.
   - Dragging a crate onto a van is optional.
   - The order ships automatically when every slot is full.
8. **Use these progress cues:**
   - 3–4 growth-stage sprites per candy;
   - a countdown ring only while a growing plot is pressed;
   - a droplet bubble on dry plots;
   - a bounce and sparkle on ripe plots;
   - "have/need" counts with green checks on van slots;
   - a draining bar and mm:ss on each van, changing colour in the last 20%.
9. **Polish these five moments first, in this order:**
   1. the harvest stroke (pop, squash, rising-pitch ticks, trail);
   2. crates flying to the basket with a per-crate counter tick;
   3. crates filling van slots ("2/3" bumps, check plus chime);
   4. the van leaving (honk, spring, drive off, coins flying to the HUD with a rolling counter);
   5. plant and water confirmation (puff, plip, splash, soil colour change).
10. **Teach with contextual hints only:**
    - a ghost finger and one line of text on the real ripe plots;
    - one hint at a time, each removed when the player does the action;
    - no tutorial cards.
11. **Treat haptics and sound as extras.**
    - Haptics work only on Android, so iOS gets none.
    - Unlock audio on the first tap.
    - Honour reduced motion.
12. **Check on a real phone (owner's on-Reddit test):**
    - that strokes in the expanded view don't scroll the feed or the page;
    - the real height of the expanded view, to finalise the band heights.

---

## Sources
- Gamezebo, Hay Day walkthrough: https://www.gamezebo.com/walkthroughs/hay-day-walkthrough/
- iMore, Hay Day tips (yield doubles): https://www.imore.com/hay-day-top-six-tips-tricks-and-cheats
- PocketGamer.biz, 10 years of Hay Day, part one: http://www.pocketgamer.biz/supercell-looking-back-10-years-of-hay-day-part-one/
- PocketGamer.biz, Supercell studio profile: https://www.pocketgamer.biz/the-developer-that-fell-in-love-with-ipad-supercell-a-studio-profile/
- Pocket Gamer, Hay Day getting-started tips (silo and barn): https://www.pocketgamer.com/hay-day/hay-day-getting-started-tips-hints
- Hay Day Fandom wiki, Truck Orders (search excerpt only, page blocked): https://hayday.fandom.com/wiki/Truck_Orders
- Playrix Township help, fields: https://playrix.helpshift.com/hc/en/3-township/faq/152-how-can-i-get-more-fields
- Codigames Supermarket Village help: https://codigames.helpshift.com/hc/faq/650-how-to-plant-and-harvest-crops-1666100656
- Pocket Gamer, FarmVille 2: Country Escape review: https://www.pocketgamer.com/farmville-2-country-escape/review/
- Stardew forum, mobile controls thread (community, not opened in full): https://forums.stardewvalley.net/threads/mobile-touch-controls-rework-quality-of-life-improvements.15044/
- Gameranx, Pocket Camp fruit: https://gameranx.com/features/id/129195/article/animal-crossing-pocket-camp-how-to-collect-fruit-collectibles-guide/
- Nintendo support, Pocket Camp end of service: https://en-americas-support.nintendo.com/app/answers/detail/a_id/66115/
- Apple design tips (44 pt): https://developer.apple.com/design/tips
- Google Android accessibility help (48 dp, 8 dp): https://support.google.com/accessibility/android/answer/7101858
- web.dev, accessible tap targets: https://web.dev/articles/accessible-tap-targets
- NN/g, touch target size: https://www.nngroup.com/articles/touch-target-size/
- W3C, WCAG 2.2 Target Size (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
- W3C, WCAG 2.2 Pointer Gestures: https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures
- Hoober, How do users really hold mobile devices (UXmatters, 2013, with the 2017 note): https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php
- Hoober, Design for Fingers, Touch and People, part 3 (UXmatters, 2017): https://www.uxmatters.com/mt/archives/2017/07/design-for-fingers-touch-and-people-part-3.php
- Game Developer, Nine touch designs (finger occlusion): https://www.gamedeveloper.com/design/nine-touch-designs-for-twenty-twelve
- Wikipedia, Game feel (Swink's definition, polish techniques): https://en.wikipedia.org/wiki/Game_feel
- GDC Vault, Juice It or Lose It: https://gdcvault.com/play/1016487/Juice-It-or-Lose
- Game Developer, Is your game juicy enough?: https://www.gamedeveloper.com/design/video-is-your-game-juicy-enough-
- NN/g, mobile app onboarding: https://www.nngroup.com/articles/mobile-app-onboarding/
- NN/g, mobile tutorials study: https://www.nngroup.com/articles/mobile-tutorials/
- MDN, touch-action: https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action
- MDN, Navigator.vibrate: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate
- caniuse, Vibration API: https://caniuse.com/vibration
- Devvit community notes on feed-scroll conflicts and focus mode (unverified, community): https://devpost.com/software/rahasya and https://r.darklab.sh/r/Devvit/comments/1imfy6t/devvit_0117_the_next_step_for_web_views
