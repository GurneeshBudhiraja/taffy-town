# Taffy Town

A daily candy farm game that lives inside a Reddit post, built with
[Devvit Web](https://developers.reddit.com/docs/capabilities/devvit-web/devvit_web_overview) for
Reddit's Game of the Day hackathon. Play it on [r/TaffyTown](https://www.reddit.com/r/TaffyTown/).

Every Redditor gets their own little candy farm: sow lollipops, gumdrops and eight more candies, water
them, pick them when they are ripe, and fill the orders on the delivery vans before the drivers give up
and drive off. Granny Taffy shows new players around. Everything on screen was modelled for the game in
Blender.

## Every day

- **The Candy Lab.** Mix up to three candies in the flask, colour and name your new candy, and enter it
  in the day's taste test. Everyone gets three votes. At 7 pm Eastern the winner becomes tomorrow's
  **Candy of the Day**: it grows on every farm, the vans pay double for it, and its inventor earns a
  royalty on every crate anyone delivers. The day's post is named after it.
- **The Daily Rush.** Three minutes on your own farm, with the same vans arriving at the same moments
  for everyone. Stars, your rank, a streak, and the town's total.
- **Prices move** with what the whole town delivered yesterday.

## With other Redditors

- List spare candy in your stall; other players buy it while you are away.
- The town works towards a weekly goal of vans filled together.

## For moderators

Install the app and it makes the day's post; a new post appears every day at 00:05 UTC. The subreddit
menu has "Taffy Town: new post" to make one by hand.

## Layout

| Path | What is there |
| --- | --- |
| `src/shared` | Game rules shared by client and server: candies, farm rules, the Lab, the Rush, market prices. Pure functions, unit tested. |
| `src/server` | Hono routes on Devvit: farm state and actions, market, Lab entries and votes, the Rush leaderboard, the daily post. Redis through a small `Services` interface. |
| `src/client` | `splash` is the feed card. `farm/` is the game: React screens, and `field3d/` draws the farm with three.js. |
| `tools` | Local server with in-memory Redis, Playwright playtests, the economy simulation, Blender scripts for the models, the release script, and the subreddit art. |
| `docs` | Design notes, the handover, the Devpost draft and submission pictures. |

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

## License

BSD-3-Clause. See [LICENSE](LICENSE).
