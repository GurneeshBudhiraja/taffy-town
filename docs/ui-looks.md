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
