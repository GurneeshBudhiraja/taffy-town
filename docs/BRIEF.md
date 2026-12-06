# Build brief: Reddit "Game of the Day" hackathon arcade

Read this whole file before writing code. It is the shared contract for every game in `arcade/`.

## Why we are building this

Reddit's Game of the Day hackathon (Devpost) closes **8 December 2026, 6:00 pm Pacific**. Top prize
$15,000, ten $1,000 honourable mentions. We are building several candidate daily games overnight; the
owner (asleep) will play them in the morning and pick which to submit. So each game must be genuinely
playable and good-looking by morning, not a tech demo.

All games live in ONE Devvit Web app for now (`arcade/`), one entry point per game. Any game that gets
submitted will later be split into its own app, so keep each game self-contained in its own folders.

## What the judges score (equal weight; ties broken by the first)

1. **Delightful UX** – exciting layout and theme; easy and fun to discover what the game offers.
2. **Polish** – as close to publishable as possible; a judge must understand everything by just
   interacting with the post. Launch quality.
3. **Reddit-y** – its own identity, community-minded, fresh to the platform, brings a community together.
4. **Daily Content** – recurring content, challenges and intrigue; smart use of fresh content.

Reddit's own list of what makes a daily game stand out:
- Play starts fast: minimal setup screens, hints in context, never a wall of text.
- Clear visual identity: accessible contrast, legible text, uncluttered controls, responsive feedback.
- Calibrated daily content: bite-sized (1–5 minutes), fair, solvable, varied, worth returning for.
- Focused play: nothing distracting on screen during the puzzle.
- One clear end screen with a meaningful next step: stats, streak, a place to comment. Not several screens.

Reddit says it is NOT looking for:
- **AI slop**: anything that looks auto-generated the moment it opens. UI must fit the viewport, have a
  distinct identity, and be made for human players.
- **On-the-nose Reddit theming** (karma, Snoo, upvote jokes) as a shortcut to "Reddit-y".
- **Common ideas / clones**: space shooters, clones of popular games, simple platformers, collaborative
  storytelling, trivia. A riff on a known idea must be "extremely unique".
- Games that take a long time to load ("30 seconds to load will hurt your score").

## What past winners had in common (from analysing 7 hackathons, 97 prize-winning projects)

- Top prizes go to games **about other players**: players make things others play or vote on, or the
  whole community acts on one shared thing. Player-made content also supplies tomorrow's levels.
- The idea fits in **one line** and is a little odd ("How long can reddit keep a chicken alive?").
- Judges score the **demo post itself**. It must explain itself in seconds, load fast, work on a phone.
- Build for **asynchronous** play. Never require two players online at once. Let each player leave a
  mark for the next one.
- **A lone judge on day one**: the judge opens a post in an empty test subreddit. The game must be fun
  and feel alive with ONE player. Seed it with house content you author (clearly fine: it is our content),
  never with fake "other players".
- Comments should become a conversation about how people solved it, not a wall of identical scores.

## Hard platform rules (Devvit)

- The client runs in an iframe with a strict CSP: **no external requests of any kind** (no CDNs, no
  Google Fonts, no remote images). Bundle every asset in the app.
- Server endpoints are serverless and short-lived (30 s max, 4 MB payload). No websockets, no streaming.
- The inline feed card must not trap scrolling: no internal scroll, no `touch-action:none` or gesture
  capture there. All real play happens in the expanded view.
- Never post or comment automatically. A score comment is only allowed when the player presses a
  separate, clearly labelled button, and it is posted as the player (`svc.commentAsUser`). Never gate
  play on commenting.
- Logged-out visitors exist (`user.name === null`). Let them play; just don't record them on leaderboards.
- `localStorage` is wiped on each app update: store anything that matters on the server.
- Do not use `window.alert`, inline `<script>` tags, or `window.location` navigation.

## Project layout and who owns what

```
arcade/
  devvit.json                 SHARED – do not edit
  src/shared/core.ts          SHARED – seeded RNG, day helpers, GameId, GAME_META
  src/server/services.ts      SHARED – the Services interface (storage, user, posts, comments)
  src/server/app.ts           SHARED – mounts every game's routes
  src/client/lib/platform.ts  SHARED – username, postData, api(), toast(), openGame()
  src/client/splash.ts/.css   SHARED – inline feed card (calls your mountSplashArt)
  tools/local/                SHARED – local test server (in-memory storage)

  src/client/<game>.html          yours
  src/client/<game>/**            yours (main.tsx is the entry; splash.ts exports mountSplashArt)
  src/server/games/<game>.ts      yours (export <game>Routes(svc): Hono, mounted at /api/<game>)
  src/shared/<game>/**            yours (pure logic shared by client and server: generator, scoring)
  public/<game>/**                yours (static assets, served at /<game>/...)
  docs/<game>.md                  yours (design notes + morning test steps)
```

Edit only your own files. If you truly need a shared change (a new Services method, a dependency),
make the smallest possible change, and list it under "Shared changes" in `docs/<game>.md` so it can be
merged by hand. `three` and `@types/three` are already installed. Other games are being built in
parallel in separate git worktrees, so shared-file edits are the one thing that can conflict.

