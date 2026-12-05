# Game brief: `cafe` — a daily seating puzzle (working title "Cafe Chaos")

Read `docs/BRIEF.md` first. Your game id is `cafe`. Local test port: **5202**.

## Starting point

The owner has an existing project of their own at
`/Users/gurneeshbudhiraja/Desktop/meta/code/meta-hack/cafe-chaos` (read-only reference; do not modify
it). It is a WebXR cafe game with its own design brief (`docs/game-brief.md`, `START-HERE.md`), a
Blender greybox (`models/_blender/cafe-greybox.blend`) and GLB models (`models/*/…glb`): cafe shell,
tables, window booth, quiet corner, bar, guests (tofu, onigiri, mochi …), accessories, mood ring, demand
bubble, coin. Read its docs and look at its models first: the characters, mood and names are the
owner's own work and you may reuse and adapt them freely (copy what you need into `arcade/public/cafe/`).

The owner's idea: a gamified seating puzzle in the spirit of the seating-logic genre (guests with fussy
preferences who must be placed so everyone is happy), with **varied environments** and **enough assets
that scenes are assembled dynamically and rarely repeat**, and a fresh puzzle generated every day.

Do NOT recreate "Is This Seat Taken?" or any other specific game: not its levels, characters, art, UI or
wording. The genre (constraint seating) is fair game; the identity must be ours.

## Direction (you may improve on this)

- **One line:** "Seat today's fussy guests so nobody storms out."
- **Core loop:** a small scene (cafe today, maybe a tram, cinema row, wedding table, picnic, ferry on
  other days) with seats that have properties (window, corner, by the door, next to X, facing Y, at the
  bar, in the sun …). 6–9 guests arrive, each with one or two preferences shown as a short readable
  line and an icon. Drag guests onto seats. Guests react immediately (delighted / grumbling), so the
  rules are learned by doing, not by reading. Solve = everyone happy. Score = fewest moves and/or time.
- **Generation:** build the puzzle backwards from a hidden valid seating so a perfect solution always
  exists, then choose preferences that are true in it; verify solvable, tune so the solution is not
  trivially forced or hopelessly ambiguous. Different scene templates + furniture layouts + guest casts
  + preference mixes from the day's seed. Write a script that generates 60 days and checks solvability,
  difficulty spread and variety.
- **What players leave for each other (the Reddit layer):**
  - *Player-made guests.* After playing, a player can create a guest: pick a look, give a name, and
    choose one preference from a structured picker (so the logic stays valid and no free-text rules need
    moderating; the name is the only free text, keep it short and filtered). Community guests then turn
    up in later days' puzzles with credit ("u/alice's guest"). On day one, a house cast you write fills
    the role.
  - *Crowd stats on the end screen:* share of players who seated everyone, your moves/time percentile,
    and "today's most difficult guest" (the one most often left unhappy across all players): natural
    comment bait.
  - Streaks, and the optional "comment my result" button.
- **Feel:** cosy, characterful, a bit chaotic. Guests should have personality: idle wiggles, a happy
  bounce, a sulk, speech bubbles. This game lives or dies on charm.
- **Rendering:** your call after inspecting the models and their sizes. An isometric three.js scene
  (orthographic camera, soft lighting) using the owner's GLB models would look distinctive, but it must
  load fast and run well on a phone inside an iframe; lazy-load three and the models, show an instant
  lightweight first paint, and have a plan if models are too heavy (simplify in Blender headless, or
  build stylised versions from primitives). A hand-built 2.5D look is acceptable if 3D threatens load
  time or polish. Decide early and say why in `docs/cafe.md`.

## Server (`src/server/games/cafe.ts`, mounted at `/api/cafe`)

Suggested: `GET /state` (my result for this post's day, streak, community guests needed for today's
puzzle), `POST /solve` (submitted seating + move count + time; server re-validates against the generator
and records stats), `GET /results`, `POST /guest` (create a player guest), `POST /comment` (optional,
explicit). Keys prefixed `cafe:`.
