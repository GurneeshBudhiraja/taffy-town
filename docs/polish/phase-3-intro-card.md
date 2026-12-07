# Polish phase 3: the feed card and the intro

## Plan
- Feed card (602 × 512 on Reddit web): a hero picture of a candy farm rendered in Blender from the game's
  own models (`tools/models/hero.py`), the name coming in letter by letter, the day, a line about the
  player's own farm, and one button.
- Intro inside the game: the same picture and name while the farm and models load (it doubles as the
  loading screen), then it fades while the camera glides down onto the farm and the controls slide in.

## Critique and decisions
- *An intro adds waiting.* It never waits longer than loading needs plus 1.7 s; a tap skips it; the
  second visit of the day plays a 0.5 s version.
- *The card must stay light.* No 3D on the card: a 55 KB picture and two fonts. The game reuses the
  same picture, so it is already cached when Play is tapped.
- *The status line costs a server call per card view.* `/api/farm/card` only reads the farm (no write),
  and the card works without it (generic tagline).
- *Status for a new player* must be true: a new farm already has a truck waiting, so the line says so.
- Matches the hackathon's "Focused gameplay" advice: the start screen shows name, day and the player's
  own stats, and nothing else.
