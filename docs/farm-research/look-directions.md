# Candy Farm: three art directions to build and compare

*Research note, 6 Dec 2026. For the Candy Farm UI redesign (`candy` branch). Target: a Reddit post, phone in portrait (375 to 430 px wide), touch only, built with HTML/CSS and inline SVG. No external images. No CDN fonts; fonts are bundled from `@fontsource`.*

**How to read the labels** (same scheme as `core-loop-ux.md`)
- **[Verified]**: I opened the cited page and it says this.
- **[Snippet]**: seen only in a search-result excerpt. The page itself was blocked or the fetched copy did not include it.
- **[Unverified]**: my own knowledge of the game, or a claim I could not confirm. Check screenshots or the game on a device before relying on it.

**Blocked sources.** The Game UI Database (gameuidatabase.com) returned HTTP 403 to my fetcher, and uxdesign.cc (two Candy Crush and Animal Crossing UX articles) also returned 403. The Hay Day Fandom wiki returned 402. I did not try to get around these blocks. Open the Game UI Database yourself in a browser for screenshots of Candy Crush, Hay Day, Royal Match and Animal Crossing menus; it is the fastest way to check the [Unverified] visual claims below.

**Starting point.** The current UI (`src/client/farm/farm.css`) uses Fredoka with pink `#ff5c8a`, mint `#43c06d`, white pill HUD and soft `rgba` shadows. That combination (rounded font + pink/mint + white pills) is the most common "AI casual game" look. None of the three directions below keeps it.

**Fonts checked.** I confirmed through the Fontsource API that each chosen family exists with the listed weights under the OFL-1.1 licence, and through jsDelivr that each has per-subset files such as `latin-800.css`, so we can ship only the Latin glyphs.

---

## Summary table

| | A. Sugar Glaze | B. Ink & Almanac | C. Toy Box |
|---|---|---|---|
| One-line mood | The whole UI is made of candy: glossy jelly buttons, chocolate soil, wafer panels | A farmer's hand-drawn almanac; ink lines on paper, and the farm gets coloured in as you play | Chunky flat toy blocks on a bold one-colour table that changes every weekday |
| Closest shipped feel | Candy Crush, Royal Match, Cookie Run: Kingdom, Hay Day | Hidden Folks, Cozy Grove, Animal Crossing paper UI, Unpacking | Toca Boca, Monument Valley, Townscaper, Alto's Odyssey, NYT Games |
| Font | Baloo 2 (600, 800) | Grandstander (500, 700, 900) | M PLUS Rounded 1c (500, 800, 900) |
| Edges | 3px chocolate outline + solid bottom lip + glaze sheen | 2 to 2.5px ink line with a hand wobble, hatched offset shadow | No outlines; a darker "side face" under every object |
| Gradients | Only on candy and jelly buttons | None (flat watercolour washes + paper grain) | None |
| Build cost | Medium | Highest (SVG filters, frame-swap animation) | Lowest |
| Main risk | Looks like any match-3 clone if the "made of candy" idea is dropped | Texture and wobble hurt contrast or performance | Looks like a flat app or SaaS dashboard if the toy depth is dropped |

---

## Direction A: "Sugar Glaze"

**Mood:** a candy-shop window in bright daylight. Every control looks edible: buttons are glossy jelly lozenges, panels are wafer biscuit with an icing edge, plots are chocolate cake with sprinkles.

### A.2 References and what to take from each

1. **Candy Crush Saga (King)**
   - King's art team states the core rule: "make the 2D as flatly two-dimensional as possible and make the 3D look unreasonably tasty and edible." Paper outlines, textures and halftones sit beside "bright, modern colours, sharp vector graphics" and "snappy animation." One test for new art is whether it makes people crave sweets. [Verified, PocketGamer.biz]
   - **Take:** split the UI into two layers. Chrome (HUD, sheets, text panels) stays flat. Only the candy and the jelly buttons get gradients, highlights and a cast shadow. Use the "does it look edible?" test on every candy SVG.
   - The App Store "Behind the scenes" story quotes the team: "The visuals were very intentional" and "we could make candies look amazing." [Verified, App Store story]
