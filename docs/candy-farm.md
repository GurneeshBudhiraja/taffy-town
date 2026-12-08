> The game was renamed **Taffy Town** on 8 Dec 2026; this concept note keeps its first name.

# Candy farm: concept (draft 2, 6 Dec 2026)

*Working title to be decided. Grow candy on your own farm, fill your ice-cream van's orders, and trade with other Redditors in the candy market.*

The research behind this is in `docs/farm-research/`.

## Latest decisions (6 Dec, evening). These override anything below that disagrees.

- **Crop times run from 10 seconds to 8 minutes:**

  | Candy | Grows in |
  |---|---|
  | Lollipop | 10 s |
  | Gumdrop | 20 s |
  | Candy cane | 30 s |
  | Jelly bean | 45 s |
  | Cotton candy | 1 min |
  | Chocolate | 1 min 30 s |
  | Marshmallow | 2 min 30 s |
  | Licorice | 4 min |
  | Rock candy | 6 min |
  | Caramel apple | 8 min |

- **Trucks run on their own clock.**
  - A new truck arrives every 60 s, then every 45 s from level 4 and every 30 s from level 8, until the gate is full: 3 trucks, then 4, then 6.
  - Each truck waits roughly the time needed to grow its order, times a slack that shrinks with level: 4, then 3, 2 and 1.5. The very first truck waits 4 minutes.
  - While you play, a truck that runs out of patience drives off. While you're away, the countdowns pause and new trucks queue at the gate.
  - Filling a truck fast earns a tip.
- **Spoiling:**
  - Ripe crops melt into the soil only while you are playing. How long they wait depends on level: 3×, then 2×, then 1.5× the grow time, with a minimum of 45 s, 30 s and 20 s.
  - Nothing melts or spoils while you're away.
  - Candy in the pantry or your stall never spoils.
  - Only candy left in the harvest basket slowly loses value while you play, down to half. It's put away automatically when you leave.
- **Daily Rush (the daily challenge):**
  - A 3-minute rush, the same for everyone: the same starter farm, and the same trucks in the same order.
  - It ends on one result card showing coins, trucks filled, stars and streak, with a "share my result" comment button and the town total.
  - The coins carry over to your own farm.
- **Market, browsed by candy type:**
  - Pick a candy and see every Redditor's stall selling it, cheapest first.
  - A candy you haven't unlocked shows a lock, and you unlock it before you can see its listings.
  - The market, pantry and stall open as sheets over the farm, so they're usable while playing.
  - Sales show in the stall's bell.
- **Shared map:** dropped. Every farm is its own canvas. A town view of other farms comes later.
- **Harvest gestures:** one swipe across plots does the next step on each plot (plant, water or harvest, decided by the first plot touched). A tap does the same for one plot. Per-candy gestures become how each candy animates as it's picked.
- **Build order:**
  1. The core farm loop.
  2. The market.
  3. The Daily Rush.
  4. The look: research, three directions, then apply the chosen one.
  5. The daily post, feed card, tour and "while you were away".
  6. A judge playthrough.
- **Code:** in `candy/` on branch `candy`. The local server is `npm --prefix candy run local -- 5210`, then `/game.html?u=name`. Add `&skew=3600` to pretend an hour has passed.

