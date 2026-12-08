# The Candy Lab

Redditors invent candies; the town votes; the winner grows on every farm the next day. Built 8 Dec 2026.

## What a player sees

- **Lab** button in the menu (a flask), from the moment the first van is loaded. A red "!" until today's
  candy is made.
- **Make:** drop up to three candies into the flask. The order decides the part each one gives: the
  first is the base (its own shape, a lollipop brings its stick), the second stacks on top, smaller, the
  third is a finish (little pieces of it sprinkled over). A fourth candy bounces off. "Throw it all in"
  brews a random Mystery Mix. Mix → it brews for a couple of seconds → the candy pops out turning on the
  bench, with its recipe under it and a swap button (swaps the first two and brews again). Then two
  colours (swatches, or any colour from two sliders), a pattern (plain, stripes, dots, swirl, drawn on
  the 3D candy itself) and a three-word name from word pickers (no typing, so nothing to moderate).
  **Enter taste test**: one candy per player per day; an exact copy of a candy already entered (same
  mix, colours and pattern) is refused.
- **Taste test:** today's Candy of the Day across the top, then the cards: candy, name, inventor, hearts.
  Three votes a day, never your own. Granny Taffy enters three candies of her own every day, so a judge
  alone in a quiet subreddit still has something to vote on. A "closes in" pill counts down. Past
  winners are listed underneath.
- **The Candy of the Day** (yesterday's winner), on every farm: three free seeds, its own tile at the
  top of Seeds ("by u/…", "vans pay double for it today"), first in the New plot picker, its real shape
  and pattern growing in the plot and on every icon (plot bubbles, van tags, jars), vans pay double for
  it, the inventor earns a royalty (one coin per crate anyone delivers, 200 a day at most, paid into
  their coins with a line in the bell). When the day turns, leftover crates in the pantry are bought by
  the Co-op at full price (a line in the bell); unsown seeds carry over.
- **Reddit:** the daily post is titled "Taffy Town Day N: <name> by u/<inventor> is today's Candy of the Day",
  the app pins a comment naming them, and the feed card's ribbon says "Today's candy: … by u/…".

## The clock

A contest is one UTC day. It closes at **00:00 UTC = 7 pm Eastern = 4 pm Pacific**. The daily job
(`/internal/scheduler/daily-post`, 00:05 UTC) settles the winner and makes the post; if it has not run
yet, the first player to open the Lab or a farm settles it. A vote or an entry after the close lands in
the next day's contest. Winner: most votes; a player's candy beats Granny's on a tie, then the earlier
entry. With no player entries, Granny's candy wins, so there is always a Candy of the Day.

## Where it lives

- Rules: `candy/src/shared/farm/lab.ts` (recipes, names, Granny's entries, the winner, the clock),
  `candies.ts` (the `special` candy: grow 40 s, price 14, seed 2; `GROWN_IDS` are the ten real ones),
  `rules.ts` (`vanUnit` double pay, `newDay`, `stats.special` for royalties, `Farm.cotd`).
- Server: `candy/src/server/lab.ts` (`/api/lab`, `/enter`, `/vote`, `candyOfTheDay`, `payRoyalty`,
  `dailyPostText`), `farm.ts` (`prepareFarm` calls `newDay`; `/act` pays royalties; `/card` carries
  `cotd`), `posts.ts` (the post title and pinned comment).
- Client: `candy/src/client/farm/lab.tsx` + `lab.css` (the screen), `recipeart.tsx` (a candy's picture
  from its recipe), `field3d/batch.ts` (`LookBatch`: instanced parts with two colours and a pattern,
  the shader that paints them), `field3d/plants.ts` (`inventionBody`, `makeInventionPlant`),
  `field3d/labstage.ts` (the turning preview and the icon painter), `art.tsx` (`CandyArt` for
  `special`), `util.ts` (`candyName`, `buyerName`).
- Art: `candy/tools/models/lab.py` renders `img/lab/flask.webp` and `img/lab/bg.webp` (prints the
  flask's inside outline and the bench line, pasted into `lab.tsx` as `FLASK_INSIDE`, `FLASK_BASE`,
  `BENCH_TOP`, `SHELF_BOTTOM`); `icons.py` renders the `lab`, `vote` and `hall` menu icons.

## Testing it

- Unit tests: `npm run test:unit` (`lab.test.ts` in shared and server).
- A whole day in a real browser against the local server (`npm run local -- 5211` first):
  `node tools/playtest/day.mjs 5211` → enters, votes, the close, the post, the next morning, royalties.
  Pictures in `tools/playtest/runs/day/`.
- Tomorrow by hand: add `&skew=86400` to any local game URL (the server's clock moves a day).
- The look: `game.html?demo=full` has a Candy of the Day growing, in Seeds, on a van and in the pantry.
- The bot playtest (`node tools/playtest/play.mjs --run x --minutes 20`) visits the Lab once a session
  (the adult carefully, the ten-year-old by tapping).
