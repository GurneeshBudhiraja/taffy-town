# Lunch Bunch: a full lunch room with seat markers, plus the waiting area by the door.
# Run: /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/lunchroom.py -- <out.glb>
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import anchor, ball, box, chair, cup, cyl, export, face_angle, plant, plate, reset, stool, table, wall_with_holes, window  # noqa: E402

out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/lunchroom.glb'
reset()

W, D, H, T = 4.0, 3.6, 2.5, 0.1
X0, X1, Y0, Y1 = -W / 2, W / 2, -D / 2, D / 2

# Floor planks
n = int(W / 0.25)
for i in range(n):
    x = X0 + 0.125 + i * 0.25
    box(f'plank{i}', (x, 0, -0.02), (0.246, D, 0.04), 'pen-wood' if i % 3 else 'pen-woodlight', bevel=0.003)

# Walls: back wall with a big window, left wall plain.
wx0, wx1, wz0, wz1 = -1.35, -0.1, 0.95, 2.05
wall_with_holes('wall-back', (0, Y1 + T / 2, H / 2), (W, T, H), [((wx0 + wx1) / 2, (wz0 + wz1) / 2, wx1 - wx0, wz1 - wz0)])
box('wall-left', (X0 - T / 2, 0, H / 2), (T, D + 2 * T, H), bevel=0)
box('skirt-back', (0, Y1 - 0.01, 0.06), (W, 0.03, 0.12))
box('skirt-left', (X0 + 0.01, 0, 0.06), (0.03, D, 0.12))
window('win', wx0, wx1, wz0, wz1, Y1)
# Street outside: house front, roof and a tree.
box('house', ((wx0 + wx1) / 2 + 0.25, Y1 + 0.33, 1.1), (0.7, 0.03, 0.6), 'ink', bevel=0)
box('house-roof', ((wx0 + wx1) / 2 + 0.25, Y1 + 0.32, 1.45), (0.8, 0.03, 0.1), 'pen-red', bevel=0)
box('house-win', ((wx0 + wx1) / 2 + 0.1, Y1 + 0.31, 1.16), (0.16, 0.02, 0.18), 'pen-yellow', bevel=0)
cyl('tree-trunk', (wx0 + 0.25, Y1 + 0.3, 1.15), 0.03, 0.025, 0.6, 'pen-brown', verts=8)
ball('tree-top', (wx0 + 0.25, Y1 + 0.3, 1.62), (0.26, 0.05, 0.28), 'pen-green', segs=12)
cyl('sill-pot', (wx1 - 0.2, Y1 - 0.1, wz0 + 0.07), 0.07, 0.055, 0.11, 'pen-orange', verts=14)
for i in range(5):
    a = i * 1.25
    ball(f'sill-leaf{i}', (wx1 - 0.2 + math.cos(a) * 0.05, Y1 - 0.1 + math.sin(a) * 0.03, wz0 + 0.2 + (i % 2) * 0.05), (0.035, 0.02, 0.07), 'pen-green', segs=8)

# Window table for two
chair('win-a', -1.27, 1.2, -math.pi / 2, cushion='pen-red')
chair('win-b', -0.18, 1.2, math.pi / 2, cushion='pen-red')
table('win-table', -0.72, 1.2, 0.62, 0.62)
plate('win-plate', -0.82, 1.25, 0.76, 'sandwich')
cup('win-cup', -0.6, 1.08, 0.76, 'pen-blue')

# Counter with three stools along the back wall
cx0, cx1 = 0.75, X1 - 0.05
ccx = (cx0 + cx1) / 2
box('counter', (ccx, Y1 - 0.28, 0.5), (cx1 - cx0, 0.5, 1.0), 'ink', bevel=0.01)
box('counter-top', (ccx, Y1 - 0.3, 1.02), (cx1 - cx0 + 0.06, 0.58, 0.05), 'pen-brown', bevel=0.008)
for i in range(6):
    box(f'counter-panel{i}', (cx0 + 0.1 + i * (cx1 - cx0 - 0.2) / 5, Y1 - 0.535, 0.5), (0.025, 0.015, 0.85), 'ink', bevel=0)
box('coffee-machine', (cx1 - 0.25, Y1 - 0.25, 1.22), (0.3, 0.28, 0.36), 'pen-grey', bevel=0.02)
box('coffee-spout', (cx1 - 0.25, Y1 - 0.4, 1.2), (0.1, 0.05, 0.05), 'dark', bevel=0.005)
cyl('cake-dome', (cx0 + 0.3, Y1 - 0.3, 1.16), 0.13, 0.12, 0.22, 'ink', verts=20)
cyl('cake', (cx0 + 0.3, Y1 - 0.3, 1.09), 0.09, 0.09, 0.08, 'pen-pink', verts=20)
cup('counter-cup', ccx + 0.05, Y1 - 0.35, 1.045, 'pen-orange')
# Board above the counter
box('board', (ccx, Y1 - 0.03, 1.75), (1.0, 0.03, 0.55), 'dark', bevel=0)
box('board-frame', (ccx, Y1 - 0.02, 1.75), (1.08, 0.03, 0.63), 'pen-brown', bevel=0.006)
for i, x in enumerate([1.05, 1.42, 1.79]):
    stool(f'stool{i}', x, Y1 - 0.82, 0.0, top=['pen-green', 'pen-yellow', 'pen-green'][i])

