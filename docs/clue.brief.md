# Game brief: `clue` — async imposter clues (working title "Odd Clue Out")

Read `docs/BRIEF.md` first. Your game id is `clue`. Local test port: **5203**.

## Why this game

Party "imposter" word games are high on the App Store word chart right now, and Reddit's own team
suggested party-game mechanics as inspiration. The live party version needs everyone together. Ours is
asynchronous and built from what each player leaves behind.

## Direction (you may improve on this)

- **One line:** "Write one clue for today's secret word, then spot the clue from someone who never saw it."
- **Core loop for one player (about 2 minutes):**
  1. You get a role for today, fixed per player per day (derive it deterministically from username +
     day; roughly 1 in 4 or 5 players is an imposter; logged-out visitors can play as insiders without
     being recorded). **Insiders** see the secret word. **Imposters** see only its category and are told
     to blend in.
  2. You write a one-word clue. Validate: one word, letters only, sensible length, not the secret word
     or a trivial variant of it, basic blocklist. Insiders want a clue that proves they know the word
     without handing it to imposters in future rounds; imposters want something plausible.
  3. You then judge a line-up of clues left by earlier players (for example five: four from insiders and
     one from an imposter) and tap the one you think is the imposter's.
  4. Reveal: who wrote which clue, whether you were right, and the day's running story: how often each
     clue is accused. Imposters get a last-chance guess at the secret word for bonus points.
  5. Come back later (or tomorrow's recap): "your clue fooled 14 of 20" / "your clue was wrongly accused
     3 times". Daily awards: best liar, sharpest eye. Streaks.
- **Day-one / lone-judge problem:** the line-up must work for the very first player. Author house clues
  for every secret word in the word list (several insider-style and several imposter-style per word),
  shown as part of the pool; real players' clues take over as they arrive. Never present house clues as
  fake users: label them as from "the house" or similar in the reveal.
- **Content supply:** a bundled, hand-checked list of secret words with categories and house clues,
  enough for at least 60 days, picked by the day's seed without repeats. Words should be concrete,
  widely known, and fun to clue. Quality of this list is the quality of the game: spend real effort.
- **Scoring ideas:** points for catching the imposter; insiders lose a little when wrongly accused;
  imposters score per player fooled plus a bonus for guessing the word. Keep it legible on one screen.
- **Reddit layer:** the reveal is natural comment fuel ("who writes 'round' for PIZZA?"). Leaderboards
  per day and all-time, streaks, optional explicit "comment my result" button. Consider letting players
  propose tomorrow's word (structured: word + category, held for the house list rather than auto-used).
- **Feel:** fast, cheeky, tactile. It is mostly text, so type, motion and timing carry the whole
  experience: the role reveal, the card line-up, the accusation, the unmasking should each feel like a
  moment. It must not look like a form. Avoid the cliché "detective / murder mystery" skin: there were
  49 deduction-themed entries in past hackathons.
- **Safety:** clues are user text shown to others. One word, letters only, length-capped, blocklist, and
  a report control on the reveal that hides a clue for everyone after a small number of reports.

## Server (`src/server/games/clue.ts`, mounted at `/api/clue`)

Suggested: `GET /state` (role, category, word if insider, whether I have submitted/judged), `POST /clue`,
`GET /lineup` (only after submitting; a fair sample that excludes my own clue and contains exactly one
imposter clue), `POST /accuse`, `POST /guess` (imposter's word guess), `GET /results`, `POST /report`,
`POST /comment`. Never send the secret word to an imposter's client before the reveal. Keys prefixed
`clue:`.