2. **Royal Match (Dream Games)**
   - Resources fly from where they were earned to their storage container, showing the source and the amount. The home screen has one Play button that drives nearly everything, and screens switch automatically to the next useful action. The design goal is to "polish the early moments so much that players don't get stuck even if they aren't forced." [Verified, Funovus analysis]
   - Dream Games describes its art as grounded in real life with a twist, not cartoonish. [Snippet, dreamgames.com]
   - **Take:** harvested candy flies on an arc to the basket icon, and coins fly from a delivered truck to the coin counter (the counter rolls up and bumps). Each screen has one dominant green button. Other actions use the blue secondary style or plain icons.
3. **Hay Day (Supercell)**
   - The App Store release notes mention truck orders with a "stamp animation." [Verified, App Store, v1.72.86 notes] Orders are paper notes on a board, and a ready order gets a green check. [Snippet, Fandom wiki excerpt, via `core-loop-ux.md`]
   - **Take:** a truck card is a paper order slip clipped to the truck. When every slot is filled, a green check appears. On delivery a "PAID" stamp lands with a thunk.
   - Wooden-sign frames and crate-shaped panels are part of Hay Day's look. [Unverified] We swap wood for wafer and biscuit.
4. **Cookie Run: Kingdom (Devsisters)**
   - The App Store copy is about decorating "the Kingdom of your dreams" and producing materials. [Verified, App Store] The detail that buildings and UI frames are themselves made of baked goods (cake houses, cream-trimmed panels) is from my memory of the game. [Unverified]
   - **Take:** the "everything is made of the theme" rule. The market stall is a candy-striped awning, the pantry is a glass jar shelf, sheet headers are wafer bars, the bell badge is a gumdrop.

### A.3 Palette

| Role | Hex | Notes | Text contrast (WCAG) |
|---|---|---|---|
| Background (sky) | `#8FD3FF` to `#CFEFFF` (top to bottom) | Plain daylight sky behind the HUD | Chocolate text: 9.34 and 12.60 |
| Field (candy grass) | `#7ED957`, stripes `#5DBB3A` | Mown stripes like a lawn | Chocolate text: 8.63 |
| Plot / soil (chocolate cake) | `#6B3A2A`, rim `#4A2519`, crumbs `#8A5236` | Sprinkles as 3 to 5 tiny coloured capsules | White text: 9.28 |
| Panel (wafer cream) | `#FFF4E0` | Sheets, slips, cards | Chocolate text: 13.92 |
| Primary button (lime jelly) | base `#279019`, sheen `#5BD33F`, outline `#144D0C` | One per screen | White label: 4.13 (passes AA for large text; labels are 18px+ bold). White on the outline colour: 10.02 |
| Secondary button (blueberry jelly) | base `#1769C2`, sheen `#4FA8F2` | Market, Sell, Back | White label: 5.47 |
| Accent (caramel gold) | `#FFC53D` | Coins, stars, level ring | Chocolate text: 9.61 |
| Danger (cherry) | `#D42A42` | Melting, leaving truck, discard | White label: 4.99 |
| Text / ink | `#3A1F12` (chocolate), muted `#7A4A30` | Never pure black | Muted on cream: 6.76 |

All ratios were computed with the WCAG 2 relative-luminance formula. The primary green is the only pair below 4.5:1, so primary-button labels must stay at 18px or larger in weight 800 (counts as "large text", needs 3:1). For extra safety, give those labels a 2px `#144D0C` stroke.

### A.4 Typography: Baloo 2 (Ek Type, OFL)

- Google Fonts calls it an "affable" display face, and the original Baloo is a "heavy spurless design." [Snippet, Google Fonts / GitHub excerpts] Weights on Fontsource: 400, 500, 600, 700, 800. [Verified, Fontsource API]
- Imports: `@fontsource/baloo-2/latin-600.css`, `latin-800.css`.
- HUD numbers: 800, 24px, white fill with a 3px chocolate stroke (`-webkit-text-stroke` plus `paint-order: stroke fill`) and a `0 3px 0 #3A1F12` hard shadow. Use `font-variant-numeric: tabular-nums` if the font supports it, or a fixed-width box, so the counter does not jitter while it rolls. [Unverified that Baloo 2 has tabular figures; check]
- Buttons: 800, 20px, white with a stroke on jelly.
- Sheet titles: 800, 26 to 28px, chocolate on cream.
- Body and labels: 600, 16px. Small print: 600, 13px minimum.
- Baloo has tall ascenders, so text can sit low in buttons. Set `line-height: 1` and check vertical centring on iOS and Android. [Unverified, check on device]

