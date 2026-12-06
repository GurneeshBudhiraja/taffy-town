# Lunch Bunch, calm version: a sparse white room where only the guests, the window and one plant
# carry colour. Few objects, simple shapes, lots of paper.
# Run: /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/calmroom.py -- <out.glb>
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import anchor, ball, box, cyl, export, face_angle, reset, wall_with_holes, window  # noqa: E402

out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/calmroom.glb'
reset()

W, D, H, T = 3.6, 3.2, 2.0, 0.08
X0, X1, Y0, Y1 = -W / 2, W / 2, -D / 2, D / 2

# Floor: one plain slab. Back wall with a window; a low side wall.
box('floor', (0, 0, -0.03), (W, D, 0.06), 'ink', bevel=0)
wx0, wx1, wz0, wz1 = -1.3, 0.25, 0.72, 1.72
wall_with_holes('wall-back', (0, Y1 + T / 2, H / 2), (W, T, H), [((wx0 + wx1) / 2, (wz0 + wz1) / 2, wx1 - wx0, wz1 - wz0)])
box('wall-left', (X0 - T / 2, 0, 0.45), (T, D + 2 * T, 0.9), bevel=0)
window('win', wx0, wx1, wz0, wz1, Y1, fw=0.04, bar=0.022)
ball('tree-top', (wx0 + 0.4, Y1 + 0.2, 1.35), (0.3, 0.04, 0.3), 'pen-green', segs=12)
cyl('tree-trunk', (wx0 + 0.4, Y1 + 0.2, 0.95), 0.03, 0.025, 0.5, 'pen-brown', verts=8)


def simple_chair(name, x, y, forward):
    """Seat, four legs and one curved back rail. White, few lines."""
    c, s = math.cos(forward), math.sin(forward)

    def at(px, py, pz):
        return (x + px * c - py * s, y + px * s + py * c, pz)

    box(f'{name}-seat', at(0, 0, 0.44), (0.42, 0.4, 0.04), 'ink', bevel=0.015, rot=(0, 0, forward))
    for i, (px, py) in enumerate([(-0.17, -0.16), (0.17, -0.16), (-0.17, 0.16), (0.17, 0.16)]):
        cyl(f'{name}-leg{i}', at(px, py, 0.21), 0.016, 0.016, 0.42, 'ink', verts=8)
    box(f'{name}-back', at(0, -0.19, 0.74), (0.4, 0.035, 0.16), 'ink', bevel=0.015, rot=(0, 0, forward))
    for i, px in enumerate([-0.17, 0.17]):
        cyl(f'{name}-post{i}', at(px, -0.19, 0.6), 0.016, 0.016, 0.3, 'ink', verts=8)
    fx, fy = -s, c
    return anchor(f'seat-{name}', at(0, 0.02, 0.47), face_angle(fx, fy))


def simple_table(name, x, y, w, d, round_top=False):
    if round_top:
        cyl(f'{name}-top', (x, y, 0.72), w / 2, w / 2, 0.04, 'ink', verts=32)
        cyl(f'{name}-stem', (x, y, 0.36), 0.03, 0.03, 0.7, 'ink', verts=10)
        cyl(f'{name}-foot', (x, y, 0.015), 0.2, 0.2, 0.03, 'ink', verts=24)
        return
    box(f'{name}-top', (x, y, 0.72), (w, d, 0.04), 'ink', bevel=0.012)
    for i, (sx, sy) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
        cyl(f'{name}-leg{i}', (x + sx * (w / 2 - 0.06), y + sy * (d / 2 - 0.06), 0.35), 0.02, 0.02, 0.7, 'ink', verts=8)


def cup(name, x, y):
    cyl(name, (x, y, 0.78), 0.04, 0.034, 0.08, 'ink', verts=16)


# Window table for two
simple_table('win-table', -0.5, 1.0, 0.7, 0.62)
simple_chair('win-a', -1.1, 1.0, -math.pi / 2)
simple_chair('win-b', 0.1, 1.0, math.pi / 2)
cup('win-cup', -0.4, 1.05)

# Round table for two
simple_table('round-table', -0.85, -0.45, 0.66, 0.66, round_top=True)
simple_chair('round-a', -0.85, -1.0, 0.0)
simple_chair('round-b', -0.85, 0.1, math.pi)

# Table for two on the right
simple_table('right-table', 0.95, -0.1, 0.62, 0.7)
simple_chair('right-a', 0.95, -0.68, 0.0)
simple_chair('right-b', 0.95, 0.48, math.pi)
cup('right-cup', 1.05, -0.05)

# One plant for life
cyl('pot', (X1 - 0.35, Y1 - 0.35, 0.16), 0.15, 0.12, 0.32, 'ink', verts=18)
for i in range(7):
    a = i * 0.9
    r = 0.08 + (i % 2) * 0.06
    leaf = ball(f'leaf{i}', (X1 - 0.35 + math.cos(a) * r, Y1 - 0.35 + math.sin(a) * r, 0.5 + (i % 3) * 0.1), (0.06, 0.028, 0.15), 'pen-green', segs=10)
    leaf.rotation_euler = (math.sin(a) * 0.6, -math.cos(a) * 0.6, a)

# Waiting spots in front of the room (no mat, no sign: just a dashed line on the paper)
my = Y0 - 1.15
for i in range(7):
    box(f'dash{i}', (-1.35 + i * 0.45, my - 0.32, 0.002), (0.22, 0.025, 0.004), 'pen-grey', bevel=0)
for i, x in enumerate([-0.75, 0.0, 0.75]):
    anchor(f'wait-{i}', (x, my, 0.0), face_angle(0.12 * (i - 1.5), -1))

export(out)
