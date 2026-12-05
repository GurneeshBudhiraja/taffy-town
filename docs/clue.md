# Odd Clue Out (`clue`)

**Pitch:** Write one clue for today's secret word, then spot the clue from someone who never saw it.

About one player in four is a **bluffer**: they only see the category, overhear two honest clues, and
have to blend in. Everyone then gets a line-up of five clues left by earlier players (four honest, one
bluff) and taps the one that smells wrong.

## How to play (about 2 minutes)

1. **Peek.** Tap the card. Insiders see today's word. Bluffers see the category and two overheard clues.
2. **Write one word.** Insiders: prove you know it without giving it away. Bluffers: sound like you know.
   Bluffers then make a private guess at the word (it is not confirmed until the reveal).
3. **Accuse.** Five clue-givers hold up signs. Tap one, press Accuse. Drumroll, the honest ones open
   first, the bluffer gets a fake-moustache disguise dropped on its face.
4. **End screen (the same screen, scrolled):** score, your clue's fate so far, today's table, streak,
   one optional "Comment my result" button, countdown to the next word.
5. **Come back.** Your score keeps moving as later players judge your clue. The next day's post opens
   with a one-line recap of how yesterday's clue did.

### Scoring (shown as a receipt on the end screen and in the "?" sheet)

| | Points |
|---|---|
| Tap the bluffer | +100 |
| Insider: share of players who did not accuse your clue | up to +50 |
| Insider: each bluffer who overheard your clue and then named the word | -10 (max -30) |
| Bluffer: share of players your bluff fooled | up to +100 |
| Bluffer: name the secret word | +100 |

The two insider lines are the game's tension: too vague and you get accused, too obvious and you tip
off the bluffers who overhear you. Clue points are rates, not counts, so an early player does not win
just by being seen more often.

## What a player leaves for the next player

Their clue. It goes into the day's pool and is dealt into later players' line-ups (least-shown clues
first, so every clue gets its turn). Bluffers overhear real players' clues too. Player word pitches are
stored for the house to review (`clue:suggest`); they are never used automatically.

## Day one / lone judge

Every secret word ships with 8 honest-style and 4 bluff-style **house clues**. The first player of the
day gets a full round built from them; real clues take over as they arrive. House clues are never
presented as players: the reveal labels them "the house", and the "?" sheet says so.

## Daily content

`src/shared/clue/words.ts`: 84 hand-written secret words in 12 categories, 1,008 house clues.
`src/shared/clue/daily.ts` walks the list in a seeded order: no repeats for 84 days, and the same
category never lands within three days of itself. A post keeps its own word forever (day comes from
`postData.day`). Launch week: #5 CAMPING, #6 OCTOPUS, #7 TENNIS, #8 TACO, #9 PICNIC, #10 TORNADO.

The word list is **server-only**. The client bundle never contains it (checked by grepping `dist/client`).

## Design decisions and changes from the brief

- **Bluffers overhear two honest clues before writing** (not in the brief). Without it a bluffer can
  only write something generic and is trivially caught; with it, bluffs are plausible near-misses and
  an insider's obvious clue has a real cost. This is what makes the clue-writing step a decision.
- **The bluffer's word guess happens before the line-up**, not at the reveal. That keeps the guess hard
  (category + two clues, not seven) and lets a correct guess be traced to the clues they overheard.
- **"Bluffer", not "imposter"**, and no detective skin. The cast is a set of googly-eyed clue-givers
  peeking over paper signs; the bluffer's "unmasking" is a joke-shop glasses-and-moustache disguise.
- **Report control:** a flag on each player-written clue in the reveal. Three different reporters hide
  the clue for everyone and remove it from all future line-ups. House clues cannot be reported.
- **Comment text is built on the server** from the stored result and puts every clue behind Reddit
  spoiler tags, so comments cannot spoil the word. One comment per player per day, only from the button.
- **Logged-out visitors** play as insiders with nothing stored: the client sends its line-up back and
  the server re-validates it. They are not counted, scored, or added to the pool.

### Look and feel: references and what I took

- App Store imposter word games (several listings): private animated role-card reveal; the "too
  obvious or too vague?" prompt at the clue step. Took both.
- Jackbox critiques (mechanicsofmagic.com, builtin.com): goofy characters carry the tone; typed answers
  "flatten everyone into the same presentation". So every clue gets its own creature, colour and tilt.
- Gram Jam developer write-up (spring physics in a word game): staggered deals, overshoot easing, exits
  before entrances. Took the staggered deal and the overshoot curve used everywhere (`--pop`).
- Game-feel basics (GameAnalytics "juice" piece): every action answers back. Keys tick, signs bump,
  refusals shake, lock-in thunks, selection makes the creature sweat, the reveal has a drumroll, stamp
  and win/lose sting. All sound is synthesised WebAudio, silent until the first tap, with a mute toggle.

Theme: deep violet stage with a dot grid, cream paper signs, thick ink outlines with hard shadows,
candy-coloured creatures, chunky rounded system type (no font files, so nothing to load).

This research was three web searches, not a deep study. Honest about that.

## What I tested, and how

All on the local test server (`tools/local/server.ts`, port 5203), in the in-app browser, by looking at
screenshots.

- **Word list and schedule:** `npx tsx src/shared/clue/verify.ts`. Every house clue passes the same
  rules a player's clue must; no word repeats in 84 days; no category two days running; a first-player
  line-up can be built for both roles on every day; bluffer share is 26% over 4,000 names.