### The Services rule

Game server code must reach the platform ONLY through the `svc: Services` argument (see
`src/server/services.ts`). Never import `@devvit/web/server` in game code. That is what lets the exact
same routes run on Reddit and in the local test server.

### Days and seeds

- The post tells you its day: `postData.day` (client: `import { postData } from '../lib/platform'`;
  server: `svc.postData()`). Format `YYYY-MM-DD` (UTC). `dayNumber(day)` gives "#5".
- Generate the day's puzzle deterministically from a seed such as `` `${game}:${day}` `` using
  `makeRng` from `src/shared/core.ts`, in **shared** code, so client and server agree and old posts keep
  their own puzzle forever. No runtime AI calls, no external data.
- The server must re-validate anything a client submits (recompute the score from the submitted moves).
- A post may carry `postData.custom` (a short string, under ~1.5 KB) for player-made levels.

### Storage keys

Prefix every key with your game id, e.g. `signal:{day}:scores`. Sorted sets for leaderboards, hashes for
counters. Keep values small.

## Running and testing locally

You cannot open reddit.com from the available browser tools. Test locally:

```bash
cd arcade
npm install            # once, in your worktree
npm run build          # vite build -> dist/
npx tsx tools/local/server.ts <PORT>    # serves dist/client + the real API routes, in-memory storage
```

Then open `http://localhost:<PORT>/<game>.html?u=alice&day=2026-12-05`.
- `u=` pretend username (omit it to test a logged-out visitor); use two names to test multi-player effects.
- `day=` the post's day; change it to check that different days give different, good puzzles.
- `http://localhost:<PORT>/splash.html?game=<game>&day=...` shows the inline feed card.
- The in-memory store resets when the server restarts. Rebuild after client changes
  (`npx vite build --watch` in a second process is fine) and restart the server after server changes.

Verify visually, with real screenshots, at a phone size (about 390×760) AND a desktop modal size
(about 900×700). Use the in-app browser tools if you have them (create your OWN tab, always pass your
tabId, never touch other tabs, do not call preview_start/preview_stop). If you have no browser tools,
install Playwright in your worktree and take screenshots with a script; look at the screenshots yourself.
Do not report something as working unless you have seen it work.

`npx tsc --build` must pass before you finish.

## How to work (the owner's explicit instructions)

Build in phases. After each phase, stop, re-read your own implementation, and check it against the
judging criteria above. From time to time switch hats and review it exactly as a hackathon judge would:
open the post cold, on a phone, with no explanation. But do not follow the rubric so literally that the
game loses its soul: it has to be fun first.

Suggested phases:
1. **Design** – write the one-line pitch, the core loop, what a player leaves for the next player, and
   how daily content is generated. Put it at the top of `docs/<game>.md`. Check it against this brief.
2. **Core loop** – generator + rules in shared code with a quick script that generates 60 days and
   proves every day is solvable/fair and varied. Then the playable client and the server routes.
3. **Judge review #1** – play it cold. Fix what confuses.
4. **Look and feel** – its own phase, in sub-steps: (a) search the web for visual and interaction
   references from good games in the genre and note what you take from each; (b) pick a theme: palette,
   type, shapes, motion, sound, and the feel of each interaction; (c) implement; (d) screenshot and
   critique; repeat. It must look and feel like a GAME: tactile, juicy, playful, with motion and
   feedback on every action. Not a form, not a dashboard, not default Tailwind. You are free to
   experiment. Synthesised WebAudio sound effects are welcome (with a mute toggle, default on is fine
   but it must not autoplay before the first tap).
5. **Reddit layer** – the end screen (result, streak, what others did, one clear next step), the
   player-made-content loop, the optional "comment my result" button, the inline splash art.
6. **Judge review #2 and polish** – cold open on a phone size. First 10 seconds must make sense with no
   reading. Empty states (first player of the day) must still feel alive. Loading must be fast.

If while exploring you find a mechanic or twist that clearly makes the game better, use it: you have
freedom to change the design. Record what you changed and why in `docs/<game>.md`.

3D assets: build them in code (three.js primitives) or generate them with Blender headless
(`/Applications/Blender.app/Contents/MacOS/Blender --background --python script.py`, Blender 5.2).
Keep total downloaded assets small (aim for well under 3 MB per game) and lazy-load anything heavy.

Do not recreate any specific existing commercial game (its name, characters, art, levels or look).
Borrowing a mechanic family is fine; the game must have its own identity.

## When you finish

- `npx tsc --build` passes, `npm run build` passes, and you have played the full loop locally as two
  different users and once logged-out.
- `docs/<game>.md` contains: pitch, how to play, design decisions and references used, what you tested
  and how, known gaps, shared changes (if any), and a short "how the owner should test it" list.
- Commit your work in your worktree with a clear message. Do not push. Do not run `devvit upload`.
- Your final message: what you built, what you verified by actually running it, what is unfinished or
  uncertain, and the branch name.