### A.5 Shape language

- **Radii:** buttons 14px, cards and sheets 18px, HUD counters fully round (999px), plots 16px.
- **Outlines vs shadows:** a 3px chocolate outline (`#3A1F12`) on every interactive object, never black. Depth comes from a solid bottom lip (4 to 6px, a darker shade of the fill, no blur). No soft blurred drop shadows on UI.
- **Button recipe:** jelly lozenge. Fill is a vertical gradient from the sheen colour (top 45%) to the base colour. On top sits a white ellipse at 35% opacity, 70% wide, near the top edge (the "glaze"). Below sits a 5px lip in the outline colour. On press: `translateY(4px)` and the lip goes to 1px, for 80ms.
- **Panels:** wafer cream with a 3px chocolate outline. The top edge is a scalloped "icing" SVG path in pink or white. Headers sit on a wafer bar with a faint diagonal grid (two `repeating-linear-gradient`s).
- **Plots:** chocolate cake squares with a darker rim (inset 6px), three or four sprinkle capsules, and a frosting ring when fertilised. Ripe plots get a gold ring.
- **Trucks:** side-view ice-cream truck, 3px outline, striped awning (truck colour and white), a giant cone on the roof, round windows. The order slip hangs from a clip and shows each candy with "have/need" numbers on a white tag.
- **Candy:** sticker style. 3px outline, a radial-gradient body, one sharp white specular highlight, and a small soft ellipse shadow under it. All ten candies share the same light direction (top-left) and highlight shape so they read as one set.

### A.6 Motion and feedback

- Harvest: squash and stretch (scale 1.25/0.8, then 0.9/1.1, then 1 over 260ms). The candy then flies on a curve to the basket with a three-dot sparkle trail. The basket bumps on arrival.
- Ripe: a diagonal gleam band sweeps across the candy every 3 seconds, staggered across plots so they do not flash together.
- Melting: the candy sags (scale-y 0.85) and a drip path grows from its base, in cherry.
- Delivery: the slip's check turns green, a "PAID" stamp lands (scale 1.4 to 1 with a 2px shake), coins fly to the counter, and the truck drives off with two exhaust puffs.
- Result card: stars drop in one at a time (120ms stagger, overshoot), then the coin total rolls up.
- Buttons always depress on `pointerdown`, not on click, so the feedback is instant.

### A.7 What would make it look generic or AI-made

- Gradients on everything (panels, backgrounds, text). In this direction, gradients belong only to candy and jelly.
- Pure black outlines, or outlines of different weights on different screens.
- Purple-to-pink gradient backgrounds, glassmorphism, blurred drop shadows.
- Emoji used as candy or icons. Every candy and icon must be our own SVG.
- More than two button colours on one screen, or confetti on every small action.
- White text with no stroke over the busy field.

---

## Direction B: "Ink & Almanac"

**Mood:** a farmer's almanac drawn in pen and painted in watercolour. Land you have not used yet is only a pencil sketch, and the farm fills with colour as you plant, water and level up.

### B.2 References and what to take from each

1. **Hidden Folks (Adriaan de Jongh and Sylvain Tegroeg)**
   - The site calls it "hand-drawn, interactive, miniature landscapes." [Verified, hiddenfolks.com] Press quotes praise "monochrome line drawings" and "the use of man-made sound." [Verified, Hidden Folks press page]
   - **Take:** every object has a clear ink outline. Idle animation is two or three hand-drawn frames swapped at a low frame rate, not smooth tweening. Sound effects can be recorded with the mouth (pops, slurps, a "ding"), which is cheap and memorable.
2. **Cozy Grove (Spry Fox)**
   - Reviews describe a "hand-drawn artstyle that fills in with more color as you progress," with bursts of colour spreading against black-and-grey surroundings. The art lead describes colouring the world "as if it was a sketchbook." [Snippet, review and interview excerpts; the fetched interview page did not contain this line]
   - **Take:** this maps straight onto our loop. Empty plots and locked land are uncoloured ink sketches. Planting floods a watercolour wash into the plot from the centre. Each level-up colours in one more piece of scenery.