# Round table for two in the middle, on a rug
cyl('rug', (-0.95, -0.25, 0.003), 0.75, 0.75, 0.006, 'pen-blue', verts=40)
table('round-table', -0.95, -0.25, 0.68, 0.68, round_top=True)
chair('round-a', -0.95, -0.82, 0.0, cushion='pen-yellow')
chair('round-b', -0.95, 0.32, math.pi, cushion='pen-yellow')
plate('round-plate', -0.97, -0.33, 0.76, 'noodles')
cup('round-cup', -0.8, -0.12, 0.76, 'pen-pink')

# Square table for three on the right
table('sq-table', 0.95, -0.25, 0.78, 0.78)
chair('sq-a', 0.38, -0.25, -math.pi / 2, cushion='pen-purple')
chair('sq-b', 1.52, -0.25, math.pi / 2, cushion='pen-purple')
chair('sq-c', 0.95, -0.82, 0.0, cushion='pen-purple')
plate('sq-plate', 0.9, -0.2, 0.76, 'cake')
cup('sq-cup', 1.1, -0.38, 0.76, 'pen-green')

# Lamps
for i, (lx, ly) in enumerate([(-0.72, 1.2), (0.95, -0.25), (-0.95, -0.25)]):
    cyl(f'lamp{i}-cord', (lx, ly, 2.15), 0.006, 0.006, 0.7, 'dark', verts=6)
    cyl(f'lamp{i}-shade', (lx, ly, 1.72), 0.2, 0.05, 0.18, 'pen-yellow', verts=24)
    ball(f'lamp{i}-bulb', (lx, ly, 1.62), (0.045, 0.045, 0.045), 'ink', segs=10)

# Left wall: a shelf of jars, a picture, coat hooks with an umbrella
box('shelf', (X0 + 0.1, 0.3, 1.35), (0.18, 0.7, 0.03), 'ink', bevel=0.004)
for i, (dy, col, h) in enumerate([(0.05, 'pen-orange', 0.14), (0.25, 'pen-green', 0.1), (0.45, 'pen-pink', 0.16), (0.6, 'pen-yellow', 0.12)]):
    cyl(f'jar{i}', (X0 + 0.1, dy, 1.365 + h / 2), 0.045, 0.045, h, col, verts=14)
box('picture-frame', (X0 + 0.02, 1.2, 1.6), (0.03, 0.5, 0.4), 'pen-brown', bevel=0.006)
box('picture', (X0 + 0.035, 1.2, 1.6), (0.02, 0.42, 0.32), 'pen-blue', bevel=0)
box('hooks', (X0 + 0.03, -1.25, 1.5), (0.04, 0.6, 0.06), 'pen-brown', bevel=0.005)
cyl('umbrella', (X0 + 0.2, -1.35, 0.42), 0.09, 0.015, 0.8, 'pen-blue', verts=8, rot=(0.12, 0.18, 0))
cyl('umbrella-handle', (X0 + 0.15, -1.42, 0.86), 0.012, 0.012, 0.12, 'dark', verts=6, rot=(0.12, 0.18, 0))
plant('corner-plant', X0 + 0.32, Y1 - 0.32, 1.0)

# Waiting area outside the front: a striped mat and a "please wait" sign.
my = Y0 - 0.9
box('mat', (-0.1, my, 0.01), (2.9, 0.75, 0.02), 'pen-orange', bevel=0.004)
for i in range(4):
    box(f'mat-stripe{i}', (-1.3 + i * 0.7, my, 0.022), (0.08, 0.7, 0.004), 'ink', bevel=0)
cyl('sign-post', (-1.85, my, 0.5), 0.02, 0.02, 1.0, 'ink', verts=8)
cyl('sign-foot', (-1.85, my, 0.02), 0.14, 0.15, 0.04, 'ink', verts=16)
box('sign', (-1.85, my - 0.02, 0.98), (0.42, 0.03, 0.28), 'pen-yellow', bevel=0.006)
for i, x in enumerate([-1.05, -0.35, 0.35, 1.05]):
    anchor(f'wait-{i}', (x, my, 0.02), face_angle(0.12 * (i - 1.5), -1))

export(out)
