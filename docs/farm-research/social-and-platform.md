# Farm game research: social mechanics and Devvit platform facts

Researched 6 Dec 2026. Every claim below links to a source in the Sources section. Claims marked
**(unverified)** come from search snippets, secondhand reports or my own background knowledge that I
could not confirm on a page I opened.

---

## 0. The short version

- The farm games that worked socially made it **cheap to ask, cheap to give, and visible who gave**.
  Hay Day caps asks (4 help crates per boat, 1 neighbour request every 8 hours). It caps gifts too (40
  donations a day). Helpers get credit (XP, leaderboard points, weekly "Most generous" titles).
- Timers create the async window. Your boat sits at the dock for 18 hours, and that is the time other
  people have to fill your crates. The wait gives other players a chance to help.
- Shared-world experiments felt alive because of **scarcity per action** (r/place cooldowns, one press
  per account on r/thebutton). They also gave **identity markers** (flair colours), **one shared thing**
  for everyone and **an ending**. They failed through bots, griefing, chaos at scale, and (FarmVille)
  obligation spam.
- **Devvit cannot reliably tell a player their truck is back.** Push notifications exist but are a gated
  beta aimed at established games. Private messages exist in the API, but the rules ban frequent
  unsolicited messages. Realtime only reaches players who have the post open. So the return trigger
  has to be the **daily post**, the **feed card** that shows live state, and the social payoff waiting
  inside ("2 farmers filled your crates while you were away").
- Prior art to beat: **Hearthvale** (honourable mention, Reddit x Phaser "Games with a Hook"
  hackathon). It gives each subreddit a shared village with farm plots, a market whose prices respond
  to scarcity, a communal castle and a daily summary post. A jobs board for player requests was only
  *planned*. **Player-to-player orders are the open gap.**

---

## 1. Social mechanics in farm and cozy games

### Hay Day (Supercell): the gold standard for async farm trading

| Mechanic | How it works (verified on the Hay Day wiki) | Why it works async |
|---|---|---|
| **Help crates on the boat** | A boat stays at the dock for 18 hours. You can flag up to 4 crates for help: 3 that anyone can fill and 1 that only neighbours can fill. Flagged farms get a "!" in the friends list and on newspaper ads, and "My farm needs help!" posts to the neighbourhood chat. A seagull lands on the boat when all flagged crates are filled. Helpers earn coins, XP and leaderboard points. | The 18-hour dock time is the window for others to help. The asker does not need to be online. The seagull is a payoff that waits for you when you return. |
| **Neighbourhood requests** | Groups of 1–30 players. One request every 8 hours, capped at 10 crops, 5 products or 3 supplies. Each player can donate up to 40 items per 24 hours. Items are given one at a time, so many people can chip in. Donors get the same XP as making the item. | Small, capped asks feel easy to fill. The cooldown stops spam. Many small donors mean nobody carries the whole load. |
| **Generosity titles** | Every Monday, members get a weekly title from their donate/request counts ("Most generous", "Philanthropist", "Top of the crop"…). | Recognition with no real-time contact. It turns giving into identity. |
| **Roadside shop + Daily Dirt newspaper** | Sell up to 10 units per box at 1 coin up to 3.6× the default price. Advertise one box every 5 minutes. An ad drops out after 3 hours unsold. The newspaper refreshes about every 2 minutes, and every player gets a different version. NPC **Greg buys items left unsold for a couple of days**. | The buyer never meets the seller. Listings persist and the newspaper surfaces them. Greg is the safety net, so a quiet market never leaves sellers stuck. |
| **Derby** | Weekly 6-day event, up to 15 neighbourhoods per league. Each player takes one task at a time, and tasks add points to a shared team total. "Help other farmers with boat orders" is itself a task. | Team progress builds up from solo sessions. Helping others counts as play. |
| **Player-invented trading protocol** | Players set up trades on forums and signal "I'm here" by listing 1 wheat for 1 coin. | Evidence that players **want** directed trades. They will hack them into a shop system if the game lacks them. |

### FarmVille (Zynga, Facebook)

