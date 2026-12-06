# Handover: four candidate games for Reddit's Game of the Day hackathon

Updated 5 Dec 2026. Deadline: **8 December 2026, 6:00 pm Pacific**.

All four games are merged on the `games` branch and live on Reddit as one test app:
`test-hack-26`, version 0.0.9, in r/test_hack_26_dev2. Each game has its own post for today.

| Game (id) | One line | Notes |
|---|---|---|
| Full Bars (`signal`) | Place a few routers to get wifi to everyone; one go-live a day | `docs/signal.md` |
| Cafe Chaos (`cafe`) | Seat today's fussy guests so nobody storms out (3D, your cafe-chaos characters) | `docs/cafe.md` |
| Odd Clue Out (`clue`) | Write one clue for the secret word, then spot the bluffer | `docs/clue.md` |
| Paint Line (`paint`) | Send paint wagons in the right order to finish a player's drawing | `docs/paint.md` |

## What has and has not been checked
- Every game was built and played locally (phone size, several users, logged out) by its builder, and
  each was then re-checked by a second pass: proof/check scripts re-run, the opening of a round played.
- **Nothing has been seen on Reddit by Claude** (its browser tools cannot open reddit.com). Uploads,
  installs and the daily-post trigger were confirmed through the CLI and logs only.
- Sound has not been heard in any game. Real-phone touch has not been tried in any game.

## Test on Reddit (the part only you can do)
Open r/test_hack_26_dev2 and open each of today's four posts. For each, check:
1. The feed card fits and the Play button opens the game full screen.
2. The first ten seconds make sense with no reading.
3. Touch works on your phone (dragging in Full Bars and Cafe Chaos; typing in Odd Clue Out).
4. The end screen appears, and "Comment my result" posts as you, as a reply under one pinned comment.
5. The player-made-content step: draw a flat (Full Bars), make a guest (Cafe Chaos), draw a picture
   (Paint Line). Full Bars and Paint Line create a new post.
If a post shows a blank or placeholder page, refresh once: the posts were created before the games
were merged.

## Test locally
    cd arcade && npm install && npm run build && npx tsx tools/local/server.ts 5210
    open http://localhost:5210/signal.html?u=alice&day=2026-12-05     (also cafe / clue / paint)
`u=` is a pretend username (leave it out to be logged out); `day=` picks the day.
For Odd Clue Out, `u=bob` is an insider and `u=alice` is a bluffer on 2026-12-05.

## Known gaps to weigh before choosing
- **Paint Line** is the closest to an existing store genre (conveyor "flow" puzzles). Its difference is
  that players draw the levels. Colour is the only cue; no colour-blind mode.
- **Odd Clue Out**: a bluffer can peek by opening the post logged out. The 84-word list has been
  machine-checked but not read by a second person.
- **Cafe Chaos**: three.js plus models is about 2 MB to download; check load time on a phone. Busy days
  show many wish signs. WebGL inside Reddit's app is untested.
- **Full Bars**: player flat names are filtered free text with no report button yet.
- Lint errors remain in Paint Line (style rules, not behaviour). `npx tsc --build` passes for everything.

## Before submitting
- Each submitted game needs **its own app with its final name** (names are permanent). Create it at
  developers.reddit.com/new, copy the game's folders into a project with that name in `devvit.json`
  (or keep this project and remove the other entry points), and upload. Do this by 7 December.
- Do not update a submitted app during judging (9–16 December).
- The second test app, `test-hack-26-02`, is unused and can be ignored.
- A live VERIPIE_API_KEY appeared in this session's tool output; rotate it if the transcript is shared.

## Lunch Bunch (6 Dec 2026): the cafe game, redesigned
Live on the test app from version 0.0.11 as its own game (`lunch`): its own feed card, its own full-screen
page and its own saves (keys start with `lunch:`; same puzzle engine and server routes as Cafe Chaos,
mounted at `/api/lunch`). A Lunch Bunch post is created daily and by the moderator menu item
"Arcade: new Lunch Bunch post".
- Code: `arcade/src/client/lunch/` (pen renderer `pen.ts`, calm rooms `world.ts`, stage, interface),
  feed card `lunch-splash.html`, guest models from `tools/blender/guests.py` (`public/lunch/guests.glb`).
- Local: `npm run local -- 5199`, then `http://localhost:5199/lunch.html?u=you&day=2026-12-08`.
  With live reload: also start `tools/sketch/vite.config.ts` (port 5230), which forwards `/api` to 5199.
- Art tests and Blender scripts: `arcade/tools/blender/`, `arcade/src/client/sketch/`, images in `docs/art/`.