3. **Animal Crossing: New Horizons (Nintendo)**
   - Fonts In Use lists Seurat (a rounded sans) for dialogue, names and UI, Rat Fink Heavy for the logo, and Ministry for the "New Horizons" tag, which imitates embroidered lettering. [Verified, Fonts In Use]
   - **Take:** crafted, physical-feeling labels. Sheet headers look like stitched or stamped tags. Speech bubbles have soft uneven edges. Keep body text plain and rounded, as the game does.
   - The NookPhone app grid (rounded tiles, one bold pictogram each, pastel backgrounds) is a good model for our bottom bar. [Unverified, check screenshots]
4. **Unpacking (Witch Beam)**
   - Wren Brier says it "felt impossible to separate art, level design and narrative design." The audio director recorded household objects on different surfaces. [Verified, Game Developer interview]
   - **Take:** use real-material sounds: paper rustle when a sheet opens, a rubber-stamp thunk on delivery, a pencil scratch when an order slot is ticked. Use a fixed grid that the drawing respects, so the hand-drawn look never makes targets ambiguous.
   - The end-of-level photo is a good model for our Daily Rush result card ("today's page" with a pasted-in snapshot). [Unverified, check the game]
5. **Hay Day order notes** (see A.2). Here the truck order becomes a luggage tag tied to the truck with string, ticked in pencil and stamped when delivered.

### B.3 Palette

| Role | Hex | Notes | Text contrast |
|---|---|---|---|
| Background / paper | `#F6EBD3`, inset paper `#EFE0C0` | Warm paper with faint grain | Ink: 13.31 / 12.07 |
| Field (sage wash) | `#A8C08A` | Applied as a watercolour wash with a darker edge | Ink: 7.93 |
| Plot / soil (umber wash) | `#6E4A30` | Ink furrows on top | Paper text: 6.61 |
| Primary button (pine) | `#2F5D3A` | Plant, Deliver, Start | Paper label: 6.46 (white 7.64) |
| Secondary button (indigo ink) | `#34507A` | Market, Back | Paper label: 6.89 |
| Accent (honey / mustard) | `#E0A526` | Coins, stars, highlights | Ink: 7.18 |
| Danger (brick) | `#9E2B25` | Melting, leaving truck | Paper label: 6.28 |
| Text / ink | `#2B2118`, secondary `#5C4A3A` | Lines and text share the same ink | Secondary on paper: 7.11, on inset paper 6.45 |

Every text pair passes AA for normal text (4.5:1). Candy colours from `candies.ts` are used as washes at about 75% opacity over paper, with the ink outline on top. Never put text over a wash.

### B.4 Typography: Grandstander (Tyler Finck, Etcetera Type Co, OFL)

- A display face with weights 100 to 900, upright and italic. At lighter weights "it becomes an entirely usable handwritten typeface." [Snippet, Sessions College; weights Verified via Fontsource API]
- Imports: `@fontsource/grandstander/latin-500.css`, `latin-700.css`, `latin-900.css`.
- HUD numbers: 900, 24px, ink on a paper chip. No stroke needed (the chip gives the contrast).
- Buttons: 700, 19px, paper on pine.
- Sheet titles: 900, 26px, with -0.5 to 1 degree rotation for the hand-lettered feel (titles only, never body).
- Body: 500, 16px, line-height 1.35. Small print: 500, 14px minimum (handwritten shapes need a larger minimum than a plain sans).
- Do not add a second "script" font. All character comes from one family plus the drawn shapes.

### B.5 Shape language