- **Gifting**: free for both sides, one gift every 4 hours to neighbours. Many items were *only*
  available as gifts. **Neighbours** could fertilize or "unwither" your crops and feed your chickens.
  **Barn raisings** needed help from 10 neighbours within 3 days.
- **Co-op Farming** (2010–2013): the group took a job such as planting 1,400 pumpkins. Rewards were
  gold, silver or bronze depending on how fast the group finished. Progress bars showed seeded and
  harvested counts.
- **Why it worked**: reciprocity. A gift notification makes you feel you owe a gift back, so you log
  in, and once you are in you keep playing (Psychology of Games).
- **What failed**: the same loop felt like spam. Facebook stopped delivering app notifications on
  1 March 2010. Soon after, FarmVille lost 4.4M monthly players in four weeks (82.8M → 78.4M,
  Game Developer). **Lesson: do not build the loop on notifications you cannot control, and keep
  obligation gentle.**

### Animal Crossing: the turnip "stalk market"

- Buy turnips only on Sunday morning. Sell Monday–Saturday at prices that change twice a day. Unsold
  turnips spoil the next Sunday. You can sell in **another player's town**, so different towns have
  different prices.
- Social result: players visit each other's islands to sell at a friend's high price. A fan site,
  Turnip.Exchange, ran queues for islands with good prices. Nintendo Wire reported 250–300k
  visitors a day, quoting a streamer **(unverified)**.
- **Why it works async**: a weekly cycle with a hard deadline, plus price differences between players,
  gives a *reason* to visit someone else. Visiting has a purpose, not just politeness.

### Stardew Valley co-op: what NOT to copy

- Co-op is **synchronous**. If the host is not online, farmhands cannot get into the world at all
  (Stardew wiki). This is the exact pattern the judges penalise. Use it only as a contrast.

### Township (Playrix)

- Teams of up to 50. Teammates can request lives every 4 hours and town products every 3 hours. The
  team Regatta has daily task limits by league (9–17 tasks a day).
- Same pattern as Hay Day: **capped requests on cooldowns, and team goals built from solo sessions.**

### Neko Atsume (Hit-Point)

- Cats visit **while the app is closed**. When you open it, you see who came and collect fish they
  left. After repeated visits a cat leaves a **memento**, at a random point (sometimes after 100+ visits).
- **Why it works**: you are never punished for being away (no rotting crops, the Crimson contrast with
  FarmVille). There is always something to find when you return.
- **Takeaway**: our returning trucks and grown crops should feel like Neko Atsume's surprise visitors,
  not FarmVille's withering guilt.

### Pikmin Bloom (Niantic): shared flower planting

- Planted flowers stay on the map for **7 days**. A "With Others" mode shows other planters' Miis
  (no usernames).
- **Big Flowers**: a 40 m circle on the map. Any player's flowers planted inside it count. Stages are
  sprout (0–49), bud (50–299) and bloom (300+). It blooms for **23 hours**. Anyone nearby can collect
  nectar. Planters in the first hour after bloom get a bonus expedition. You can also bloom one remotely
  with 150 petals.
- **Community Days**: during the event, Big Flowers bloom into the featured flower for only 3 hours.
- **Why it works async**: strangers who never meet push one shared counter past a threshold, and
  **everyone nearby** shares the payoff. The best direct model for a "community harvest" goal.

### Sky: Children of the Light (thatgamecompany)

- Friendship costs **candles** (a currency you earn by playing). Gifting a heart to a friend costs 3
  candles, and each player can send at most 2 hearts per person per day. Daily "gifts of light" from
  friends add up: 60 make 1 heart.
- **Shared Memories**: you record up to 120 seconds of your avatar. It appears as a crystal others find
  and replay. A viewer can "like" it and pay 3 candles to send the creator a heart, even if they are
  not friends.
- **Why it works**: a gift costs the giver something real but small, with a daily cap. Strangers can
  leave traces that later players find and thank.

### Tiny Farm (Com2uS)

- I could only confirm the App Store description: "visit your friend's farm to help out". Reviews
  mention a Trading Center and ask for animal gifting. **Details unverified.** Low value as a reference.

