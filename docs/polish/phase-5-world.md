# Polish phase 5: the world

## Plan and what was done
- Locked land: corner tiles (touching a plot only at a corner) are drawn too, without a sign, so the
  locked ring is a clean outline instead of a jagged one. They cannot be tapped (not buyable yet).
- Candy is 20% bigger on the plot; the lollipop heads now read from the desktop window.
- Labels over plots sit higher so timers no longer cover lollipop heads.
- The first-time hint moved from the top (where it covered the top plot) to just above the trucks.
- Picking a crop throws a little burst of candy-coloured bits; a melted crop sinks into the soil instead
  of flying up like a picked one.

## Critique
- *More things on screen*: corner tiles add 4 tiles to draw; they share the batched meshes, so the draw
  count does not change.
- *Burst on every pick* during a swipe across many plots could get busy; each burst lasts 0.7 s and uses
  10 tiny bits, which reads as feedback rather than noise.
- Left for later: a farmhouse/fence for a sense of place; the road in the 3D world (the bay's road is UI).
