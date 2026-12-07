# Granny Taffy, the first-time guide

## What the research says (7 Dec)
- Teach by doing: interactive steps beat text and coach-mark screens, which players skip or forget
  (Smashing Magazine "Rethinking Mobile Tutorials"; UX Planet "Mobile Onboarding: Interact, Don't Tell").
- Trigger guidance by context, on the first interaction with a feature (Roblox Creator docs, onboarding
  techniques).
- Keep each hint short; several in a row overwhelm; give hints a look distinct from real controls
  (Nielsen Norman Group, mobile instructional overlays).
- Visual cues should last only as long as they are needed (Roblox).

## Options considered
1. Coach marks only (dimmed screen, spotlight, text): fastest, but this is the pattern players skip.
2. A character with a speech bubble and a pointer, each step waiting for the player's action. **Chosen.**
3. A character in a modal dialogue at the start: tells instead of shows; rejected.

## What was built
- Granny Taffy, the farm's old hand, modelled in Blender in the farm's low-poly style
  (`tools/models/granny.py`): straw hat with a lollipop pin, round glasses, apron, three poses
  (talking, pointing, cheering with a lollipop held high).
- She slides in at the bottom left after the intro with one short line, and the step changes only when
  the player does the thing: sow, water, sow the second plot, wait, pick, tap the van, load it, done.
- Steps are worked out from the farm itself, so she adapts (a crop that melted sends her back to "sow").
- A pulsing ring and an arrow sit on the soil of the plot she means; the van, the Load button and the
  Daily Rush button pulse when they are the target. No screen is dimmed or blocked.
- Skip at any step; she never returns for that player (saved on the device), and players who had already
  loaded a truck never see her.