**Decisions so far (6 Dec):**
- **Theme:** candy. The sea farm was rejected. Candy is easy to read, fun to harvest by touch, and no Reddit farm entry uses it.
- **Your farm is your own** endless canvas. There's no shared map: a shared map spreads out, fills up with abandoned farms, looks empty on day one, and invites fights over land.
- **No neighbour effects.** They're too complex for a game in a post.
- **The daily special order is per player and identical for everyone.** Nobody competes for space on one shared van. A town-wide counter adds up orders filled.
- **Stale candy loses value but is never simply lost.**
- **The focus now is the market and buying from other farms.**
- **The freshness rule:** storing candy, or listing it in your stall, keeps it fresh longer, and the game says so clearly.
- **Later:** a town view (other players' farms as thumbnails to visit), and possibly Redditors inventing candies that become the next day's special.

## The core loop

1. Plant seeds in a patch. Each patch grows one candy.
2. Water it.
3. It grows on a real timer.
4. Harvest by gesture.
5. Store the crates in the Candy Shed, or list them in your stall.
6. Your van arrives with an order. Load it, it drives off, and you're paid.
7. Spend the coins on new land, more patches, fertiliser and new candy types.

### First visit, under two minutes (a lone judge)

1. Two patches are already open: lollipops and gumdrops. The van is already waiting at the gate with a small order.
2. Plant, water, and the candy grows in 15–20 seconds.
3. Snap the lollipops and pluck the gumdrops.
4. A prompt, "Store it to keep it fresh", teaches the shed.
5. Load the van. It drives off and pays.
6. The guided tour, under 10 steps with time sped up, then shows the market: buy a crate from the house stall, and list one of your own.

## Crops

There are 10 crops in 4 tiers. Times are a first guess, to be tuned in play.

| Tier | Crop | Grows in | Harvest gesture | Unlock |
|---|---|---|---|---|
| 1 | Lollipops | 15–20 s | Snap | Start |
| 1 | Gumdrops | 20–30 s | Pluck | Start |
| 2 | Candy canes | 2 min | Hook and pull | Coins |
| 2 | Jelly beans | 5 min | Shake the bush | Coins |
| 2 | Cotton candy | 10 min | Twirl onto a stick | Coins |
| 3 | Chocolate pods | 30 min | Crack open | Coins, level |
| 3 | Marshmallows | 1 h | Pop off | Coins, level |
| 3 | Licorice vines | 2 h | Wind up | Coins, level |
| 4 | Rock-candy crystals | 4 h | Chip off | Premium (coins) |
| 4 | Golden caramel apples | Overnight (ready at the daily reset) | Dip and lift | Premium (coins) |

- Premium crops are bought with coins earned in the game, never with real money.
- Fertiliser is bought and refilled with coins. It makes crops grow faster or yield more.

## Freshness: where your candy lives

| Where | Stays fresh for | Notes |
|---|---|---|
| Harvest basket (just picked, not put away) | 30 min | It's only meant to be a moment's stop |
| Candy Shed (jars with lids) | 24 h | Your stock for vans |
| Your stall (sealed display jars) | 48 h while listed | Taking it back off returns it to the shed with the time it has left |
| Stale | — | Sells for a quarter of its price, or melt it into fertiliser syrup |

**How the game tells you:**
- Every crate shows a small freshness ring that drains and changes colour as it ages.
- Right after a harvest, the basket shows a nudge with two buttons: "Store in Shed · fresh 24 h" and "List in stall · fresh 48 h".
- When crates are about to go stale, a bar reads "3 crates go stale in 20 min", with Store and List buttons.
- The first time, the tour points at the ring and explains it in one line.

## Vans

- **Your van:**
  - It arrives about every 2 hours and waits about 1 hour.
  - Its order is sized to your farm.
  - The first one is already waiting when you open the game.
- **The daily special order:**
  - Everyone in the subreddit gets the same order each day, on their own van, for example "Mayor's Birthday: 30 lollipops, 10 cotton candies".
  - It stays open until the daily reset and pays a big bonus plus a badge.
  - Every order filled adds to a town counter ("412 of 500 orders filled"). If the town hits the goal, everyone who took part gets a small bonus the next day.
  - Your order counts once whatever the size of your farm, so big farms can't crowd anyone out.
- **The daily post** reports the result and gives a short market report.

## The market (the focus now)

### Your stall

- You start with 4 slots and can buy more with coins.
- **Listing a crate:**
  1. Choose the candy and how many crates.
  2. Set a price. Today's price is suggested, and you can choose anywhere from half of it to one and a half times it.
  3. Confirm.
- Listing moves the crates out of the shed into the stall, so they can't also go on a van. Stock can never be sold twice.
- Take a crate off at any time and it goes back to the shed.
- When a crate sells, the coins are added to your balance straight away on the server.

### Buying from other farms

1. Open the Market and pick a candy.
2. See every stall selling it, cheapest first, with the farm name, price, freshness and how many crates are left.
3. Buy. The crates go into your shed.

- Each purchase is one all-or-nothing step on the server. If someone else got the last crate a moment before you, you see "Just sold out" and the list refreshes.
- You can't buy from your own stall.
- **Buying cheap, selling dear:** if your van pays 12 for a crate and a stall sells it for 7, buying it to fill the order is fair play.

### The house stall (Candy Co-op)

- It always sells every unlocked candy at slightly above today's price. A new or empty subreddit always has a working market, and players can undercut it.
- It's clearly labelled as the house. There are never fake players.

### Today's prices

- Each candy has a price for the day. It moves with how much of it the town sold to vans yesterday: if there was lots of it, the price drops; if there was little, it rises.
- Players only see "today's price" and the daily report ("Lollipops down 30%, cotton candy is hot"), never the formula.

### Sales news

- "While you were away" lists your sales: "u/someone bought 2 crates of jelly beans · +14".
- The feed card shows the latest sale.
- There are no phone notifications; Reddit doesn't reliably allow them.

### Not signed in

Visitors who aren't signed in can farm and browse the market. To buy or sell they need to sign in, because trades need a real account.

## Screens (phone)

- **Main screen:** your farm. Drag to move and pinch to zoom.
- **Top bar:** the van's countdown and your coins.
- **Bottom bar:** Seeds, Shed, Van, Market. Each opens a sheet from the bottom.
- **Tapping a patch:** a ring menu to plant, water, fertilise or harvest.
- **Market sheet:**
  - a row of candy tabs;
  - the stall list, cheapest first;
  - a "My stall" tab with your slots and a List button.
- **Feed card:** a picture of your farm, the van's status, the latest sale and a Play button. It only needs taps.

## Platform notes (Devvit)

- **Where the data lives:** all state is in Redis on the server. Timers and freshness are stored as times and worked out when the game is opened, so the server never runs a clock.
- **Who has what:** sorted sets per candy, one entry per listing ordered by price, give the cheapest-first stall list. Purchases and listing changes are Redis transactions.
- **Daily jobs:** a daily job sets today's prices and the special order, and creates the daily post.
- **Live updates:** only reach players who have the post open. Use them for small touches, such as the market list updating while you look at it.

## How it differs from Hay Day

The basic loop (plant, harvest, orders, shop) is the farming genre. What's ours:
- The candy world, with one harvest gesture per candy.
- One special order a day, the same for every player, with a town counter and a daily report post. This is daily content Hay Day doesn't have.
- Prices that move with what the town sold yesterday. Hay Day's prices are fixed.
- Freshness as a reason to store or list. Hay Day's crops never age.
- **Later, the strongest twist:** Redditors invent candies that become the next day's special order, earning the inventor royalties.

## Build phases (each ends with a pause for the owner)

1. **Core loop, playable locally with plain art:**
   - patches, seeds, watering, timers, harvest gestures;
   - the basket, shed and freshness;
   - your van and its orders;
   - coins, land, fertiliser.
2. **The market:**
   - stalls, listing, buying, the stall list sorted cheapest first;
   - the house stall;
   - today's prices;
   - sales news;
   - the freshness prompts that steer players to store or list.
   - Tested with several fake local users.
3. **Look:** research shipped games and candy-world art, produce three directions on a phone, then apply the chosen one.
4. **Daily layer:** the special order, the town counter, the daily post and market report, the feed card, "while you were away", the guided tour.
5. **Judge playthrough** as a newcomer in an empty subreddit, then fix and polish.
6. **Later:** the town view, and candy inventions.

## Open questions

- The name: Sugar Acres, Gumdrop Gulch or Candy Commons, checked against existing apps.
- 3D like Lunch Bunch, or 2D illustrated (decided in phase 3).
- The exact freshness times, tuned in play.
