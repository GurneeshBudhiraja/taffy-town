# Cafe Chaos (`cafe`)

**One line:** Seat today's fussy guests so nobody storms out.

A daily seating puzzle in a tiny 3D toy diorama. Six to nine snack-spirit guests (mochi, onigiri,
tofu: the owner's own characters) queue outside. Each holds up one or two wishes. Drag them to seats
until everybody is happy, in as few moves as you can.

## How to play

- Drag a guest onto a seat (or tap a guest, then tap a seat). Dropping on a taken seat swaps.
- The little signs over each guest are their wishes. Tap a guest to read them in words.
  A sign turns green when the wish is met and red when it is broken; the guest bounces or sulks
  and says a line about it.
- While you hold a guest who cares about a kind of seat (window, door, shade…), those seats show a
  gold badge, so "which seats count as window seats?" is never a guess.
- Everyone seated and happy = solved. Par is one move per guest. 3 stars = no re-seats.
- The bell asks the waiter for one correct placement (+3 moves).
- Dragging a seated guest back onto the queue strip is free.

## Core loop and what players leave for each other

1. Play today's scene (1 to 5 minutes).
2. One end sheet: stars, moves vs par, time, streak; "you beat X% of today's hosts", share who were
   flawless, average moves; **today's fussiest guest** (the one who grumbled at the most players).
3. One clear next step: **Send a guest to tomorrow's cafe.** Pick a shape, colour, accessory, a
   name (2 to 10 letters, filtered) and one wish from a structured picker. That guest joins the
   queue in a later day's puzzle with "u/you's guest" on their ticket, and their wish is honoured
   by the generator. Day one works without any of this: the house cast of 18 fills every puzzle.
4. Optional, separate button: "Share my result as a comment…" then "Post as a comment" (posts as the
   player; never automatic; one per day). The comment names who grumbled at you, so comments differ.

## Daily content

Everything comes from the seed `cafe:{day}` in shared code (`src/shared/cafe/`):

- **Scene:** four templates in a shuffled 4-day rotation, never the same two days running:
  cafe (bench, bar, tables, door, windows), tram (window bench, doors, facing seats, front/back),
  picnic (blankets, park bench, shady tree, pond logs, radio), cinema (three stepped rows, aisle).
  Inside a template the seed picks the furniture modules, door/aisle/tree position, which seats are
  window seats, which seats are blocked today (reserved sign, suitcase, hamper, traffic cone),
  decor, cushion colours and time of day (morning, noon, dusk, night lighting).
- **Difficulty by weekday:** Mon 5 guests, Tue/Wed 6, Thu/Fri 7, Sat 8, Sunday rush 9.
- **Puzzle:** built backwards. Seat everyone at random (the hidden solution), give each guest a wish
  that is true in that seating, then add second wishes until only a handful of complete seatings
  remain (at most 6 on easy days, 2 on Sundays; a backtracking solver counts them).
  So a perfect, zero-re-seat solution exists by construction.
- **Wish types:** wants / avoids a kind of seat, next to X, not next to X, same table (blanket, row)
  as X, not at X's table, across from X, elbow room, hates sitting alone, next to any mochi/onigiri/
  tofu, never next to one.

### Proof (`npx tsx src/shared/cafe/check.ts`, run from `arcade/`)

Generates 60 days and fails loudly if any day is not: deterministic; solved by its hidden seating;
solvable by the independent solver; replayable through the same `replay()` the server uses as a
flawless 3-star win; free of overlapping or off-board seats; and free of duplicate shape+colour.
It also generates 40 puzzles with player-made guests (every portable wish, every scene).
Last run: all 60 OK; 15 days per scene; 60 distinct seat layouts out of 60; a careful player who
never re-seats wins only 16% of the time on average (so it is a real puzzle, not a formality);
generation averages 17 ms, worst 151 ms; 80 of 80 player-guest wishes kept exactly as chosen.

## Design decisions

- **3D, with the owner's own models.** Guests are the owner's GLB snack spirits from
  `cafe-chaos/models/11-guest` (copied to `arcade/public/cafe/models/`, 1.3 MB for all three species
  plus accessories). Their existing clips do the acting: `Idle` and `Impatient` in the queue,
  `Lifted` while dragged, `SitHappy`, `SitUnhappy`, `SitIdle`, and `SitEating` after the win.
  Skins are tinted at runtime with the palette from the model notes; accessories hang on the rig's
  attach points.
- **Scenery from primitives, not the cafe-shell GLB.** The shell is 3.1 MB and only covers the cafe.
  All furniture and all four environments are built in code (`props3d.ts`) from rounded boxes and
  cylinders with small procedural textures, so every scene loads instantly and shares one toy look.
- **Fast first paint.** `cafe.js` (about 52 KB) paints the title screen at once; three.js and the
  stage (about 680 KB) and the models load in parallel behind it.
- **Orthographic diorama camera** fitted to the area between the top bar and the bottom card, at
  phone and desktop sizes. The queue stands on its own strip below the board.
- **Moves, not a timer.** Guests react at once, so rules are learned by doing; counting moves
  rewards thinking first without any time pressure. Time is recorded only as a tie-break.
- **Identity:** "toy cafe on a table": warm paper background, ink-brown outlines, cream tickets,
  chunky pressable buttons, shape+colour tokens (circle, triangle, square) as the visual language.
- **Sound:** synthesised WebAudio blips (pick up, thump, happy chirp, grumble, win jingle), mute
  button, nothing plays before the first tap.

### References used (look and feel phase)

- Dorfromantik developer interviews (Game Developer, 80.lv): the most repeated action must be the
  most satisfying; tiny animation plus a sound on every placement; board-game feel. Taken: hop,
  squash and thump on every drop, immediate character reaction.
- A Little to the Left (Game Developer): one tightly scoped verb. Taken: the whole game is
  pick up / put down.
- Reviews of the seating-logic genre (GamesRadar, DBLTap, Cubed3 on a commercial seating game):
  visual clarity over abstract grids, no tutorial, no time pressure, whimsy to offset the logic.
  Taken as principles only. Characters, art, scenes, UI, wording and wish icons are our own; the
  cast is the owner's snack spirits.

## Server (`src/server/games/cafe.ts`, all keys start `cafe:`)

- `GET /state` my result, streak, crowd stats, the player-made guests in this day's puzzle.
- `POST /solve` body `{log, seconds}`. The server regenerates the puzzle and **replays the move
  log**; it rejects malformed, illegal or unfinished logs, recomputes moves, hints, stars and who
  grumbled, clamps the time, and records the first finish only. Logged-out players get their
  comparison but leave no record.
- `GET /results`, `POST /guest` (logged in, must have finished today, name filter, structured
  fields validated, one guest per player per day, 400 per day cap), `POST /comment` (explicit
  button only; text is composed on the server from the stored result plus an optional short note).
- Player-made guests for day D are picked (seeded) from guests made on the five days before D and
  frozen the first time anyone opens day D, so a post keeps its puzzle forever.

## What I tested, and how

Local server on port 5202, in-app browser, real screenshots.

- Phone size 390×760: all four scenes render (cafe 12-05, tram 12-04, picnic 12-03 and 12-07,
  cinema 12-06 with 9 guests).
- Full loop as `alice` by real drags: 8 guests, flawless, server accepted, end sheet with
  3 stars, streak 1, "first host today".
- Full loop as `bob`: a wrong seat (guest grumbled, red sign, speech line), dropping onto a taken
  seat (occupant bumped back to the queue), waiter hint (+3 moves), tap-guest-then-tap-seat,
  finish; end sheet showed 2 stars, "beat 0% of 2 hosts, 50% flawless, average 9.5", fussiest guest.
- Returning player: reloading as `bob` shows the finished room and the end sheet.
- Player-made guest: `bob` made "Wasabi" in the creator (live 3D preview); `Wasabi` then appeared
  in the 12-07 puzzle as "u/bob's guest" with the chosen wish.
- Logged out (no `u=`): played 12-07 to the end; end sheet shown, nothing recorded, log-in prompt.
- Desktop size 900×700: tram scene fits.
- Inline card: `splash.html?game=cafe`.
- Server by curl: unfinished log rejected, illegal seat rejected, guest before finishing rejected,
  rude name rejected, valid solve recorded, comment posted once and refused the second time.
- `npx tsc --build`, `npm run build`, and the 60-day check all pass. No console errors seen.

## Known gaps and honest caveats

- **Not run on Reddit.** Everything was tested on the local server only. The comment route and
  WebGL inside the Reddit webview are untested there.
- **Sound was not heard**: the test browser gives no audio. The code path runs without errors.
- **Mid-drag visuals** (lifted pose, seat ring highlight, tilt) could not be screenshotted; the
  results of drags were verified, the in-between frames were not looked at.
- **Desktop** was checked on one scene only; on wide screens the queue strip slightly overlaps the
  front edge of the board.
- **9-guest Sundays** are busy on a phone (up to 17 wish signs). Playable, but the densest day.
- **Easy picnic days** block up to five seats with hampers, which looks a little cluttered.
- **Cheating:** the puzzle is generated on the client, so a determined player can compute the
  solution. The server guarantees a submitted game is legal and finished, not that it was unaided.
- **Name filter** is a small blocklist plus a letters-only rule; it will miss creative rudeness.
- **Fonts:** system rounded font stack (no font bundled).
- The feed card shows five house guests picked from the day's seed for decoration; they are not
  necessarily the five in that day's queue.
- A local-only test hook `window.__cafe` exists when not running on Reddit.
- `src/shared/cafe/check.ts` is a script that lives beside the shared code so it stays in my folders.

## Shared changes

None. No shared file was edited. (`arcade/public/cafe/models/*.glb` are new files in my folder.)
The post title still uses the default "Cafe Chaos #N"; a nicer per-day title would need the shared
`titleFor` map in `src/server/posts.ts`.

## How the owner should test it

```bash
cd arcade && npm install && npm run build
npx tsx tools/local/server.ts 5202
```

1. Phone-sized window: `http://localhost:5202/cafe.html?u=alice&day=2026-12-05` (cafe, 8 guests).
   Drag guests, watch them react, try the bell, finish.
2. On the end sheet press "Send a guest to tomorrow's cafe", make one, send it.
3. Open `...?u=bob&day=2026-12-07`: alice's guest is in the queue with her name. (A day's guest
   list freezes the first time that day is opened, so open a day you have not opened yet.)
4. Other scenes: `day=2026-12-04` tram, `day=2026-12-03` picnic, `day=2026-12-06` cinema at night
   (the 9-guest Sunday rush).
5. Open step 1 again as `bob`: the end sheet now compares you with alice.
6. Logged out: drop `u=` from the URL.
7. Feed card: `http://localhost:5202/splash.html?game=cafe&day=2026-12-05`.
8. `npx tsx src/shared/cafe/check.ts` prints the 60-day report.
