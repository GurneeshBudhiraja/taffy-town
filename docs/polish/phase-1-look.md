# Polish phase 1: the look and the UI

Target screen: Reddit web's desktop game window, **724 × 596** (measured). Also checked at Reddit's
mobile window (375 × 596) and an iPhone (393 × 852).

## What is wrong (from the review of 7 Dec)

1. The HUD looks like a web page pasted over the 3D farm.
2. Bubbly kids' fonts (Fredoka, Baloo) everywhere, all bold, no hierarchy.
3. Many saturated colours with no system.
4. The same hard 3 px "sticker" shadow on every card.
5. Constant bobbing and pulsing.
6. Price pills on every locked plot (the same price eight times).
7. Sheets stretch the full window width; locked rows are centred while open rows are left aligned;
   "+5 · 5" does not say what it does; grey disabled buttons look broken.

## Plan

**Type.** Two fonts, latin only (about 100 KB together, replacing seven font files):
- *Fraunces* (soft axis) for the few loud things: sheet titles, coin count, the Daily Rush label,
  big numbers. Old confectionery signage is serif; the soft axis keeps it warm, not formal.
- *DM Sans* for everything else, with tabular numbers for timers and prices.
- Sizes: 12 / 14 / 16 / 20 / 28. Weights: 500 body, 600–700 labels.

**Colour.** Tokens in one place (`:root` in farm.css):
- ink `#2b2118`, muted ink `#6f6257`, line `#e7dccb`
- panel cream `#fbf6ee`, raised cream `#fffdf8`
- action raspberry `#c8364f` (one primary action per screen), coin gold `#e9b949`,
  success sage `#3f9e6b`, water blue `#3f8fd2`, warning `#d8573a`
- The 3D world keeps its bright game greens (the user asked for "bright gamey" colours); the UI
  goes calmer so the world and the candy carry the colour.

**Surfaces.** One panel style: cream, 16 px radius, a hairline inner highlight and a real soft shadow
(`0 8px 24px rgba(43,33,24,.18), 0 1px 2px rgba(43,33,24,.12)`). No hard offset shadows. Buttons press
with a 1 px move and a darker fill, not a jump.

**HUD.**
- Coins: cream pill, gold coin, Fraunces number, top right.
- Daily Rush: cream pill with a small raspberry dot when not yet played; no pulsing.
- Menu: column of 48 px icon buttons on the left with a small label under the icon.
- Hint: dark ink pill, white text, fades in, no bobbing.

**Labels on the land.**
- Locked land shows its price only when you can afford it (otherwise just the sign).
- Seed, water and basket bubbles: smaller cream discs with a soft shadow; one gentle bob only on
  the plot the hint is about.
- Timers: small cream pills with tabular numbers.

**Sheets.**
- Wide windows (over 560 px): a panel 420 px wide, centred, with a title row and a close button,
  instead of a full-width drawer. Narrow windows keep the bottom drawer.
- Every row: icon, name and one line of detail on the left, action on the right. Locked rows keep
  the same layout, with a "Level 2" chip.
- Buttons say what they do: "Buy 5 · 5 coins", "Unlock · 40". Not affordable: an outlined button
  that says "Need 12 more", not a grey slab.

**Clean-up.** Remove the old looks (looks.css, the `look` switch) and the five unused font packages.

## Critique of this plan

- *A serif may read "fancy" rather than "game".* Use it only for the few loud elements and at heavy
  weights with the soft axis; everything functional stays in DM Sans. Check on screenshots.
- *Calm UI over a neon-green world could look mismatched.* The cream and ink are warm, which sits
  well against green and brown; the world's own colours get a pass in phase 5.
- *Price only when affordable hides information.* Tapping locked land still opens the buy panel with
  the price, and the bottom of the hint can say "Land costs 26" once early on. Acceptable.
- *A centred panel on desktop hides part of the farm.* It is a dialog; it closes on outside tap, so
  this is expected.
- *Trucks are replaced in phase 2.* Only restyle them with the new tokens here; no layout work.
- *The 596 px height is tight.* Keep the top row at 52 px, the menu buttons at 48 px, and check the
  sheets scroll inside the panel.
- *Fonts add weight.* ~100 KB replacing ~200 KB of current font files: a net saving.

## Done when

- Screenshots at 724 × 596, 375 × 596 and 393 × 852 of: the farm, Seeds, Market, Pantry, a plot,
  the buy panel, and the Daily Rush start card.
- No visual element uses Fredoka/Baloo, hard offset shadows or a pulsing animation (except melting).
- Lint, types and unit tests pass; uploaded to the test subreddit.
