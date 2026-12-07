# Polish phase 2: trucks

## Plan (agreed with the user on 7 Dec)
- A loading bay fixed to the bottom of the screen: a road, vans parked side by side, each with an order
  tag (candy have/need, pay, patience bar). It stays put while the farm is dragged.
- Vans drive in from the left; a full van gets crates, a "+coins" pop, and drives off to the right.
- Tap a van (or "+N waiting") for its checklist: one row per candy with where it is (basket / pantry),
  a Buy shortcut for what is missing, the pay and speed bonus, and one button: "Load the truck · N".
- Loading stays all-or-nothing. Arrival is a toast, never a blocking pop-up.

## Critique and decisions
- *Live 3D vans* would need a second camera pass and new hit-testing over the road. The camera is fixed,
  so the vans are rendered from Blender models (`tools/models/sprites.py`: four paints and a crate,
  ~13 KB each) and moved with CSS. Same look, no extra GPU cost, far less risk.
- *Many trucks* (up to six later): as many as fit are parked (3 at 724 px, 2 at 375 px); the rest show
  as "+N waiting", which opens the next one; the checklist pages through all trucks.
- *Price tags on locked land* came back once you could afford land (eight "26" pills). Removed: a single
  hint says "Land for sale" and the buy panel shows the price.
- *Daily Rush* keeps the compact truck cards: it is a 90-second sprint where a checklist would slow
  players down.
- *Motion*: only a ready van bobs (it is the thing to tap); the others sit still.

## Checked
- 724 × 596: van arrives, plant → water → pick → tag turns green → checklist → Load → crates, +12,
  van leaves, the next van moves up, coins 20 → 32.
- 375 × 596: two vans fit, next-truck note above the road.