- **Radii:** 10 to 14px, but drawn as slightly irregular SVG paths, not CSS `border-radius`. Make a few wobbled rounded-rectangle paths once (or run `feTurbulence` + `feDisplacementMap` with scale 1.5 to 2 on the outline layer only, never on text) and reuse them.
- **Outlines vs shadows:** 2 to 2.5px ink line with round caps on everything. No blurred shadows. Depth comes from an offset "hatched" shadow (a 45-degree line pattern in ink at 25% opacity, offset 3px down-right) or an offset block of inset paper.
- **Button recipe:** ink outline, pine wash fill with a slightly lighter, uneven top edge (a second path at 20% white), paper label. Hatched shadow 3px. On press, the button moves into the shadow (shadow offset to 0) and the label shifts 1px.
- **Sheets:** paper pages with a deckled (torn) top edge, a 0.5-degree rotation, and almanac-style bookmark tabs on the side (Farm, Market, Pantry).
- **Plots:** an umber wash patch with three or four ink furrow strokes. Unplanted: pencil-grey sketch only, no wash. Planted: wash blooms in. Ripe: a small hand-drawn star burst of three ink ticks around the candy.
- **Trucks:** ink-line ice-cream truck with a flat watercolour fill per truck. The order is a luggage tag on a string: candy sketches with pencil "have/need" numbers.
- **Candy:** ink outline, flat watercolour wash, a white "paper gap" highlight (leave the paper showing rather than painting white), and paper grain (`feTurbulence` noise, multiply, 6 to 8% opacity). No gradients.

### B.6 Motion and feedback

- **Line boil:** only on things that need attention (ripe candy, a truck that can be filled, a new inbox item), swap between two or three wobble seeds at 6 to 8 fps. Everything else is still. This is the signature of the direction.
- **Colour bloom:** planting or watering grows a circular `clip-path` that reveals the coloured layer over the sketch, 350 to 450ms with an ease-out.
- **Harvest:** the candy hops out of the plot with a two-frame squash, an ink "whoosh" arc trails it into the basket, and a pencil count ticks up.
- **Delivery:** a pencil tick on each tag slot as it fills. On send, a rubber stamp ("DELIVERED", brick red, 4-degree tilt) slams down: scale 1.4 to 1 and a 2px page shake. The truck rolls off and its line art "boils" as it goes.
- **Sheets:** slide up like a page, with a 1-degree rotation that settles to 0.5 degrees.
- **Result card:** today's almanac page. The score is written on in a short stroke reveal, and stars arrive as pressed stickers.
- **Sound (optional):** mouth-made pops and paper sounds, in the spirit of Hidden Folks.

### B.7 What would make it look generic or AI-made

- A handwritten font on top of an otherwise perfect geometric UI. If the shapes do not wobble, the font alone reads as a costume.
- A sepia filter or a "parchment" texture over everything. Texture under text lowers contrast; keep grain off text areas.
- Cursive script fonts, Comic Sans energy, leather or wood skeuomorphism.
- 1px lines: on a phone they disappear and look like a wireframe.
- Every element boiling at once (noisy, and slow on low-end phones).
- An "editorial" soft-serif (Fraunces-style) look. That reads as a 2024 website, not a game.

---

## Direction C: "Toy Box"

**Mood:** a set of chunky plastic and wooden toys on a bold one-colour play mat. No outlines; every object is a block with a lit top and a darker side. The mat colour changes each weekday, matching the Daily Rush week (Monday gentle to Sunday hard).

### C.2 References and what to take from each

1. **Toca Boca**
   - For Toca Dance the studio "designed in 3D but wanted to give the characters a distinct flat-shaded look"; its principles include humour, "attention to detail, quirkiness." [Verified, Motionographer] For Toca Builders the team avoided "abstract icons representing tools that may mean something for adults but nothing for kids" and made a character for each tool instead. [Verified, Joan Ganz Cooney Center] The CEO credits a "language-light approach." [Snippet, GamesBeat]
   - **Take:** tools are objects, not icons with captions: a watering can you drag, a scoop for harvest, a crate for the pantry. Flat shading with one shade tone. Small quirky details (a candy with a face sticker, a truck with a dented bumper).
