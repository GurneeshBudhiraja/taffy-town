# Game brief: `paint` — solve a puzzle to finish a redditor's pixel drawing (working title "Paint Line")

Read `docs/BRIEF.md` first. Your game id is `paint`. Local test port: **5204**.

## Why this game

"Flow"/conveyor ordering puzzles are the hottest hybrid-casual mechanic of 2026 (six of the top ten by
spending), and drawing games are the most-rewarded category in past Reddit hackathons, but almost nobody
has combined an ordering puzzle with player-drawn pictures. The pitch: **every pixel drawing a redditor
makes becomes a puzzle that other redditors solve to reveal it.**

## Direction (you may improve on this, and you may simplify the mechanic)

- **One line:** "Send the paint carts in the right order to finish today's drawing, then draw tomorrow's."
- **The picture:** a small pixel drawing (around 10×10 to 12×12, up to ~6 colours) shown at the start as
  an uncoloured outline/grey canvas.
- **A workable mechanic (suggested):** paint carts wait in a few lanes; only the front cart of each lane
  can be sent. A sent cart has a colour and a number of shots. It rides once around the edge of the
  canvas; as it passes each row and column end it looks straight in and paints the first still-unpainted
  cell it can see if that cell is its colour (a cell is visible when everything between it and that
  edge is already painted). A cart that finishes its lap with shots left parks in a small holding bay
  (for example 4 slots) and can be sent again; if the bay overflows, you are stuck and must undo/restart.
  So the puzzle is choosing the order that peels the picture from the outside in without clogging the
  bay. You may flip the fiction (reveal vs paint) as long as the end state is the artist's finished
  picture and the moment of completion feels great.
- **Any drawing must become a fair level automatically:** generate the carts by simulating a valid
  solution (work out an outside-in painting order, cut it into carts, then arrange carts into lanes with
  controlled shuffling), and prove solvability with a solver/simulator within the bay limit. Tune
  difficulty by lane count, bay size and how shuffled the lanes are. Reject or adjust drawings that
  cannot make a decent level (too few colours, too empty).
- **If the conveyor mechanic proves too heavy to get polished tonight**, fall back to a simpler ordering
  puzzle that still turns any drawing into a level (your design), and say so. A polished simple game
  beats an unfinished clever one.
- **Scoring:** fewest carts sent / fewest re-sends / time; stars. One undo stack so it never feels
  punishing.
- **What players leave for each other (the heart of it):**
  - *Draw one.* After solving, the player is invited to draw their own picture in a tiny editor (grid,
    fixed palette, mirror/fill/undo, a title). It is checked for level quality and added to the pool.
  - *Daily picture:* each day features one picture (house drawings you author for at least the first
    30 days so day one is great; later the community pool, by votes). Credit the artist prominently:
    "Today's drawing by u/alice".
  - *More to play today:* after the daily, offer a few community drawings to solve and upvote.
  - End screen: the finished picture big and proud, artist credit, your stars, how many solved it,
    a "like this drawing" heart, streak, optional explicit "comment my result" button.
- **House drawings:** author at least 30 charming pixel drawings in code/data (animals, food, objects,
  small scenes). They set the tone, so make them good; avoid any copyrighted characters or logos.
- **Safety:** drawings are user content. Provide a report control; a reported drawing is hidden after a
  small number of reports and never auto-featured. Titles: short, filtered.
- **Feel:** chunky, satisfying, toy-like. Paint should splat, carts should trundle, the bay should feel
  tense when nearly full, completion should be a small celebration. Sound helps a lot here.

## Server (`src/server/games/paint.ts`, mounted at `/api/paint`)

Suggested: `GET /state` (today's drawing + level, my result, streak), `POST /solve` (the move list;
server replays it in the shared simulator to validate), `POST /drawing` (submit a drawing; server
validates and generates its level), `GET /community` (a few drawings to play), `POST /like`,
`POST /report`, `GET /results`, `POST /comment`. A drawing fits in a short string (palette index per
cell), so it can live in storage and in `postData.custom`. Keys prefixed `paint:`.
