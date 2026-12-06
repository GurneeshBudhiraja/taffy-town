# Lunch Bunch: four UI looks (for review, 6 Dec 2026)

The whole UI (top bar, buttons, menus, guest maker, leaderboard and the win screen) comes in four
looks. A small "Look" switcher at the bottom of the screen flips between them on a phone. It is
review-only: set `REVIEW = false` in `arcade/src/client/cafe/skins.tsx` before submitting, and set
the chosen look as the default in `readSkin()`.

Code: `arcade/src/client/cafe/skins.tsx` (win screens, switcher) and `skins.css` (all four looks).
Local preview: `http://localhost:5199/lunch.html?u=me&look=chalk|juicy|calm|soft`.

## What the research said

Screens looked at (image search, real screenshots): Royal Match, NYT Connections, Overcooked 2,
Good Pizza Great Pizza, Duolingo, Two Dots, Animal Crossing Pocket Camp, A Little to the Left.

Articles: Game Developer "6 mistakes that drain the juice", GameAnalytics "Squeezing more juice",
Duolingo "streak milestone design", PSU "Why winning feels so good", Indieklem "The diegetic dilemma".

Rules taken from them:

1. Reveal in beats: the scene first, then the stars, then the numbers, then the buttons.
2. Count numbers up; let each star land with its own rising note.
3. One button is clearly the biggest. Everything else is smaller and quieter.
4. Ease everything that appears; never pop things in or out abruptly.
5. Match the effects to the game's mood; save the big moments for big results.
6. Counters and buttons stay as plain overlays (readable); use in-world touches only as flavour.
7. Few elements at once; drawn icons instead of emoji so the set feels like one family.

## The four looks

| Look | Modelled on | Win screen | Menus and buttons |
|---|---|---|---|
| Chalk | Overcooked "Kitchen Complete" card, Good Pizza tablet | The cafe's specials board drops in on strings; the result is written in chalk | Slate boards in wooden frames, chalk lettering, paper-tag buttons |
| Reward | Royal Match, Candy Crush | Dimmed scene, light rays, a lid lifts off a plate and the stars burst out; one giant button | Chunky raised buttons, ribbon header, icon badges on counters |
| Calm | NYT Games, A Little to the Left | Frosted overlay, serif "Perfect.", a row of big numbers, a live countdown, one dark pill | No outlines, serif titles, thin-line icons |
| Party | Duolingo, Pocket Camp | Today's guests hop in with hearts, a coloured headline, three colour tiles, a full-width button | Soft teal and cream, soft shadows, no hard outlines |

## Entrance: feed card, loading screen, home (6 Dec 2026)

What people see first: the inline feed card in the subreddit, then (after Play) the game's loading
screen, then Lesson 1 (first time) or the home screen (returning players).

Looked at: Royal Match, Candy Crush, NYT Wordle/Strands/Connections landing pages, Monument Valley,
Alto's Odyssey, Duolingo home, Two Dots. Read: Apple HIG "Launching" and "Onboarding", Meta's
games-in-feed best practices, Game Developer ("Main menus are the game", "Splash screens are
wrong", "Gone in 60 seconds"), GameAnalytics FTUE tips, Devvit docs (view modes, launch screen,
scroll traps, feature guide, Pixelary write-up), Devpost winners (Hearthvale, TinTen, Heddle).

Rules taken from them:

1. The card shows the game, not a logo: a still of today's real 3D room. It changes every day.
2. No 3D engine on the card: one picture (70 to 86 KB) and about 19 KB of script.
3. One Play button, low and centred, at least 44 px tall.
4. The day's identity in small type, NYT style: number, date, room, guest count.
5. Idle motion is CSS only (hearts pop over guests); none with reduced motion; no sound, no gestures.
6. Returning players see their result on the card ("Solved in 9 moves", stars, streak, See results).
7. The game opens on the same picture as the card (no visual jump), then the live room fades in.
8. A first-time player goes straight into Lesson 1, no menu stop.

Code: `arcade/src/client/cafe/card.ts` (feed card), `cardart.ts` (layout shared with the game's
loading screen), `card.css`. The card reads `GET /api/lunch/card`, which is read-only (unlike
`/state`, it does not mark the player as started).

Room stills live in `arcade/public/lunch/cards/room-<template>.webp`. To re-render them: run the
local server, open `lunch.html?u=cap&day=<a day with that room>` at about 1000x760, then in the
console call `__cafe.stage.setInsets(10,10)`, sync to `__cafe.puzzle.solution`, `showFinished()`,
render, and POST the trimmed canvas to `/local/save-card?name=room-<template>.webp` (local server
only). Head positions for the hearts are in `CARD_ROOMS` in `cardart.ts`.

Local checks: `cards.html?looks=chalk,juicy&w=360&h=512` (copy the review page into dist after a
build) and `lunch.html?holdboot` to keep the loading screen up.