2. **Monument Valley (ustwo games)**
   - "In Monument Valley, every screen is a piece of art," and an artist wanted "that flat, plain colour feel across the whole screen." [Verified, It's Nice That] Ken Wong describes printing every screen and reviewing the game "as a colour script," with each level's palette evolving. [Snippet, Creative Bloq]
   - **Take:** one palette per weekday (see C.3), reviewed side by side as a colour script. The farm is a composed diorama, not a grid on a white page. Each material has exactly three tones: lit top, mid side, shade.
3. **Townscaper (Oskar Stålberg)**
   - Stålberg's palette is "a rainbow palette plus two extra greys and white basically." [Snippet, PC Gamer] Reviewers note "the plunks and thuds" of the sound, and that trees and birds "sprout and flock" with each new block. [Verified, Retroware]
   - **Take:** a strict, small palette. Placing anything should "plunk": a short drop with a bounce and a sprout (a leaf pops on planting, a bird hops off a truck when it leaves).
4. **Alto's Odyssey (Snowman / Team Alto)**
   - Harry Nesbitt asks "how far can you simplify a form until you're left only with its essence," and describes the sequel's "much brighter, more confident use of color." [Verified, Game Developer, Road to the IGF]
   - **Take:** candy and trucks drawn as simple silhouettes that read at 32px. Bold flat colour, no texture.
5. **Wordle / NYT Games**
   - High-contrast mode swaps green and yellow for orange and blue for colour-blind players. [Snippet, Wikipedia and accessibility pages] No official NYT design article found.
   - **Take:** restraint. One accent colour, quiet chrome, and state never shown by colour alone (ripe = colour + icon + bounce; melting = colour + drip shape + timer). Flip-reveal tiles on the result card.
6. **Overcooked (Ghost Town / Team17)**
   - Pending orders stack at the top of the screen, and "every cooking task and customer order has a set timer that's visually communicated to the player." [Verified, Superjump]
   - **Take:** truck cards as order tickets in a row: icon-only candy slots and a thick timer bar that drains and changes colour, with a shake in the last seconds.

### C.3 Palette (Monday shown; only the mat colour changes per day)

| Role | Hex | Notes | Text contrast |
|---|---|---|---|
| Background (play mat, Monday) | `#FFE3D3` peach | Other days: Tue `#D9F2E4`, Wed `#E6E0FA`, Thu `#FFF1C2`, Fri `#D6ECFF`, Sat `#FFD9E2`, Sun `#FFC9A8` | Navy text on each: 12.57, 13.00, 12.01, 13.62, 12.66, 11.91, 10.37 |
| Field (grass block) | top `#9BD35A`, side `#6FA93A` | A raised board on the mat | Navy: 8.68 |
| Plot (clay block) | top `#E07A4F`, side `#A84E2E` | No text on plots; timers sit on a white chip | n/a |
| Panels / cards | `#FFFFFF` | Side face `#D9DCE8` | Navy: 15.37; muted `#5A6180`: 6.08 (4.97 on peach) |
| Primary button (cobalt) | top `#2F5BEA`, side `#1E3FA8` | One per screen | White label: 5.52 |
| Secondary button | white top, `#D9DCE8` side | Cobalt label | Cobalt on white: 5.52 |
| Accent (sunflower) | `#FFC93C` | Coins, stars | Navy: 10.00 |
| Danger (tomato) | `#D33A2C` | Melting, leaving | White label: 4.76 |
| Text | `#1D2340` navy, muted `#5A6180` | | White on navy: 15.37 |

Every text pair passes AA for normal text. Candy colours from `candies.ts` each get a lit and shade tone (about 12% lighter and 22% darker); the mat colours are all light so navy text works on any day.

### C.4 Typography: M PLUS Rounded 1c (Coji Morishita, M+ Fonts, OFL)

- A rounded gothic from the M+ project; its Latin is "optimized to be well-proportioned for text typesetting." [Snippet, font listing] It is close in spirit to the rounded Japanese UI fonts used in Nintendo games (Animal Crossing uses Seurat, a rounded face, per Fonts In Use [Verified]); the resemblance is my judgement. Weights on Fontsource: 100, 300, 400, 500, 700, 800, 900. [Verified, Fontsource API]
- Imports: import the Latin subset only (`@fontsource/m-plus-rounded-1c/latin-500.css`, `latin-800.css`, `latin-900.css`). The default import includes Japanese subsets; with `unicode-range` the browser would only fetch Latin, but the build would still copy the large Japanese files.
- HUD numbers: 900, 24px, navy on a white chip.
- Buttons: 800, 18px.
- Titles: 900, 26px, letter-spacing -0.01em.
- Body: 500, 15 to 16px. Small print: 500, 13px minimum.

### C.5 Shape language

- **Radii:** large and uniform: cards 20px, buttons 16px, plots 14px, HUD chips 999px. The same radius family everywhere is what makes it feel like one toy set.
- **Outlines vs shadows:** no outlines at all. Every object has a solid "side face" under it, a darker shade of the same hue: 6px for buttons, 8px for cards, 10px for plots. World objects also get one soft contact shadow (navy at 15%) on the mat. No other shadows.
- **Button recipe:** top face colour, side face 6px below (`box-shadow: 0 6px 0 <side>`), label centred on the top face. On press: `translateY(6px)` and the side face goes to 0, so the button "pushes in" like a toy key, 70ms.
- **Plots:** clay blocks sitting on the grass board. Seeds are three dots, sprouts are a two-leaf shape, and the ripe candy sits on top with a bounce. Watered plots turn a deeper clay tone (and show a water-drop chip, so it is not colour alone).
- **Trucks:** chunky toy trucks (a rounded box body, big round wheels, one colour per truck, a cone on top). The order is an Overcooked-style ticket above the truck: white card, icon-only candy slots with a small count, and a 6px timer bar along the bottom.
- **Candy:** built from primitives (circle, capsule, cone, cube). Two flat tones split by a hard edge (a Monument Valley-style lit face and shade face) plus one small white dot highlight. No outline, no gradient.
- **Layout:** 8px spacing grid, generous margins, the farm board centred like a diorama on the mat.

### C.6 Motion and feedback

- **Spring physics everywhere:** CSS `linear()` spring easings with a small overshoot. Things drop in from 12px above and settle with one bounce ("plunk").
- **Plant:** the seed drops in, a leaf pops out, a tiny "plunk" sound.
- **Harvest:** the candy hops up, spins a quarter turn, and arcs to the basket block. The basket's side face compresses for 100ms on arrival.
- **Trucks:** they slide in from the edge with wheels spinning and settle with a bounce. The ticket timer bar drains from cobalt to sunflower to tomato, then shakes under 10 seconds (colour plus motion plus number).
- **Weekday colour:** the mat crossfades to the day's colour on load; a small day chip names it.
- **Result card:** tiles flip one by one (stars, place, streak, town total), Wordle style, 150ms apart.
- `prefers-reduced-motion`: replace drops and flips with fades.

### C.7 What would make it look generic or AI-made

- Flat without depth: white cards, thin grey borders, 8px radii, a default blue button and Inter. That is a SaaS dashboard, not a toy.
- A stock icon set (Lucide, Heroicons, Material). Draw chunky custom glyphs that match the block style.
- Too many pastels with no strong colour, so it looks like a baby app. The cobalt and tomato must stay saturated.
- Using colour alone for state (ripe, dry, melting, leaving).
- Text smaller than 13px, or lots of empty white space with tiny controls floating in it.

---

## Notes for building and comparing

- **Same test screen for all three.** Build one style board per direction with the same content: HUD (level, coins, bell), a field with six plots (empty, seeded, growing, dry, ripe, melting), two truck cards (one fillable, one about to leave), an open sheet with a button row (primary, secondary, danger, disabled), and the Daily Rush result card. Compare them side by side at 375x667 and 430x932.
- **Shared rules for every direction:** touch targets at least 44px; text at least 13px (14px in B); state never by colour alone; `prefers-reduced-motion` respected; visible focus rings; button feedback on `pointerdown`.
- **Performance check for B:** SVG filters (`feTurbulence`, `feDisplacementMap`) are expensive when applied to many live elements. Pre-bake wobbled paths where possible and limit the boil to a few elements at once. [Unverified on low-end Android; test it]
- **My read (opinion):** A is the closest to what judges expect from a shipped mobile game and fits the candy theme most directly. B is the most distinctive on Reddit and ties its look to a mechanic (colouring in the farm), but it costs the most to build. C is the cheapest and safest for contrast, and its weekday mats tie into the Daily Rush, but it needs the toy depth and the custom icons to avoid looking like an app.
- **Not verified here:** the "Juice it or lose it" talk (Martin Jonasson and Petri Purho) is a well-known source on game feel, but my search did not find it, so it is not cited above.

---

## Sources

- PocketGamer.biz, "The secret ingredients behind the art of Candy Crush Saga": https://www.pocketgamer.biz/the-secret-ingredients-behind-the-art-of-candy-crush-saga/ [Verified]
- App Store story, Candy Crush "Behind the scenes": https://apps.apple.com/us/story/id1462263204 [Verified]
- Funovus, "Royal Match dominates match-3: what can all designers learn?": https://funovus.com/blogs/royal-match-dominates-match-3-what-can-all-designers-learn [Verified]
- Dream Games, Royal Match page: https://dreamgames.com/games/royal-match [Snippet]
- Hay Day on the App Store: https://apps.apple.com/us/app/hay-day/id506627515 [Verified]
- CookieRun: Kingdom on the App Store: https://apps.apple.com/us/app/-/id1509450845 [Verified]
- Devsisters, "Highlights behind CRK 1": https://www.devsisters.com/en/stories/story/highlights-behind-crk-1 [Verified; little on visuals]
- Hidden Folks site and press page: https://hiddenfolks.com/ and https://hiddenfolks.com/press/hidden-folks-1 [Verified]
- The Avocado, "Indie developer interview: Spry Fox": https://the-avocado.org/2021/11/05/indie-developer-interview-spry-fox/ [Verified page; the sketchbook line was Snippet only]
- Cozy Grove reviews (colour fills in): https://www.gamingbible.com/reviews/games-cozy-grove-review-a-picturesque-yet-curious-paranormal-life-sim-20210406 , https://techraptor.net/gaming/reviews/cozy-grove-review [Snippet]
- Fonts In Use, Animal Crossing: New Horizons: https://www.fontsinuse.com/uses/51354/animal-crossing-new-horizons [Verified]
- Game Developer, Unpacking interview: https://gamedeveloper.com/design/intimacy-from-the-inanimate-in-house-moving-puzzler-unpacking [Verified]
- Motionographer, "The design process behind Toca Boca's infectious apps": https://motionographer.com/2016/04/27/the-design-process-behind-toca-bocas-infectious-apps/ [Verified]
- Joan Ganz Cooney Center, "Being a Toca Builder": https://joanganzcooneycenter.org/?p=10255 [Verified]
- GamesBeat, Toca Boca CEO interview: https://gamesbeat.com/how-toca-boca-got-100m-mobile-downloads-by-putting-kids-first/ [Snippet]
- It's Nice That, Monument Valley 3: https://www.itsnicethat.com/features/ustwo-games-monument-valley-3-illustration-digital-spotlight-111224 [Verified]
- Creative Bloq, "The making of Monument Valley": https://creativebloq.com/computer-arts/making-monument-valley-71412213 [Snippet; fetched copy truncated]
- PC Gamer, Townscaper "radically casual" design: https://pcgamer.com/townscapers-developer-on-how-its-radically-casual-design-is-inspiring-a-new-wave-of-low-stress-builders-to-adapt-the-blueprint [Snippet; fetched copy truncated]
- Retroware, "Townscaper and the art of minimalism": https://articles.retroware.com/2021/12/24/townscaper-and-the-art-of-minimalism/ [Verified]
- Game Developer, Road to the IGF: Alto's Odyssey: https://www.gamedeveloper.com/business/road-to-the-igf-team-alto-s-i-alto-s-odyssey-i- [Verified]
- Wikipedia, Wordle (high-contrast mode): https://en.wikipedia.org/wiki/Wordle [Snippet]
- Superjump, "Overcooked: how design creates teamwork": https://superjumpmagazine.com/overcooked-how-design-creates-teamwork [Verified]
- Fontsource API (weights and licences): https://api.fontsource.org/v1/fonts/baloo-2 , .../grandstander , .../m-plus-rounded-1c [Verified]
- jsDelivr, Fontsource Latin subset files: https://cdn.jsdelivr.net/npm/@fontsource/baloo-2@latest/latin-800.css (and the same path for grandstander and m-plus-rounded-1c) [Verified]
- Google Fonts, Baloo 2 about: https://fonts.google.com/specimen/Baloo+2/about [Snippet]
- Sessions College, "Free Font Friday: Grandstander": https://www.sessions.edu/notes-on-design/free-font-friday-grandstander/ [Snippet]
- Blocked: Game UI Database https://www.gameuidatabase.com/ (403), uxdesign.cc Candy Crush and Animal Crossing articles (403), Hay Day Fandom wiki (402).
