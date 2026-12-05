# Paint Line (`paint`)

**Pitch:** every pixel drawing a redditor makes becomes a puzzle. Send little paint wagons round a
wooden toy track in the right order to finish today's drawing, then draw tomorrow's.

Status: playable end to end on the local test server. Not yet run on Reddit itself (see "Known gaps").

## How to play

- The picture (12×12) starts as dots on paper: one dot per square, in that square's colour.
- Wagons wait in 3 or 4 lanes. Only the front wagon of a lane can be sent. Each has a colour and a
  number of shots.
- A sent wagon rides **once** round the track, clockwise from the yellow pad (bottom left). At each
  of the 48 stops it looks straight into the picture. If the first unpainted square it sees is its
  colour, it paints it. Big dots mark the squares the track can see right now.
- Empty wagon: it pops and is gone. Paint left over: it parks in the **siding** (2–3 slots) and can
  be sent again. A lane wagon that needs to park when the siding is full is a **jam**: undo.
- Score = number of sends. 3 stars for matching the best line the solver found, 2 stars within
  three sends of it, 1 star for finishing. Undo and restart are free (undos are shown as a stat).
- After solving: the finished picture, who drew it, crowd stats, streak, a like heart, and the
  main next step, **Draw your own puzzle**.

## What players leave for each other

- **Draw one:** 12×12 editor, 14 colours, pencil / fill / eraser / mirror / undo / clear, a title.
  The server checks it (at least 36 squares, 3–8 colours, no one colour over 80%, clean title),
  generates its level, proves it by construction, and adds it to the gallery at once.
- **More drawings:** "Most liked", "Fresh from redditors", "Your drawings", and a house sketchbook
  (10 extra drawings of ours, clearly labelled "house", so the wall is never empty on day one).
  Unsolved drawings show as dots; solved ones in full colour with your stars.
- **Its own post:** the artist can press "Give it its own post" (explicit button, once a day). The
  post carries `postData.custom = <drawing id>` and opens straight into that puzzle.
- **Daily:** days 1–30 are house drawings (`src/shared/paint/house.ts`). After that the server
  features the best-liked community drawing not yet featured, falling back to the house set.
- **Likes** rank the gallery and choose future dailies. **Report** hides a drawing for the reporter
  at once and for everyone after 3 reports; hidden drawings are never featured.
- **Comment my result:** optional, shows the exact text first, posted as the player. It includes
  the player's opening three wagons and asks "How did you start?" so comments are not identical.

## Design decisions

- **Mechanic kept as briefed** (no fallback needed): the conveyor lap with the line-of-sight rule.
  One wagon moves at a time, so the state is easy to read and undo is exact.
- **Full information:** the picture is visible as dots from the start. A hidden picture would make
  the puzzle a guess. The reveal is dots turning into solid colour.
- **Any drawing becomes a fair level** (`src/shared/paint/generator.ts`): simulate painting from
  the outside in to cut the picture into wagons (that order finishes it with no parking), deal the
  wagons into lanes keeping that order, then for Medium/Tricky try swaps and keep each one only if
  the solver still finishes the level. The solver's answer is par, and it is exact (iterative
  deepening on re-sends).
- **Difficulty by weekday:** Mon/Tue Easy, Wed–Sat Medium, Sun Tricky. Easy and Medium have 3
  sidings, Tricky has 2. I changed Saturday from Tricky to Medium after playing it: three natural
  taps jammed a 2-siding level, which is a rough first impression.
- **Jam instead of blocking:** a wagon that cannot park is allowed to go and jam, with a big Undo.
  It makes the siding feel tense without punishing.
- **Tapping ahead** finishes the current animation instantly, so fast players are never waiting.
- **Theme:** a craft table. Teal cutting mat, cream paper, a wooden toy railway, poster-paint
  colours, ink outlines with hard drop shadows, and a pixel font drawn in code for headings and
  wagon numbers. All sound is synthesised (rising pentatonic splats per lap, clunk on parking, a
  jam buzz, a win arpeggio); mute button top right; nothing plays before the first tap.

### References used (one short research pass)

- The "conveyor shooter" family that is popular this year (several games named *Pixel Flow* and
  similar): numbered ammo per unit and a small parking row. I kept the mechanic family only. Ours
  paints instead of destroying, sends one wagon at a time, has exact undo and a par, and every
  level is a player's drawing. No art, names or levels were taken.
