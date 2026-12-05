# Full Bars (game id `signal`)

**Pitch:** A few routers, one awkward flat: get wifi to everyone, then see if anyone on Reddit wired it better.

## How it plays
- Every day generates one floor plan (rooms, doorways, the odd brick wall) with 5–7 gadgets and a kit of 2–4
  routers of different reach.
- Drag routers into the flat. The signal glow, the score and each gadget's meter update live while you drag.
  Walls cost signal, brick costs more, doorways are free. Gadget squares count triple.
- The star meter shows one and two stars as you earn them (70% and 90% of the best possible). The third star,
  the perfect setup, stays a mystery.
- **One go-live per flat.** Each gadget checks its signal in turn, then the verdict: percentage of the best
  possible, stars, how many players you beat, how many found the perfect setup, your streak.
- After going live you can flip the board between *Yours*, *Best setup* (the optimum, in gold) and *Everyone*
  (where all players put their routers).
- **Draw your own flat:** an editor (floor, walls/brick, gadgets, router kit, name) publishes a flat as its own
  post, with its own leaderboard. Recent player flats are linked from the result screen.
- Optional, explicit "Comment my result" button (posted as the player; score-only comments go under one
  pinned thread, as Reddit requires).

## Why it should score
- **Delightful UX:** tactile drag with live feedback, router characters, ripple of signal, a go-live moment.
- **Polish:** no instructions screen; works on phone and desktop; server re-scores every submission.
- **Reddit-y:** players make flats for each other; the crowd view and "who found the perfect setup" are
  comment fuel; flair for perfect setups.
- **Daily content:** flats are generated from the date, so there is a new one every day forever, and old
  posts keep their own flat. The true optimum is computed by exhaustive search, so "best possible" is exact.

## Design notes
- Mechanic family: daily optimisation puzzle (same family as bridge-cost or enclosure puzzles). Under-used on
  Reddit: about 7 of 1,490 past hackathon entries.
- References used for look and feel: Dorfromantik (restrained palette, minimal HUD, tiny placement
  animations), Mini Metro / Mini Motorways (bold flat shapes, clear symbols), general "juice" guidance
  (feedback larger than the input, squash and stretch, varied pitch, keep the result screen brief).
- Theme: night-time blueprint. Navy floor, cream walls, mint signal, one warm call-to-action colour.
  Display font Baloo 2, bundled (no external requests).

## Files
- `arcade/src/shared/signal/` plan generator, signal maths and solver, player-flat encoding, API types
- `arcade/src/server/games/signal.ts` routes: state, submit, comment, publish
- `arcade/src/client/signal/` App, Board, Editor, art, sound, styles, feed-card art
- `arcade/tools/signal/tune.ts` generates N days and reports difficulty: `npx tsx tools/signal/tune.ts 30`

## What was tested (locally, in the in-app browser)
- Phone size (390×760) and desktop size (960×680): drag from tray, tap-to-place, live preview, go-live
  sequence, results, the three result views, editor, publishing a flat, opening a published flat as
  another user.
- On Reddit: the app uploads and installs; the install/upgrade trigger ran and created the day's posts
  (seen in `devvit logs`). I could not open reddit.com myself, so nothing was checked visually on Reddit.

## Known gaps
- Not visually verified on Reddit (inline card size, expanded view size, real touch dragging on a phone).
- "Comment my result" and flair rely on Reddit permissions that behave differently in playtest; untested.
- Player-flat names are free text (letters, digits, a few symbols, 32 characters). No report control yet.
- No sound-off persistence between visits.
