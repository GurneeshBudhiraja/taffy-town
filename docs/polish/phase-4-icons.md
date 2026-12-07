# Polish phase 4: icons from Blender

## Plan
Replace the flat SVG candies (used in seeds, market, pantry, truck tags, plot bubbles, basket) and the
menu icons with renders of the game's own low-poly models, from the same three-quarter view, so the
menus look like the farm. `tools/models/icons.py` imports `candy.glb`, arranges each candy, models a seed
sack, pantry jar, market basket and stall, and renders 128 px WebP icons (56 KB for all 14).

## Critique and decisions
- *Small sizes*: at 18–26 px a render loses detail. Each icon is framed tightly to its own bounds, and a
  fine dark edge plus a soft shadow (CSS) keeps the outline readable on cream and on soil.
- *White parts vanished* on cream (lollipop stripes and stick). Renders use a slightly lower exposure so
  white reads as warm off-white.
- *Coin, water drop and padlock* stay as crisp SVG glyphs: they are UI symbols, not things on the farm.
- Icons under 4 KB are inlined by Vite, so they arrive with the game script (no extra requests).