- Game-feel writing (GameAnalytics "Squeezing more juice", Game Developer "springs explained",
  notes on Balatro's rising-pitch scoring): squash on press, overshoot on pop, pitch climbing with
  each hit in a chain, feedback matched to the core action.

I did not get to a second, deeper look-and-feel research pass.

## Proof and tests

`cd arcade && npx tsx src/shared/paint/scripts/prove.ts` generates every house drawing at every
difficulty (40 × 3 = 120 levels) and the first 60 dailies, solves each, replays the solver's moves
through the public simulator, checks they win at exactly par, and runs two simulated players
(careless = random legal moves; greedy = sends a wagon that empties if one exists). Last run:

```
difficulty 1: 40 levels, carts 8-20 (avg 15.7), needs the bay in 0,  careless wins 84%, greedy wins 100%, 1.6 sends over par
difficulty 2: 40 levels, carts 8-20 (avg 16.1), needs the bay in 16, careless wins 66%, greedy wins 100%, 2.6 sends over par
difficulty 3: 40 levels, carts 9-20 (avg 16.8), needs the bay in 24, careless wins 28%, greedy wins 93%,  2.7 sends over par
ALL 120 house levels and 60 dailies (54 distinct) proven solvable; solver lines replay to a win at par.
```

Slowest level generation was about 250 ms (Tricky); community drawings use Medium (15 ms worst).

Checked by running it in a browser against the local server (port 5204), looking at screenshots:

- Phone size 390×760, user `alice`: solved the day-5 puzzle (its Tricky version, before I moved
  Saturday to Medium; the Medium version was only loaded, not played) with the solver's line by clicking
  wagons (lanes and siding), saw splats, parking, the celebration and the end screen (3 stars,
  "1 day streak", "first to finish").
- `alice` drew a picture in the editor (fill, drag strokes, palette, title), submitted it, got
  "It's a puzzle now! 17 paint wagons", and pressed "Give it its own post" (server log showed the
  post with `custom=<id>`).
- `bob` opened that post, solved alice's drawing (tapping ahead of the animations), saw "drawn by
  u/alice", liked it, opened the comment sheet and posted (server log showed the comment as bob),
  then opened the gallery. Alice's list then showed 1 like and 1 solve.
- Jam, Undo and Restart; the How to play sheet; first-time tips with a cleared `localStorage`.
- Desktop 900×700, logged out: the landscape layout loads and looks right (I did not play a
  full game at that size).
- Feed card (`splash.html?game=paint`): animated teaser of the day's picture being painted.
- By `curl`: a logged-out solve is validated and not recorded; truncated and illegal move lists are
  rejected; a logged-out drawing, a rude title and a too-empty drawing are refused; three reports
  hide a drawing from other players.
- `npx tsc --build` and `npm run build` pass. Client bundle: about 50 KB JS + 13 KB CSS, no assets.

## Known gaps (honest list)

- **Never run on Reddit.** Only the local test server. `devvit playtest` has not been tried, so
  `createPost`, `commentAsUser`, the CSP and the real Redis adapter are unverified for this game.
- **Sound is unheard.** I cannot listen; I only know it runs without errors.
- **Colour only.** Wagons and dots are told apart by colour alone; there is no colour-blind mode.
- **Not exercised in the UI:** the Report confirmation sheet (the route was tested by `curl`),
  "Go for 3 stars" replay, a streak longer than one day, and a community drawing being picked as a
  daily after day 30 (code path only).
- The logged-out end screen was not reached through the UI (the anonymous solve route was tested).
- The editor canvas does not redraw on a window resize until the next stroke.
- `npm run lint` reports style errors in my files (ref writes during render, a setState-in-effect
  rule). Type-check and build are clean.
- The second judge review and a second look-and-feel pass were cut for time. Things I would do
  next: a short animated demo of the sight rule for first-time players, cell seams on large painted
  areas, bigger lane wagons on the desktop layout.
- "Give it its own post" lets players create posts through the app account (one a day each). If
  that is too much for a small subreddit, remove the button in `Editor.tsx` and the `/post` route.

## Shared changes

None. No shared file was edited.

Two things worth knowing when merging:

- `src/server/games/paint.ts` sets `titleFor.paint` (the hook exported by the shared
  `src/server/posts.ts`) to give daily posts a nicer title. That is an assignment from my file,
  not an edit to `posts.ts`.
- My worktree branch was created from `main`, which did not contain `arcade/`. I fast-forwarded it
  to the local `games` branch (commit 86f83e0) before starting, so this branch sits on top of
  `games`.

## How the owner should test it

```bash
cd arcade
npm install
npm run build
npx tsx tools/local/server.ts 5204
```

1. Open `http://localhost:5204/paint.html?u=alice&day=2026-12-05` at phone width. Tap wagons.
   Try to jam the siding, then Undo. Finish the picture.
2. On the end screen press **Draw your own puzzle**, draw something, give it a title, submit.
3. Open `http://localhost:5204/paint.html?u=bob&day=2026-12-05`, finish the daily, press
   **More drawings**, and play alice's drawing. Like it.
4. Open `http://localhost:5204/paint.html?day=2026-12-06` (no `u=`) for a logged-out visitor on a
   Tricky day (2 sidings).
5. Open `http://localhost:5204/splash.html?game=paint&day=2026-12-05` for the feed card.
6. `npx tsx src/shared/paint/scripts/prove.ts` to re-run the proof.

## Files

- `arcade/src/shared/paint/`: `sim.ts` (rules), `solver.ts`, `generator.ts`, `quality.ts`,
  `house.ts` (40 drawings), `daily.ts`, `palette.ts`, `api.ts`, `text.ts`, `scripts/prove.ts`
- `arcade/src/server/games/paint.ts`: `/state`, `/solve`, `/drawing`, `/community`, `/like`,
  `/report`, `/comment`, `/post`
- `arcade/src/client/paint/`: `main.tsx`, `Play.tsx`, `scene.ts` (canvas), `End.tsx`,
  `Gallery.tsx`, `Editor.tsx`, `ui.tsx`, `pixelfont.ts`, `audio.ts`, `net.ts`, `splash.ts`,
  `paint.css`