### Bonus: Death Stranding (Kojima Productions): "leave a mark for the next player"

- Ladders, roads and bridges you build appear in other players' worlds. Players who use them send
  "Likes". Shared lockers let you leave cargo for others. The game shows who crossed your world and
  what they gave. PC Gamer called the result "a strong, silent feeling of community".
- It builds on Dark Souls' idea of short messages left for other players **(Dark Souls details from
  background knowledge, unverified here)**.

### Patterns across all of these

1. **Asks are small and capped**: 4 crates, 10 crops, 1 per 8 hours.
2. **Giving is cheap, receiving is valuable**, and the giver gets something too (XP, points, title).
3. **Anyone can help**, and the helper's name or credit stays visible.
4. **The timer is the window** in which others can act for you.
5. **An NPC safety net** (Greg) stops a thin market from feeling dead.
6. **Shared thresholds** (Big Flower 300, derby horseshoes) where everyone who chipped in gets paid.
7. **Traces that decay**: Pikmin flowers last 7 days and Hay Day ads last 3 hours, so the world looks
   fresh, not cluttered.
8. **No punishment for absence** (Neko Atsume) beats guilt (FarmVille).

---

## 2. Community-scale shared-world experiments

| Experiment | What it was | What made it feel alive | What failed |
|---|---|---|---|
| **r/place** (2017, 2022, 2023) | Shared pixel canvas. In 2017: 1000×1000 pixels, a 5–20 minute cooldown per pixel, over 1M users and about 16M pixels placed. In 2022: over 10.5M users and about 160M pixel changes; the canvas grew to 2000×2000. | Cooldown scarcity made every pixel count. Communities claimed territory, formed alliances and "cults" (the black void, the rainbow road). The canvas **grew mid-event**. | Bots and scripts (2017). Griefing and toxicity. Streamer raids brought harassment (2022). 2023 became a protest canvas. Both later editions ended in a forced **whiteout**. |
| **r/thebutton** (Apr–Jun 2015) | One button and a 60 s countdown. Each eligible account could press once, and your flair colour showed the timer value when you pressed. 1,008,316 clicks. | **Identity from one irreversible choice.** Flair colours grew into cults ("Emerald Council", "Knights of the Button"). Pressers vs. non-pressers. A real ending. | Database errors let the timer hit zero despite presses, which fed distrust. The Knights' bot army failed because of one unverified account. |
| **Robin** (2016), **Sequence** (2019), **Second** (2021) | Robin paired strangers to chat, then they chose Grow, Stay or Leave. Sequence locked the most-upvoted slide into the story every 3 minutes. Second asked players to pick the second most popular of 3 options, over 2,000 one-minute rounds. | Short rounds and a voted lock-in give a steady heartbeat even with few voters. | Mostly forgotten. Little lasting identity. (Outcome data not on the page.) |
| **Twitch Plays Pokémon** (2014) | Chat inputs drove one Game Boy game. About 1.16M participants, peaking at 121k at once. Red was beaten in 16 days. | **Emergent lore**: the Helix Fossil "religion", "Bird Jesus", the "Bloody Sunday" mass release. Chaos made the story. | Inputs outran the game, trolls, stream lag. "Democracy" mode ended the chaos and the fun with it, and players protested. |
| **Pokémon GO Community Day** (since Jan 2018) | Monthly 3-hour window with a featured Pokémon, more spawns, a better shiny chance and an exclusive move. | **Same time, same place, same target.** A short, predictable window concentrates thin players into a visible crowd. | (Not researched for failures.) |
| **Wordle** (2021–22) | One puzzle a day, the same for everyone, plus an emoji-grid share invented by players in New Zealand. About 90 players (1 Nov 2021) → over 300k (2 Jan 2022) → over 2M a week later. | **Shared daily object + spoiler-free share.** Scarcity: one puzzle, about 3 minutes a day. | n/a |
| **One Million Checkboxes** (Jun 2024) | 1M shared checkboxes, stored as a bit array in Redis and synced by websockets. Over 650M check actions and about 400k visitors. | Hidden binary messages, art, rivalry between checkers and uncheckers. | **Bots** drew GIFs and ruined it for humans. Infrastructure crashes. Ended after about 2 weeks with a "sunsetting" feature that locked boxes. |
| **Shared Tamagotchi** | **Chook**, a 3D chicken that Redditors feed together, won first place at Hack Reddit 2025 (from an r/Devvit winners post in search results, **unverified on Devpost**). **Commutchi**: a subreddit pet with a community vote every 30 minutes (Devpost blocked my fetch, **unverified**). A Twitch Tamagotchi stream also existed (**details unverified**). | A single fragile thing that **everyone is responsible for**. Neglect has visible stakes. | Needs steady traffic or it dies. With one judge it can look abandoned. |
| **Hearthvale** (2026, Reddit x Phaser hackathon, honourable mention) | One village per subreddit: personal plots, a shared market with scarcity pricing, a Village Hall that needs pooled resources and population, a shared mural, a daily summary post. | Direct farm precedent. | Jobs board, seasons and visits between villages were only *planned*. |
| **"Sims-style communal builds"** | I found no specific source for a Sims communal build. The closest verified examples are FarmVille barn raisings (10 neighbours in 3 days) and Hearthvale's Village Hall. | | |

