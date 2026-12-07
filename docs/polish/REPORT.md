# Overnight report: Candy Farm, 7 December

Everything below is live on the test subreddit (r/test_hack_26_dev2, app `test-hack-26-02`) and pushed
on branch `candy`. Open the Candy Farm post on Reddit web; choose **Desktop** in Reddit's window menu
for the 724 × 596 layout it was designed for.

To see it locally with the same window sizes: `npm --prefix candy run phone`, then http://localhost:5210
(choose a size, "In the feed" or "Game open", and a Look).

## What changed, in the order you will meet it

1. **Feed card** (`shots/1-feed-card.png`), in Lunch Bunch's "Reward" look: warm light rays, the chunky
   outlined "Candy Farm" logo, the farm as a floating island rendered in Blender from the game's own
   models (`candy/tools/models/diorama.py`), a red ribbon with today's Daily Rush line-up (or a candy on
   special), one line about your own farm ("2 vans are waiting at your farm"), the town's weekly goal and
   a big green button. New players see Granny Taffy waving.
2. **Intro**: the same rays, logo and island while the game loads (it is the loading screen), then the
   island grows away and the buttons slide in. Shorter on the second visit of the day.
3. **Granny Taffy, the guide** (`shots/2-farm-granny.png`): a farmer made in Blender (three poses: talking,
   pointing, cheering), with a knit shawl, lace collar, glasses with a sparkle, curls and a flower on her
   hat. As you asked, she rises from the bottom-left corner with the screen edge cutting her off at the
   waist; the vans park to her right while she talks. Seven short steps, each waiting for you to do the thing: sow, water, the second plot, wait,
   pick, open the van, load it. A ring and an arrow mark the plot she means. Skippable; never repeats.
   Research and options: `guide-granny-taffy.md`.
4. **Look: Lunch Bunch's "Reward" theme** (as you asked on 7 Dec; `shots/3-seeds.png`, `4-rush-result.png`):
   Baloo 2 and Fredoka, cream panels with a thick orange rim and a solid shadow, rounded chunky buttons
   (green for the main action, warm yellow for the rest), red circle close buttons, the Daily Rush
   headline on a red ribbon, outlined numbers. This replaces the earlier calm look and its sharp corners.
   Buttons still say what they do and the price ("Buy 5 seeds", "Still need 2 lollipops").
5. **Trucks** (`phase-2-trucks.md`): a loading bay along the bottom. Vans (rendered from a Blender model,
   four paints) drive in, park with their order on a tag, and the tag turns green when you have it all.
   Tap a van for its checklist (where each candy is, Buy for what is missing, pay and speed bonus) and
   one **Load** button: crates drop in, coins pop, it drives off. The Daily Rush uses the same bay; there
   a tap loads a full van straight away.
6. **Icons from Blender** (`phase-4-icons.md`): all ten candies, seed sack, pantry jar, market basket,
   stall and the grow-boost bottle are renders of 3D models in the farm's style.
7. **World** (`phase-5-world.md`): the locked land is now a clean square ring, candy is bigger, labels
   sit clear of the candy, picking throws a little burst, melted crops sink.
8. **While you were away**: a card after 5+ minutes away (trucks that came or left, ripe plots, stall
   sales, basket stored).
9. **Sound**: small effects made in the browser (sow, water, pick, coins, a horn when a van arrives).
   Speaker button top left mutes for good.
10. **Candy Co-op**: sell stored candy at half price from the Pantry, so surplus is never wasted.
11. **Granny's tips** after the tour: one short tip, once each, at the moment it applies (land you can
    afford, a new candy at level up, a van that gave up, today's Daily Rush, a full pantry).
12. **Daily headline on the feed card**: "Today: Candy canes sell +14%", or the day's Daily Rush line-up.
13. **Buying land** glides the camera toward the new plot. The Daily Rush frames its whole field on
    narrow windows.
14. **Pine woods** around the farm (zoom out to see them), kept clear of the land you can buy next.
15. **The swipe "knife"**: dragging a bubble across plots leaves a trail that follows your finger (white
    slash for picking, blue for watering, wheat for sowing).
16. **Town**: a new menu button. Visit other Redditors' farms (most recently active first), read-only with
    drag and zoom. Granny Taffy's own 16-plot farm is always there, so a lone judge has something to
    visit on day one (game-made content, labelled as hers, never fake players).
17. **Help a neighbour**: on someone's farm, tap a thirsty plot to water it for them (five a day, +2 coins
    each); they see who helped on their welcome-back card. The Town list shows how many plots on each farm
    are thirsty and puts those farms first; on a visit, only the thirsty plots show a water drop.

18. **From a judge-style critique of the screenshots**: "van" everywhere (it said truck in some places),
    one for-sale sign with its price instead of a sign on every locked tile, a compact Seeds list,
    clearer buttons ("Buy 5 seeds", "Buy 2", "Skip this van" asks once), a countdown to the next Rush,
    your rank in the shared comment, Granny presenting the Rush and reacting to your stars.

19. **Weekly town goal**: every van anyone fills counts toward 200 a week, shown on the feed card and in
    Town. **New farms** start with the gumdrops already growing (no bare dirt on the first screen).
    A toast tells you when a neighbour waters your plot while you play.

## Bugs found and fixed
- The intro never told the game it had finished, so later cards (like "while you were away") never
  showed. Fixed.
- The game sent the clock to the server every second; now every 5 s (real actions still go at once).
- From the stress test (bot plays the real rules for simulated weeks, `candy/tools/sim/economy.ts`,
  27 tests): up to 28% of trucks at level 8+ could not be grown in time (now 0%); a broke farm could get
  stuck (Granny now leaves seeds); malformed actions could corrupt a farm (now refused); levels ran out in
  about 2 hours (later levels now take longer).
- Pointer capture could throw on some browsers and break a tap; guarded.
- Game script 283 → 246 KB gzipped (pictures are separate cached files now).
- From a code review of the night's work: a failed model download could freeze the intro (now retries
  and falls back); a crafted Daily Rush could pump its score by storing and selling to the Co-op (now
  refused in the Rush); the hint and Granny covered the basket (now move up); three smaller fixes.
- From a second review of the town and helping code: watering a neighbour's plot used to rewrite their
  whole farm, which could lose their own progress in a race; help now waits in a queue their own next
  load applies. Also: your farm pauses while you visit; failed helps no longer count; visits reveal only
  plots, vans filled and level; one bad save can no longer break the town list.

## Measured on Reddit (from the size report in the logs)
Feed card 602 × 512. Game window 375 × 596 at first ("Mobile" in Reddit's menu), 724 × 596 on "Desktop".
The app cannot choose Reddit's Desktop/Mobile setting, so both layouts work.

## For you to do before the deadline (8 Dec, 6 pm Pacific)
- Look through it on Reddit web and your phone; tell me what to change.
- Create the final app with its permanent name and install it on a public subreddit for judges.
- Record the under-one-minute video (shot list in `docs/devpost-draft.md`).
- Fill in Devpost from `docs/devpost-draft.md` and submit. I have not submitted anything.