- **Crowd simulation:** `npx tsx src/shared/clue/sim.ts 5203 <day> <players>` plays whole rounds as
  25 to 40 pretend players plus one logged-out visitor and asserts the server's promises: a bluffer's
  state never contains the word before the reveal; bad clues are refused (spaces, digits, gibberish,
  the word itself for insiders, a copied overheard clue for bluffers); every line-up has five distinct
  clues, exactly one bluff, never your own clue or one you overheard; a second accusation or second
  clue changes nothing; totals equal the sum of the receipt lines; logged-out visitors are not counted.
  All checks pass.
- **By hand in the browser, phone size (390x760 and 375x640):** `bob` (insider, first player of the
  day, all-house line-up, won), `alice` (bluffer: overheard clues, copied-clue refusal, bluff, correct
  word guess, line-up without the word, reveal), a logged-out visitor, and returning players after the
  crowd had played (stats, rank, awards and table all updated). `dave` at desktop size (900x700), lost
  path ("Fooled!").
- **Comment, pitch-a-word, report:** comment preview and post through the UI; pitch sheet opened in the
  UI and the route exercised by script; report rules by script (cannot report house clues, unseen
  clues, or while logged out; a second report by the same player does not count; three reporters hide
  the clue and it was dealt 0 times in 40 fresh line-ups afterwards).
- **Streak and recap:** by script. Day 5 then day 6 gives streak 2 and a recap of day 5.
- **Feed card:** `splash.html?game=clue` at 390x500 and 720x512.
- `npx tsc --build` passes, `npm run build` passes, eslint on the game's files: 0 errors.

## Known gaps and things I am not sure about

- **Not run on Reddit.** No `devvit playtest`. Unverified there: the real Redis adapter's ordering for
  `zTop`, `commentAsUser`, the iframe's CSP with my CSS, and how the rounded system font stack renders
  in the Reddit apps.
- **No real phone.** Phone sizes were emulated. The layout tightens when the on-screen keyboard opens
  (`.app.kb`), but that path has never met a real keyboard.
- **Sound was not heard.** The code runs without console errors; I cannot listen to it. Check that the
  drumroll and stings are pleasant and not too loud.
- **A bluffer can peek** by opening the post logged out (visitors are insiders by the brief's design)
  or with a second account. The server cannot prevent that.
- **Counters are not atomic.** Two accusations landing at the same instant could mis-order a score
  update by one event. Scores self-correct on the next judgment of that clue.
- **Report "hidden" state in the UI** (a clue showing as "removed") was verified through the API
  response only, not by looking at a screenshot of it.
- **Type identity:** system fonts only. Bundling a display font would add more character.
- **Word list quality** is hand-written and machine-checked, but only I have read it. Worth a skim:
  a house "bluff" that actually fits the word, or an honest clue that feels unfair, is a content bug.
- **Awards are light:** "Best liar" and "Most suspicious honest clue" only. House clues can win them
  early in the day (labelled "the house").
- The pitch-a-word list has no admin view; pitches sit in the `clue:suggest` hash.
- A proper cold "judge review" was done by me from screenshots, not by a second person.

## Shared changes

None. No shared file is edited.

Two things to know when merging:
- This worktree started from the first commit, so I fast-forwarded the branch to `games` to get the
  project. The branch is `games` plus my commits.
- `src/client/clue/splash.css` is imported by my `splash.ts`, so it is bundled into the shared feed
  card's CSS. Every rule in it is scoped to `.card-clue` (background, art size, button colours). It sets
  no font, so the card's Baloo 2 on main is untouched.

## How the owner should test it

```bash
cd arcade
npm install && npm run build
npx tsx tools/local/server.ts 5203
```

1. Open `http://localhost:5203/clue.html?u=bob&day=2026-12-05` in a phone-sized window. Bob is an
   **insider** and the first player: tap the card, write a clue for CAMPING, catch the bluffer.
2. Open `...?u=alice&day=2026-12-05`. Alice is a **bluffer**: you should never see the word until
   after you accuse. Try copying an overheard clue (refused).
3. In another terminal: `npx tsx src/shared/clue/sim.ts 5203 2026-12-05 30` to fill the day with
   pretend players (local only). Reload bob and alice: the receipt, rank, awards and table have moved.
4. Open `...?u=dave&day=2026-12-05`: the line-up is now real players' clues, with report flags after
   the reveal.
5. Open `...?day=2026-12-05` (no `u`): logged-out play.
6. `...?u=bob&day=2026-12-06`: new word, recap of yesterday at the top, streak goes to 2.
7. `http://localhost:5203/splash.html?game=clue&day=2026-12-05`: the feed card.
8. Other names: on 2026-12-05 `carol`, `erin`, `ivan` are bluffers; `frank`, `judy`, `wendy` insiders.

## Files

- `src/shared/clue/`: `rules.ts` (validation, roles, scoring), `words.ts` and `daily.ts` (server-only
  content), `types.ts`, `verify.ts`, `sim.ts`.
- `src/server/games/clue.ts`: `/state`, `/clue`, `/guess`, `/accuse`, `/lineup`, `/results`, `/report`,
  `/comment` (GET preview, POST), `/suggest`, `/teaser`. All keys start with `clue:`.
- `src/client/clue/`: `main.tsx`, `Play.tsx`, `Lineup.tsx`, `End.tsx`, `Blob.tsx`, `blobParts.ts`,
  `sfx.ts`, `ui.tsx`, `fit.ts`, `style.css`, `splash.ts`, `splash.css`.
