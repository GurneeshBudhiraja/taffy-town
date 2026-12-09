# Taffy Town

![Taffy Town: a candy farm inside a Reddit post](docs/submission/thumbnail.jpg)

Grow candy on your own little farm inside a Reddit post, then invent the candy the whole town grows tomorrow.

- **Play:** [r/TaffyTown](https://www.reddit.com/r/TaffyTown/comments/1ygcxv6/taffy_town_day_2_dreamy_mango_gems_by_granny/)
- **Video (under a minute):** <https://youtu.be/_Zo3KxFikH4>
- **Devpost:** <https://devpost.com/software/taffy-town>
- **App:** <https://developers.reddit.com/apps/taffy-town>

Built with [Devvit Web](https://developers.reddit.com/docs/capabilities/devvit-web/devvit_web_overview) for
Reddit's Game of the Day Hackathon.

## ⚡ TL;DR
- 🍭 **Your own candy farm in a Reddit post.** Grow 10 kinds of candy and fill delivery vans before they drive away.
- 🧪 **The community invents the candy.** Players mix new candies and vote, and the winner grows on every farm the next day.
- 📬 **New content every day.** The app creates a new post each day, named after the winning candy and its inventor.

## Inspiration

As kids, many of us dreamed of a garden that grew lollipops instead of carrots. Farm games never gave us that garden. Most of them have the same problems:

- **Limited crops.** You only ever grow from the same short list.
- **Nothing changes.** Today's farm is just like yesterday's.
- **Other players barely matter.** Nothing they do changes your farm.

In **Taffy Town**, the players fix all three:

- **You invent new crops.** In the Lab, you mix 3 candies to make one nobody has grown before.
- **The crop list keeps growing.** Every day, players vote on the new candies. The winner grows on every farm the next day, and every winner stays in the game for good.
- **Your candy reaches everyone.** If your candy wins, everyone grows it, and you earn coins whenever anyone delivers it. Other players also buy from your stall, and candy prices change with what everyone delivered the day before.

None of this works without a community, and that's why Taffy Town is built for Reddit. A subreddit is a community that comes back to the same place every day. The game turns that community into the people who invent its candy, vote on it and trade it.

I have built VR games before. For **Taffy Town**, I set out to answer 3 questions:

1. Can players create new game content every day, with nothing for moderators to review?
2. Can a single player in a brand-new subreddit still feel part of a community?
3. Can a 3D farm run well inside a Reddit post, on desktop and on a phone?

## What it does

Imagine opening a Reddit post and finding your own small candy farm, with delivery vans already waiting on the road.

- **Run your farm.** Press **Open my farm**, and Granny Taffy teaches you in 7 short steps: sow, water, pick and load your first van. It takes about 3 minutes. To work faster, drag across several plots to do them all at once.
- **Fill the vans.** Each van shows an order. Fill it before the driver loses patience and drives away. Vans pay for the order, plus a tip if you are fast.
- **Run a candy business.** Seeds and new plots cost coins, and every candy you pick earns them, so each choice is a small profit-or-loss call. Sell to vans, sell from your stall at your own price (other Redditors buy from it even while you are offline), or sell to the Co-op, the game's own stall. Prices change every day, based on what the whole subreddit delivered the day before.
- **Invent a candy.** After your first van, the **Lab** opens. Mix 3 candies, choose 2 colours, a pattern and a name, then enter it in the taste test.
- **Vote.** Each player gets 3 votes a day and cannot vote for their own candy. Voting closes at 7 pm Eastern. The winner becomes the **Candy of the Day**: it grows on every farm, vans pay double for it, and its inventor earns coins on every crate anyone delivers.
- **Daily Rush.** A 3-minute challenge with the same vans for every player that day. You get 1 to 3 stars, a rank and a streak.

| | |
|---|---|
| ![Plays in a Reddit post](docs/submission/01-plays-in-a-reddit-post.jpg) | ![Grow and swipe to pick](docs/submission/02-grow-and-swipe-to-pick.jpg) |
| ![Fill the vans](docs/submission/03-fill-the-vans.jpg) | ![The Candy Lab](docs/submission/04-candy-lab.jpg) |
| ![Redditors vote](docs/submission/05-redditors-vote.jpg) | ![Your name on the post](docs/submission/06-your-name-on-the-post.jpg) |
| ![The Market](docs/submission/07-market.jpg) | ![The Daily Rush](docs/submission/08-daily-rush.jpg) |

## How it works

- **A farm that keeps growing when you leave.** The game sends every action (sow, water, pick, load a van) to my server. The server checks it with the same rules the game uses and saves the farm in Redis. Because the server keeps the time, nobody can speed up their farm from the browser. When you come back, a card shows what happened while you were away.
- **The Candy Lab.** A recipe combines 3 of the game's 10 candy models: a base, a part on top and a finish. A small shader paints the player's 2 colours and pattern onto the shape. Names come from word lists, so nobody can type anything rude. Granny Taffy enters 3 candies of her own, so the vote is never empty.
- **The economy.** Each candy's price changes daily, based on what the whole subreddit delivered the day before. Seeds and plots cost coins, so players weigh what to grow against what it will sell for. Each pantry jar holds 6, 8 or 10 candies, and extra candy sells to the Co-op at once, so nobody can stockpile for every van. Stalls let players sell to each other at their own price, and the Co-op, a stall run by the game, keeps trading going even with 1 player.
- **The Daily Rush.** Every player's Rush uses the same farm, and the vans arrive at the same seconds, so scores can be compared. Only the first run of the day counts.
- **A 3D farm that fits in a post.** I made every 3D model myself with Python scripts in Blender: candies, vans, signs, Granny Taffy and the Lab. Together they fit in 1 file of 56 KB, with no textures. The game draws the whole farm in about 15 draw calls, however big it grows, and lowers its sharpness on slower phones. Sound is generated in the browser with Web Audio, so there are no audio files to download.

| Layer | Technology | Purpose |
|---|---|---|
| Game client | Devvit Web 0.15.4, React 19.3.1, TypeScript 6.0.3, Vite 8.3.7 | The feed card and the game inside the post |
| 3D | three.js 0.187 | Draws the farm, the Lab and each new candy |
| Server | Hono 4.13.17 on Devvit's server | Checks every action and runs the daily vote |
| Data | Redis on Devvit | Farms, stalls, prices, entries, votes and Rush scores |
| Models and sound | Blender with Python scripts; Web Audio | Every model and sound, made for this game |

## How I used Devvit

The game writes its own daily content. At 00:05 UTC, a Devvit scheduler task reads the winning candy from Redis and creates a new post with `reddit.submitCustomPost`. The title names the candy and its inventor. The app then posts a comment naming the inventor and pins it with `comment.distinguish(true)`.

| Devvit feature | How I used it | Why it mattered |
|---|---|---|
| Two post entrypoints | `splash.html` is a light card in the feed; `game.html` loads the 3D farm only when a player opens it | The feed stays fast, and the card explains the game at a glance |
| Scheduler | The `daily-post` task runs at `5 0 * * *` and creates the new day's post | A new post every day, with no work for moderators |
| Triggers | `onAppInstall` and `onAppUpgrade` run the same code as the daily post | Installing the app creates the first post |
| Menu action | Moderators get **Taffy Town: new post** in the subreddit menu | Moderators can start a new day when they need to |
| Redis | Strings, hashes and sorted sets store farms, stalls, prices, votes and scores | Every player in the subreddit shares one market and one vote |
| Comments as the player | **Share my result** posts the player's score as a reply under a pinned score thread, with `submitComment` and the `SUBMIT_COMMENT` permission | Each post's comments become the day's scoreboard, and nothing is posted for a player without a button press |
| Comments as the app | The app posts a comment with `submitComment`, then pins it with `distinguish` | The day's inventor is named at the top of the thread |

**Following the hackathon rules.** As the rules ask, I did not submit the app for publishing; it is uploaded and installed on a public test subreddit. The game posts as itself (the daily post and its pinned comments). It comments as a player only when they press **Share my result**, and players cannot type free text anywhere. Taffy Town is a new game built for this hackathon from 6 to 8 December 2026. It is not a port.

## Tips for playing

- **Start with the farm.** The Lab opens after you load your first van.
- **Check prices every day.** Prices change daily, so compare what a candy costs to grow with what it sells for before you plant.
- **Vote before 7 pm Eastern.** Voting closes then, and the new day's post appears at 00:05 UTC.
- **Playing alone?** Granny Taffy's entries and the Co-op keep the vote and the market active.

## Challenges I ran into

- **Fitting 3D into a Reddit post.** The farm had to load fast in a small window. I use 1 material for everything, draw the farm in about 15 draw calls, and show an intro screen while it loads.
- **Stopping cheats without stopping time.** A farm that grows while you are away is easy to cheat if the browser keeps the time. So the server replays each action and limits its timestamps.
- **Keeping new players from feeling rushed.** In my playtest, a 10-year-old lost candy every minute, and 2 prompts at once was too much. Now ripe candy melts slowly and only while you play, and the Lab waits until after the first van.
- **Player content without moderation.** Typed names would need a moderator to review them. Instead, names come from word lists, and shapes come from the 10 existing candies.
- **Still open:** I chose in-game votes over comment upvotes, because upvote counts are fuzzed and a new subreddit has few comments. Once a subreddit is busy, should upvotes count too?

## Accomplishments and what I learned

In 3 days, I built a working prototype with every asset made by me: the farm, the Lab, daily voting, a market, the Daily Rush and an automatic daily post. The game and the server share one set of rules. I tested it with:

- 55 unit tests
- an economy simulation that plays 5 kinds of player over simulated weeks, checking for impossible orders and stuck farms

**My biggest lesson:** a community game has to work for 1 player before it can work for 1,000. Granny Taffy's entries, the Co-op and a shared daily challenge make a new subreddit feel alive from day one. From there, the players decide what the game contains, **one new candy every day**.

## What's next for Taffy Town

1. **A bigger Lab:** typed names with moderation, new shapes and toppings, and seasonal contests such as a Halloween week.
2. **Farm visits:** players visit each other's farms and water their plants.

## Layout

| Path | What is there |
| --- | --- |
| `src/shared` | Game rules shared by client and server: candies, farm rules, the Lab, the Rush, market prices. Pure functions, unit tested. |
| `src/server` | Hono routes on Devvit: farm state and actions, market, Lab entries and votes, the Rush leaderboard, the daily post. Redis through a small `Services` interface. |
| `src/client` | `splash` is the feed card. `farm/` is the game: React screens, and `field3d/` draws the farm with three.js. |
| `tools` | Local server with in-memory Redis, Playwright playtests, the economy simulation, Blender scripts for the models, the release script, the subreddit art and the video tools. |
| `docs` | Design notes, the handover, the Devpost text and the gallery pictures. |

## Development

Node 24 or newer.

```bash
npm install
npm run local          # the game at http://localhost:5210/game.html, Redis in memory, no Reddit needed
npm run test:unit      # rules, Lab and economy tests
npm run lint && npm run typecheck
npm run release:test   # upload and install on the test subreddit
npm run release:main   # upload and install on r/TaffyTown
```

Add `?u=name` to the URL to play as another user, `&skew=3600` to jump an hour ahead, and `?demo=full`
for a grown farm.

Music in the video: "Big Day Out" by Geoff Harvey – Pixabay.

## License

BSD-3-Clause. See [LICENSE](LICENSE).
