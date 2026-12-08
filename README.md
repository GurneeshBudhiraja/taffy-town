# Taffy Town

A daily candy farm game that lives inside a Reddit post, built with
[Devvit Web](https://developers.reddit.com/docs/capabilities/devvit-web/devvit_web_overview) for
Reddit's Game of the Day hackathon. Play it on [r/TaffyTown](https://www.reddit.com/r/TaffyTown/).

Grow candy on your own little farm, fill the delivery vans before they drive off, and invent a candy in
the Lab. Every day Reddit votes on the inventions, and the winner becomes tomorrow's **Candy of the
Day**: it grows on every farm, the vans pay double for it, and its inventor earns a royalty. The
**Daily Rush** is a three-minute race on your own farm with the same vans for everyone.

See [candy/README.md](candy/README.md) for the full rules.

## Layout

| Path | What is there |
| --- | --- |
| `candy/src/shared` | Game rules shared by client and server: candies, farm rules, the Lab, the Rush, market prices. Pure functions, unit tested. |
| `candy/src/server` | Hono routes on Devvit: farm state and actions, market, Lab entries and votes, the Rush leaderboard, the daily post. Redis through a small `Services` interface. |
| `candy/src/client` | `splash` is the feed card. `farm/` is the game: React screens, and `field3d/` draws the farm with three.js. |
| `candy/tools` | Local server with in-memory Redis, Playwright playtests, the economy simulation, Blender scripts for the models, the release script, and the subreddit art. |
| `docs` | Design notes, the handover, the Devpost draft and submission pictures. |

## Development

Node 24 or newer. From `candy/`:

```bash
npm install
npm run local          # the game at http://localhost:5210/game.html, Redis in memory, no Reddit needed
npm run test:unit      # rules, Lab and economy tests
npm run lint && npm run typecheck
npm run release:test   # upload and install on the test subreddit
npm run release:main   # upload and install on r/TaffyTown
```

Add `?u=name` to the URL to play as another user, `&skew=3600` to jump an hour ahead, and `?demo=full` for a grown farm.

## License

BSD-3-Clause. See [candy/LICENSE](candy/LICENSE).
