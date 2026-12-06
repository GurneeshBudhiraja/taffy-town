# Farm game: shortlist (6 Dec 2026)

Built from the four research notes in this folder:

- `past-entries.md`: what Reddit hackathons have already seen and rewarded
- `timers-and-loops.md`: how shipped games set timers
- `social-and-platform.md`: async social play, and what Devvit can do
- `twists-and-concepts.md`: unusual farm games and 12 raw concepts

The owner's brief: players plant seeds and deliver. Crops take real time to grow and trucks leave and come back on timers, which is what brings players back. There is a daily challenge.

## What the research settled

Devpost pages for Peak Farms, Flip Freight, Daily Sprout and Larderwood were checked in a browser on 6 Dec. Hearthvale's prize was checked on Phaser's winners page.

- **Farm games rarely win here.** In Reddit's past game hackathons only one farm game has won anything: Hearthvale, an Honourable Mention ($1,000). Every top prize went to puzzles, word games or games where players make the content.
- **This round is crowded.** It already has farm entries that are well built:
  - Peak Farms: a garden that keeps growing, crossbreeding, borrowing pollen from other players, and "judge tools" to skip ahead.
  - Daily Sprout: a companion-planting daily puzzle, and a community harvest meter.
  - Larderwood: a food-forest idle game, where a season is a real week and kitchens buy what's in season.
  - One Season and Sari's Kebun.
- **Trucks are partly taken.** Flip Freight is a daily truck-packing puzzle, but its trucks never leave and come back.
- **Still open, as far as we could find:**
  - trucks that really leave and come back on a real clock;
  - one departure time shared by the whole subreddit;
  - orders that come from other players. Hearthvale planned this and never shipped it.
- **We can't send notifications.** Reddit apps have no reliable "your truck is back" message. Push notifications are a gated beta, and messaging players is restricted. Players come back because of the daily post and the feed card, which shows their own farm's state.
- **Timer rules from shipped games:**
  - The first session needs three loops with no waiting.
  - Use three tiers: under 3 minutes, 10–30 minutes, and 2+ hours or overnight.
  - Overnight things finish at the daily reset, not after a fixed number of hours.
  - Nothing withers, and streaks never drop to zero.
  - Coming back shows "while you were away": who helped, what the truck brought, how the community order went.

**Ruled out because others already do them:**

| Idea | Who already has it |
|---|---|
| Crossbreeding or seed libraries | Peak Farms |
| Companion-planting puzzles | Daily Sprout, Larderwood |
| A shared tap-to-grow garden | The Grove, and 10+ others |
| A shared village market | Hearthvale |
| Seasons that last a real week | Larderwood |
| A pet the community keeps alive | 15+ entries |

## Four concepts

### A. The Five O'Clock Truck (recommended)

*Every evening one truck leaves your subreddit's farm road with whatever the community loaded. Tomorrow it comes back with the town's reply.*

**Loop:**
1. Grow crops on your own plot, on real timers.
2. Pack crates for today's order sheet.
3. Load them onto the shared truck before it leaves at a fixed time.
4. The truck comes back as the next day's post, with the takings, a letter from the town, and the next order.

**The twist: freshness.** Each crop is at its best only for a short window after it ripens, and the truck takes only fresh produce. The daily puzzle is planning: "pumpkins take 3 hours and carrots 10 minutes. What do I plant now so it's all fresh at 5?" The real timers are the puzzle, not a wall.

**Timers:**

| What | How long |
|---|---|
| Starter crop | 20 s |
| Second crop | 90 s |
| Your own van to the nearby market, first trip | 40 s |
| Your own van, later trips | 1–2 h |
| Mid crop | 10–20 min |
| Long crop | 3 h |
| Overnight crop | ready at the daily reset |
| Shared truck | leaves once a day, back the next day |

**Daily challenge:** today's order is the same for everyone and comes with a rule, for example "the fair wants 40 pumpkins, nothing older than an hour". Scoring is by freshness and fill, and everyone gets the same order sheet.

**Community:**
- Everyone fills the same truck, and each crate is stamped with the name of whoever packed it.
- Request crates: post what you're short of, other players fill it, and their names ride home on your truck.
- The town's letter quotes the best crate.

**A lone judge's first minute:** a practice run by the house truck. Starter crops ripen in 20 seconds; you pack a crate, watch the truck drive off, and see it come back 40 seconds later with a postcard and coins. Then the real truck's countdown and today's order appear.

**Closest entries and how we differ:**
- Hearthvale also has a shared economy, but no trucks or orders.
- Flip Freight also has trucks, but as an instant packing puzzle; ours leave on a real clock.

### B. Rolling Acre

*Your farm is on the back of a truck driving a real route. Plant for the town you'll reach when the crop ripens.*

**Loop:**
1. Look at today's route: 3–4 towns at fixed real times, each wanting different produce.
2. Plant on the truck bed, aiming each crop at a town.
3. While you're away the truck arrives and sells whatever is ripe. Unripe crops ride on, and over-ripe ones spoil.

**Daily challenge:** a new route and new town demands, the same for everyone.

**Community:**
- Everyone drives the same route, so town prices move with what everyone sells.
- Players leave notes on each town's noticeboard for those behind them, like "Millbrook is sick of carrots".

**A lone judge's first minute:** the first stop is 60 seconds away, with starter crops. They'd have to wait about an hour for the second stop.

**Strengths and risks:** it's the most memorable one-line idea, and nobody has a moving farm. It's also the hardest for a judge to see fully in one session.

### C. Wardian

*You ship live plants in glass cases by truck, and they keep growing on the road. How you pack the case decides what arrives alive and in bloom.*

**Loop:** pack a case with light, water and spacing in mind, send it, and the arrival report shows how each plant did.

**Daily challenge:** today's destination and journey, such as a long dark tunnel or a hot desert road.

**Community:** you receive a case another player packed, unpack it, and rate it.

**Strengths and risks:** it's unusual and well suited to trucks. Packing is close to Flip Freight's game, though, so the difference has to be the living plants, not fitting shapes.

### D. Farm to Lunch (keeps Lunch Bunch)

*The subreddit's shared garden grows what's served at tomorrow's Lunch Bunch.*

**Loop:** solve today's seating puzzle, which grows the community garden. What gets harvested decides tomorrow's dishes, guests and food wishes.

**Strengths and risks:** it keeps a finished, working puzzle, but it's the least like the farm you described.

## Judge review

Ratings are out of 5, against the four equally weighted judging criteria.

| | Fun in one sitting | Polish risk | Reddit-y | Daily content | Notes |
|---|---|---|---|---|---|
| A. Five O'Clock Truck | 4 | medium | 5 | 5 | Open space; your own loop |
| B. Rolling Acre | 3 | high | 4 | 4 | Most memorable; hardest to show a judge |
| C. Wardian | 4 | medium | 3 | 4 | Packing is close to Flip Freight |
| D. Farm to Lunch | 5 | low | 4 | 4 | Keeps Lunch Bunch; least farm |

Whichever we pick:
- We build our own "judge tour" and a skip-ahead-a-day control, as Peak Farms did.
- Every timer is stored on the server as a ready-at time.
- We never send notifications we don't control.
- The feed card shows "your crates are on the road, back at 9".