### Lessons for a small subreddit

- **Size the shared thing to the crowd.** r/place needed about 1M users for 1M pixels. A farm
  subreddit with 20 players needs a goal 20 players can finish in a day. Better still, **scale the goal
  to how many people took part yesterday**.
- **Scarcity per action** (a cooldown or one-per-day) makes a small number of actions feel weighty.
- **Show traces of others** with names and times ("u/x filled crate 2 · 3h ago"). The world feels alive
  even when nobody else is online.
- **Give identity from choices** (button flair, generosity titles).
- **A heartbeat and an ending.** Daily reset, weekly festival, monthly event. Wordle and Community Day
  show that a predictable window concentrates thin traffic.
- **Plan against bots and griefers from day one**: rate limits per account, no free-for-all destroy
  actions, contributions that only add.
- **A lone judge must see a living world**: seed it with clearly labelled house content (town orders
  from "the Co-op", an NPC buyer). Never fake players (BRIEF.md rule).

---

## 3. Making orders and deliveries happen between real players

### 16 concrete social mechanics for a Reddit farm

| # | Mechanic | Why it works async (one line) |
|---|---|---|
| 1 | **Order Board**: when your truck leaves, you can pin one crate you could not fill as a public order (for example 6 carrots). Anyone can fill it from their own barn while you are away. The filler's name gets stamped on the crate. | The truck's return timer is the window, and the asker only sees the result on return. |
| 2 | **Help crate cap (Hay Day rule)**: at most 1–2 help crates per truck, filled one item at a time by any number of players. | Small asks get filled by many short visits. No coordination needed. |
| 3 | **Neighbour stamp on delivery**: a returning truck shows who helped ("Carrots from u/alpha, eggs from u/beta"), with a one-tap thank-you heart. | The payoff waits for the asker. The thanks waits for the helper. Neither needs the other online. |
| 4 | **Daily Market post**: a cron job posts "Market Day #42" each morning with one shared price board. Prices drift with what the subreddit sold yesterday (oversupply lowers prices). | Everyone reacts to the same shared state once a day, like Wordle's shared daily object. |
| 5 | **Turnip-style weekly crop**: buy a special seed on day 1. It spoils on day 7. Each day the Co-op (or each farmer's stand) posts a different buy price, so players compare and visit. | A weekly deadline plus price differences give a reason to check in and to visit other farms. |
| 6 | **Community Silo / Harvest Festival**: a weekly subreddit goal (for example "Fill the silo with 500 pumpkins"), sized from last week's player count. Everyone who contributed gets the festival reward and a festival ribbon. | Pikmin Big Flower model: strangers push one counter past a threshold, and all contributors share the bloom. |
| 7 | **Seed library**: harvesting sometimes gives a rare seed that goes into a shared library with your name on the packet. The next player who takes it plants "u/x's heirloom tomato". | Leaves a mark the next player benefits from, with no one needing to be online at the same time. |
| 8 | **Daily gift basket**: once a day, send one crop to a named farmer or "to the next farmer who visits". It costs the giver one crop and is worth more to the receiver. | Sky/FarmVille gifting with a daily cap, giving reciprocity without spam. |
| 9 | **Visit and water**: visit another farm (from the order board or newspaper) and water one plot to cut its grow timer by about 10%. The owner sees "u/x watered your corn". | FarmVille fertilize/unwither: help happens on your schedule and is noticed on theirs. |
| 10 | **Roadside stand + newspaper**: list up to N goods at a price within a cap. The in-game "Farm Gazette" lists stands. Unsold goods are bought by an NPC after 24 hours (the Greg rule). | Sellers never meet buyers. The NPC safety net means one-player subreddits still clear stock. |
| 11 | **Pen-pal trucks**: your truck "passes through" another real player's farm and comes back with a postcard (their farm name and a short note they wrote earlier). | Delivery becomes the carrier of a message left in advance. |
| 12 | **Scarecrow sign / farm gate note**: one short line on your farm gate that visitors see. Visitors can like it, and likes give a small bonus. | Death Stranding / Dark Souls traces: you leave it once and strangers find it later. |
| 13 | **Co-op contract with medals**: a group job ("plant 300 wheat between us") with gold, silver and bronze deadlines. | FarmVille co-op jobs: team progress from solo sessions, with a deadline that sets the pace. |
| 14 | **Weekly generosity titles as user flair**: "Most generous farmer", "Top grower", set automatically each Monday by the app. | Recognition with no contact needed. It shows up across the subreddit, which is Reddit-native. |
| 15 | **Shared lost-and-found shed**: surplus crops go into a communal shed. Anyone short on an order can take from it. Donors get a small XP credit. | Death Stranding shared lockers: give whenever you have extra, and it helps whoever comes next. |
| 16 | **Festival window**: once a week, a 3-hour "Market Fair" with double prices or a featured crop, announced in the daily post. | Community Day model: concentrates thin traffic into a visible moment. Optional, so it does not punish async players. |

### Design guard-rails drawn from the research

- **Lone-judge mode**: on an empty subreddit, the order board is pre-filled with **Co-op orders** (house
  NPC, clearly labelled). The NPC buyer clears stands. The festival goal scales down to one player.
  The first real player then becomes "the farmer who answered the first order" for the next visitor.
- **No obligation spam**: no "you owe u/x" nags. Show thanks as a gift, never as a debt.
- **Anti-abuse**: one fill per player per order, daily caps on gifts and donations, only additive
  actions (nobody can wreck another farm), Redis transactions when claiming the last slot of an order.
- **Decay**: orders expire with the truck. Gate notes rotate after 7 days. The world stays fresh.
- **Comments**: per the Devvit rules, use one pinned app comment per daily post as the place for trade
  talk and score replies. Players comment only through an explicit button, posted as themselves.

---

## 4. Devvit platform facts that affect this design

### Can / cannot table

| Topic | Can / cannot | Detail | Doc |
|---|---|---|---|
| Recurring jobs (cron) | **Can** | Declared in `devvit.json` or created at runtime with `scheduler.runJob({cron})`. **Max 10 live recurring actions per installation.** Experimental seconds-level cron. | [Scheduler](https://developers.reddit.com/docs/capabilities/server/scheduler) |
| One-off jobs at a time | **Can, with limits** | `runJob({runAt})`. **Up to 60 `runJob()` calls/min and 60 deliveries/min per installation.** Do not schedule one job per truck at scale. Store `returnsAt` and work out "is it back?" when the farm is read. | [Scheduler, Limitations](https://developers.reddit.com/docs/capabilities/server/scheduler) |
| Auto-create a daily post | **Can** | A scheduler job calls `reddit.submitCustomPost()` (the FAQ answer to "How do I automate daily or scheduled game posts?"). No app-specific post-count limit is documented (**unverified**). The rules forbid spam, so keep it to about 1 per day. | [FAQ](https://developers.reddit.com/docs/guides/faq), [Creating a custom post](https://developers.reddit.com/docs/capabilities/creating_custom_post) |
| Pin the daily post | **Can** | `post.highlight()` with an optional end date. A subreddit has 6 highlight slots. Uses the app's mod access. | [Reddit API](https://developers.reddit.com/docs/capabilities/server/reddit-api) |
| Redis | **Can** | Strings, hashes, sorted sets, numbers, bitfields, transactions, expire. **No plain sets or lists.** **No listing of all keys**, so keep your own index keys. | [Redis](https://developers.reddit.com/docs/capabilities/server/redis) |
| Redis limits | Limits | 100 MB per installation for unpublished apps, 5 GB for published. 5 MB request size. 40k commands/s. No pipelining. Transactions: the table says 20 concurrent, the text says 30 (the doc contradicts itself), with a 5 s timeout. | [Redis](https://developers.reddit.com/docs/capabilities/server/redis), [FAQ limits](https://developers.reddit.com/docs/guides/faq) |
| Cross-subreddit world | **Cannot (natively)** | Redis is siloed per subreddit installation. A shared cross-subreddit market would need an external service through HTTP fetch, which needs domain review. | [Redis, data storage](https://developers.reddit.com/docs/capabilities/server/redis) |
| Realtime | **Can, only for open posts** | `connectRealtime` on the client, `realtime.send` on the server. 1 MB message, 100 messages/s per installation. No `:` in channel names. Only reaches people viewing the post, so it is **not a notification**. Good for "u/x just filled your crate" while you are in the game. | [Realtime](https://developers.reddit.com/docs/capabilities/realtime/overview), [FAQ limits](https://developers.reddit.com/docs/guides/faq) |
| Push notifications | **Effectively cannot (for us)** | `@devvit/notifications` exists, but it is a **gated beta** "aimed at established, already-engaged games rather than brand-new launches". Copy must be pre-approved by admins. Max 2 per user per day and 25k per app per day. Opt-in only, with an in-game toggle required. Unpublished apps can only notify the developer. | [Notifications overview](https://developers.reddit.com/docs/capabilities/notifications/notifications-overview), [PN best practices](https://developers.reddit.com/docs/capabilities/notifications/pn-best-practices) |
| Private messages | **Technically can; risky** | `reddit.sendPrivateMessage()` exists. The Devvit Rules say never spam redditors, "for example, by frequently sending unsolicited messages", and require explicit consent. An **opt-in** "message me when my truck is back" *might* pass review (**unverified**). Not recommended for a hackathon judge. | [RedditClient API](https://developers.reddit.com/docs/api/redditapi/RedditClient/classes/RedditClient), [Devvit Rules](https://developers.reddit.com/docs/devvit_rules) |
| App comments | **Can, carefully** | The app account can comment (for example one pinned prompt per post). Score comments must be posted **as the user**, after an explicit button press, as replies to the stickied comment. Never automatic, never combined with "Play again". The docs say to avoid low-signal progress pings. | [Commenting game scores](https://developers.reddit.com/docs/guides/best-practices/game-score-comments), [Reddit API](https://developers.reddit.com/docs/capabilities/server/reddit-api) |
| Post or comment as the user | **Can, after approval** | `runAs: 'USER'` with `asUser` permissions. Explicit click only. Cannot gate play on it. In playtest it posts from the app account (or the app owner). | [User actions](https://developers.reddit.com/docs/capabilities/server/userActions) |
| Flair | **Can** | `setUserFlair`, `setUserFlairBatch`, `setPostFlair`. Good for weekly "Most generous farmer" titles. | [FAQ, flair](https://developers.reddit.com/docs/guides/faq) |
| Post data | **Can** | 2 KB JSON per post, shared by all viewers, updatable from the server (for example by a cron job). Good for today's prices or festival progress on the feed card. | [Post data](https://developers.reddit.com/docs/capabilities/server/post-data) |
| User identity | **Can** | `context.userId` is present only when logged in. `getCurrentUsername()`, `getCurrentUser()`, `getSnoovatarUrl()`. Logged-out players can play but have no identity. Logged-out traffic does not count for Developer Funds. `showLoginPrompt()` exists. | [FAQ, identity](https://developers.reddit.com/docs/guides/faq), [Logged-out players](https://developers.reddit.com/docs/guides/logged-out-users) |
| Private user data | **Cannot** | No access to a user's subscriptions, votes, saved posts or follows. Apps cannot upvote or follow users. | [Reddit API](https://developers.reddit.com/docs/capabilities/server/reddit-api), [User actions](https://developers.reddit.com/docs/capabilities/server/userActions) |
| Triggers | **Can** | onPostCreate, onCommentCreate, onPostDelete, onCommentDelete, onAppInstall and more. On delete, you **must** delete related stored content. On account deletion, remove the t2 ID. | [Trigger catalog](https://developers.reddit.com/docs/capabilities/server/trigger-events), [Devvit Rules](https://developers.reddit.com/docs/devvit_rules) |
| Request limits | Limits | 30 s per server request, 4 MB request payload, 10 MB response. | [FAQ limits](https://developers.reddit.com/docs/guides/faq) |
| Discovery | Note | Direct launch into expanded mode from Daily Games, Featured, Play Again and Category surfaces (iOS/Android, web "coming soon"). | [Changelog](https://developers.reddit.com/docs/changelog) |

### What this means for timer-based return loops

1. **We cannot ping "your truck is back."** Push is gated, private messages risk breaking the rules,
   realtime only reaches open posts, and comments must not be progress pings. Design as if the player
   will come back on their own.
2. **The return trigger is the daily post plus the feed card.** A cron job posts the "Market Day"
   post each morning and updates its post data (prices, festival %). The inline launch screen calls a
   read-only endpoint for the player's own state ("Truck back ✓ · 2 crates filled by neighbours").
   Players browsing the subreddit see their status without opening the game.
3. **Fit timers to natural check-in rhythms.** Use short timers (minutes) for the first session, so a
   judge sees a full loop. Then use longer ones (about 4 h, 8 h, overnight) that fit "check Reddit a few
   times a day". Hay Day's 18-hour dock window and 8-hour request cooldown are good reference points.
4. **Compute timers lazily.** Store `plantedAt`/`returnsAt` and work out the state on read. Use one
   recurring sweeper cron for shared things (expire orders, NPC buyer, festival tally, daily post).
   Keep under 10 recurring jobs and away from the 60/min one-off job limit.
5. **Make the return worth it socially.** The payoff should be what *other players* did while you were
   gone (filled crates, gifts, likes on your gate note). FarmVille's mistake was making the return
   about obligation. Neko Atsume's success was making it about discovery.
6. **Realtime as a bonus, not a dependency.** If two players happen to be in at once, show "u/x is
   filling your crate" live. Nothing should depend on it.

---

## Sources

Devvit docs (all opened and read as `.md` from developers.reddit.com on 6 Dec 2026):
- https://developers.reddit.com/docs/llms.txt
- https://developers.reddit.com/docs/capabilities/server/scheduler
- https://developers.reddit.com/docs/capabilities/server/redis
- https://developers.reddit.com/docs/capabilities/realtime/overview
- https://developers.reddit.com/docs/capabilities/notifications/notifications-overview
- https://developers.reddit.com/docs/capabilities/notifications/pn-best-practices
- https://developers.reddit.com/docs/capabilities/analytics/pn-analytics
- https://developers.reddit.com/docs/capabilities/notifications/adding-streaks
- https://developers.reddit.com/docs/capabilities/server/userActions
- https://developers.reddit.com/docs/capabilities/server/reddit-api
- https://developers.reddit.com/docs/api/redditapi/RedditClient/classes/RedditClient
- https://developers.reddit.com/docs/capabilities/server/post-data
- https://developers.reddit.com/docs/capabilities/creating_custom_post
- https://developers.reddit.com/docs/capabilities/server/trigger-events
- https://developers.reddit.com/docs/guides/faq
- https://developers.reddit.com/docs/devvit_rules
- https://developers.reddit.com/docs/guides/best-practices/game-score-comments
- https://developers.reddit.com/docs/guides/best-practices/community_games
- https://developers.reddit.com/docs/guides/logged-out-users
- https://developers.reddit.com/docs/capabilities/server/launch_screen_and_entry_points/launch_screen_customization
- https://developers.reddit.com/docs/changelog

Games (wiki pages read through the MediaWiki API, because fandom.com blocks direct fetches):
- Hay Day wiki: Daily Dirt, Roadside Shop, Boat, Truck, Neighborhood, Derby. https://hayday.fandom.com/wiki/Daily_Dirt, https://hayday.fandom.com/wiki/Roadside_Shop, https://hayday.fandom.com/wiki/Boat, https://hayday.fandom.com/wiki/Neighborhood, https://hayday.fandom.com/wiki/Derby
- FarmVille wiki: https://farmville.fandom.com/wiki/Gift, https://farmville.fandom.com/wiki/Co-Op_farming, https://farmville.fandom.com/wiki/Neighbor
- Psychology of Games, reciprocity in FarmVille: https://www.psychologyofgames.com/2010/01/how-reciprocity-yields-bumper-crops-in-farmville/
- Facebook notification change (search result; the Facebook post was not opened): https://developers.facebook.com/blog/post/365 ; FarmVille player drop: https://gamedeveloper.com/game-platforms/facebook-games-see-user-dip-as-notification-rules-change (search snippet)
- Nookipedia: https://nookipedia.com/wiki/Stalk_Market, https://nookipedia.com/wiki/Turnip ; Turnip.Exchange: https://nookipedia.com/wiki/Community:Turnip.Exchange, https://nintendowire.com/news/2020/05/08/some-animal-crossing-new-horizons-players-are-dropping-real-cash-for-turnips/ (search snippets)
- Stardew Valley wiki, Multiplayer: https://stardewvalleywiki.com/Multiplayer
- Township wiki, Teams: https://township.fandom.com/wiki/Teams
- Neko Atsume wiki, Mementos: https://nekoatsume.fandom.com/wiki/Mementos ; context: https://en.wikipedia.org/wiki/Neko_Atsume, https://api.thecrimson.com/article/2016/2/2/neko-atsume (search snippets)
- Pikmin wiki: https://www.pikminwiki.com/Big_Flower, https://www.pikminwiki.com/Flower_Planting ; Community Days: https://pikminbloom.com/news/nov25-communityday (search snippet)
- Sky wiki: https://sky-children-of-the-light.fandom.com/wiki/Making_Friends, https://sky-children-of-the-light.fandom.com/wiki/Hearts, https://sky-children-of-the-light.fandom.com/wiki/Shared_Memories
- Tiny Farm App Store listing: https://apps.apple.com/us/app/id448859328 (search snippet only)
- Death Stranding: https://www.pcgamer.com/quiet-co-operation-with-other-players-makes-death-stranding-special/

Community experiments:
- https://en.wikipedia.org/wiki/R/place
- https://en.wikipedia.org/wiki/The_Button_(Reddit)
- https://en.wikipedia.org/wiki/List_of_Reddit_April_Fools%27_Day_events
- https://en.wikipedia.org/wiki/Twitch_Plays_Pokémon
- https://en.wikipedia.org/wiki/Wordle
- https://en.wikipedia.org/wiki/One_Million_Checkboxes and https://eieio.games/blog/one-million-checkboxes/
- Pokémon GO Community Day (search snippets): https://pokemondb.net/go/community-days, https://pokemongohub.net/post/wiki/community-day-a-general-guide/
- Hearthvale and other Reddit x Phaser winners: https://phaser.io/news/2026/08/games-with-a-hook-hackathon-phaser-winners, https://devpost.com/software/hearthvale (search snippet)
- Chook / Hack Reddit 2025 winners (search snippet from an r/Devvit mirror, unverified): https://lr.eu.psf.lt/r/Devvit/comments/1jwwzsq/announcing_the_winners_of_hack_reddit
- Commutchi (fetch blocked, unverified): https://devpost.com/software/commutchi
