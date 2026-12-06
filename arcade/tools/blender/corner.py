# Builds the Lunch Bunch test corner and exports it as a GLB.
# Run: /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/corner.py -- <out.glb>
#
# Material names tell the game how to draw each part:
#   ink          plain paper, drawn in ink only
#   pen-<name>   coloured with that sketch pen (red, orange, yellow, green, blue, pink, purple, brown, grey)
#   dark         filled with black pen
#   glass        window glass (no lines, faint colour)
#   sky          the view outside the window
import math
import sys

import bpy

out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/corner.glb'

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

MATS = {}


def mat(name):
    if name not in MATS:
        m = bpy.data.materials.new(name)
        m.diffuse_color = (1, 1, 1, 1)
        MATS[name] = m
    return MATS[name]


def finish(obj, material, bevel=0.0, smooth=False):
    obj.data.materials.clear()
    obj.data.materials.append(mat(material))
    if bevel > 0:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 1
        mod.limit_method = 'ANGLE'
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    if smooth:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    else:
        bpy.ops.object.shade_flat()
    obj.select_set(False)
    return obj


def box(name, c, s, material='ink', bevel=0.006, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, material, bevel)


def cyl(name, c, r1, r2, h, material='ink', verts=20, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h, location=c, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    return finish(o, material, smooth=True)


def ball(name, c, s, material, segs=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=max(6, segs // 2), radius=1, location=c)
    o = bpy.context.active_object
    o.name = name
    o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, material, smooth=True)


def torus(name, c, R, r, material, rot=(0, 0, 0), arc=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=24, minor_segments=8, location=c, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    if arc:
        # keep only part of the ring (for a cup handle)
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(o.data)
        kill = [v for v in bm.verts if v.co.x < -0.001]
        bmesh.ops.delete(bm, geom=kill, context='VERTS')
        bm.to_mesh(o.data)
        bm.free()
    return finish(o, material, smooth=True)


# Room: 3.2 m square corner. Blender is Z-up; the back wall is at +Y, the left wall at -X.
W = 3.2
H = 2.5
T = 0.1

# Floor: separate planks so the seams draw as lines.
for i in range(13):
    x = -W / 2 + 0.125 + i * 0.25
    box(f'plank{i}', (x, 0, -0.02), (0.246, W, 0.04), 'pen-wood' if i % 3 else 'pen-woodlight', bevel=0.003)

# Back wall with a window opening.
wx0, wx1, wz0, wz1 = -0.35, 0.95, 0.95, 2.05
yb = W / 2 + T / 2
# One wall with a hole cut for the window, so no seams show.
back = box('wall-back', (0, yb, H / 2), (W, T, H), bevel=0)
bpy.ops.mesh.primitive_cube_add(size=1, location=((wx0 + wx1) / 2, yb, (wz0 + wz1) / 2))
cutter = bpy.context.active_object
cutter.scale = (wx1 - wx0, T * 3, wz1 - wz0)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
cut = back.modifiers.new('window', 'BOOLEAN')
cut.operation = 'DIFFERENCE'
cut.object = cutter
cut.solver = 'EXACT'
bpy.context.view_layer.objects.active = back
bpy.ops.object.modifier_apply(modifier='window')
bpy.data.objects.remove(cutter, do_unlink=True)
# Left wall
box('wall-left', (-W / 2 - T / 2, 0, H / 2), (T, W + 2 * T, H))
# Skirting and a chair rail on both walls.
box('skirt-back', (0, W / 2 - 0.01, 0.06), (W, 0.03, 0.12))
box('skirt-left', (-W / 2 + 0.01, 0, 0.06), (0.03, W, 0.12))
box('rail-left', (-W / 2 + 0.015, 0, 0.92), (0.03, W, 0.05))
box('rail-back-l', ((-W / 2 + wx0) / 2, W / 2 - 0.015, 0.92), (wx0 + W / 2 - 0.02, 0.03, 0.05))
box('rail-back-r', ((wx1 + W / 2) / 2, W / 2 - 0.015, 0.92), (W / 2 - wx1 - 0.02, 0.03, 0.05))

# Window: frame, cross bars, sill, glass, and the world outside.
fy = W / 2 + 0.02
fw = 0.06
box('frame-l', (wx0 + fw / 2, fy, (wz0 + wz1) / 2), (fw, 0.12, wz1 - wz0))
box('frame-r', (wx1 - fw / 2, fy, (wz0 + wz1) / 2), (fw, 0.12, wz1 - wz0))
box('frame-t', ((wx0 + wx1) / 2, fy, wz1 - fw / 2), (wx1 - wx0, 0.12, fw))
box('frame-b', ((wx0 + wx1) / 2, fy, wz0 + fw / 2), (wx1 - wx0, 0.12, fw))
box('bar-v', ((wx0 + wx1) / 2, fy, (wz0 + wz1) / 2), (0.035, 0.06, wz1 - wz0))
box('bar-h', ((wx0 + wx1) / 2, fy, (wz0 + wz1) / 2 + 0.05), (wx1 - wx0, 0.06, 0.035))
box('sill', ((wx0 + wx1) / 2, W / 2 - 0.06, wz0 - 0.02), (wx1 - wx0 + 0.16, 0.2, 0.04))
box('glass', ((wx0 + wx1) / 2, fy + 0.01, (wz0 + wz1) / 2), (wx1 - wx0 - 0.02, 0.005, wz1 - wz0 - 0.02), 'glass', bevel=0)
# The view outside sits just behind the wall, so it only shows through the window.
box('sky', ((wx0 + wx1) / 2, W / 2 + 0.36, 1.45), (wx1 - wx0 + 0.5, 0.02, 1.35), 'sky', bevel=0)
# Across the street: a house front and a tree.
box('house', ((wx0 + wx1) / 2 + 0.3, W / 2 + 0.33, 1.05), (0.7, 0.03, 0.6), 'ink', bevel=0)
box('house-roof', ((wx0 + wx1) / 2 + 0.3, W / 2 + 0.32, 1.4), (0.8, 0.03, 0.1), 'pen-red', bevel=0)
box('house-win', ((wx0 + wx1) / 2 + 0.15, W / 2 + 0.31, 1.12), (0.16, 0.02, 0.18), 'pen-yellow', bevel=0)
cyl('tree-trunk', (wx0 + 0.2, W / 2 + 0.3, 1.15), 0.03, 0.025, 0.6, 'pen-brown', verts=8)
ball('tree-top', (wx0 + 0.2, W / 2 + 0.3, 1.6), (0.26, 0.05, 0.28), 'pen-green', segs=12)

# A potted plant on the sill.
cyl('sill-pot', (0.7, W / 2 - 0.08, wz0 + 0.07), 0.07, 0.055, 0.11, 'pen-orange', verts=14)
for i in range(5):
    a = i * 1.25
    ball(f'sill-leaf{i}', (0.7 + math.cos(a) * 0.05, W / 2 - 0.08 + math.sin(a) * 0.03, wz0 + 0.2 + (i % 2) * 0.05), (0.035, 0.02, 0.07), 'pen-green', segs=8)

# Table by the window.
tx, ty = 0.25, 0.55
box('table-top', (tx, ty, 0.74), (0.86, 0.72, 0.04), 'pen-brown', bevel=0.008)
box('apron-f', (tx, ty - 0.31, 0.68), (0.74, 0.025, 0.08))
box('apron-b', (tx, ty + 0.31, 0.68), (0.74, 0.025, 0.08))
box('apron-l', (tx - 0.38, ty, 0.68), (0.025, 0.6, 0.08))
box('apron-r', (tx + 0.38, ty, 0.68), (0.025, 0.6, 0.08))
for i, (dx, dy) in enumerate([(-0.38, -0.31), (0.38, -0.31), (-0.38, 0.31), (0.38, 0.31)]):
    cyl(f'table-leg{i}', (tx + dx, ty + dy, 0.36), 0.026, 0.02, 0.72, 'ink', verts=10)


def chair(name, x, y, facing):
    """A bistro chair. facing = angle (radians) the sitter faces."""
    import mathutils
    parts = []
    c, s = math.cos(facing), math.sin(facing)

    def at(px, py, pz):
        return (x + px * c - py * s, y + px * s + py * c, pz)

    parts.append(box(f'{name}-seat', at(0, 0, 0.45), (0.42, 0.4, 0.035), 'ink', bevel=0.008, rot=(0, 0, facing)))
    parts.append(box(f'{name}-cushion', at(0, 0.0, 0.48), (0.36, 0.34, 0.035), 'pen-red', bevel=0.012, rot=(0, 0, facing)))
    for i, (px, py) in enumerate([(-0.18, -0.17), (0.18, -0.17), (-0.18, 0.17), (0.18, 0.17)]):
        parts.append(cyl(f'{name}-leg{i}', at(px, py, 0.22), 0.018, 0.015, 0.45, 'ink', verts=8))
    # back: two posts and three slats, behind the sitter
    for i, px in enumerate([-0.18, 0.18]):
        parts.append(cyl(f'{name}-post{i}', at(px, -0.18, 0.7), 0.017, 0.017, 0.52, 'ink', verts=8))
    for i, pz in enumerate([0.66, 0.78, 0.9]):
        parts.append(box(f'{name}-slat{i}', at(0, -0.18, pz), (0.36, 0.02, 0.05), 'ink', bevel=0.005, rot=(0, 0, facing)))
    # stretcher between front legs
    parts.append(box(f'{name}-stretch', at(0, 0.17, 0.16), (0.36, 0.015, 0.02), 'ink', bevel=0, rot=(0, 0, facing)))
    return parts


chair('chair-a', tx - 0.02, ty - 0.62, 0.0)                 # faces the table (towards +Y)
chair('chair-b', tx - 0.75, ty + 0.05, -math.pi / 2)        # faces +X, towards the table

# On the table: plate with a sandwich, cup and saucer, a napkin.
cyl('plate', (tx - 0.14, ty - 0.12, 0.77), 0.13, 0.11, 0.018, 'ink', verts=24)
box('bread-a', (tx - 0.14, ty - 0.12, 0.795), (0.15, 0.11, 0.025), 'pen-yellow', bevel=0.01, rot=(0, 0, 0.3))
box('lettuce', (tx - 0.14, ty - 0.12, 0.812), (0.16, 0.12, 0.008), 'pen-green', bevel=0.003, rot=(0, 0, 0.32))
box('tomato', (tx - 0.14, ty - 0.12, 0.82), (0.13, 0.1, 0.008), 'pen-red', bevel=0.003, rot=(0, 0, 0.28))
box('bread-b', (tx - 0.14, ty - 0.12, 0.837), (0.15, 0.11, 0.025), 'pen-yellow', bevel=0.01, rot=(0, 0, 0.3))
cyl('saucer', (tx + 0.18, ty + 0.05, 0.765), 0.075, 0.06, 0.012, 'ink', verts=20)
cyl('cup', (tx + 0.18, ty + 0.05, 0.81), 0.045, 0.036, 0.08, 'pen-blue', verts=20)
cyl('coffee', (tx + 0.18, ty + 0.05, 0.849), 0.041, 0.041, 0.004, 'pen-brown', verts=20)
torus('cup-handle', (tx + 0.232, ty + 0.05, 0.815), 0.026, 0.007, 'pen-blue', rot=(math.pi / 2, 0, 0), arc=True)
box('napkin', (tx + 0.12, ty - 0.2, 0.765), (0.12, 0.12, 0.004), 'ink', bevel=0, rot=(0, 0, 0.6))
box('menu', (tx + 0.28, ty + 0.25, 0.79), (0.04, 0.16, 0.1), 'pen-purple', bevel=0.004, rot=(0, 0, 0.2))

# Pendant lamp over the table.
cyl('lamp-cord', (tx, ty, 2.05), 0.006, 0.006, 0.9, 'dark', verts=6)
cyl('lamp-shade', (tx, ty, 1.55), 0.22, 0.05, 0.2, 'pen-yellow', verts=24)
ball('lamp-bulb', (tx, ty, 1.44), (0.05, 0.05, 0.05), 'ink', segs=10)

# Left wall: a framed menu board and a little shelf with jars.
box('board', (-W / 2 + 0.03, 0.2, 1.55), (0.03, 0.7, 0.5), 'dark', bevel=0)
box('board-frame', (-W / 2 + 0.02, 0.2, 1.55), (0.03, 0.78, 0.58), 'pen-brown', bevel=0.006)
box('shelf', (-W / 2 + 0.1, -0.75, 1.3), (0.18, 0.6, 0.03), 'ink', bevel=0.004)
for i, (dy, col, h) in enumerate([(-0.95, 'pen-orange', 0.14), (-0.76, 'pen-green', 0.1), (-0.58, 'pen-pink', 0.16)]):
    cyl(f'jar{i}', (-W / 2 + 0.1, dy, 1.315 + h / 2), 0.045, 0.045, h, col, verts=14)

# Big plant in the corner.
cyl('pot', (-W / 2 + 0.35, W / 2 - 0.35, 0.18), 0.17, 0.13, 0.36, 'pen-orange', verts=18)
cyl('soil', (-W / 2 + 0.35, W / 2 - 0.35, 0.355), 0.155, 0.155, 0.01, 'pen-brown', verts=18)
for i in range(9):
    a = i * 0.7
    r = 0.12 + (i % 3) * 0.05
    leaf = ball(f'leaf{i}', (-W / 2 + 0.35 + math.cos(a) * r, W / 2 - 0.35 + math.sin(a) * r, 0.55 + (i % 4) * 0.12), (0.06, 0.03, 0.17), 'pen-green', segs=10)
    leaf.rotation_euler = (math.sin(a) * 0.6, -math.cos(a) * 0.6, a)

# Rainy-day story prop: a wet umbrella leaning by the wall.
cyl('umbrella', (-W / 2 + 0.25, -1.05, 0.42), 0.09, 0.015, 0.8, 'pen-blue', verts=8, rot=(0.12, 0.18, 0))
cyl('umbrella-handle', (-W / 2 + 0.2, -1.12, 0.86), 0.012, 0.012, 0.12, 'dark', verts=6, rot=(0.12, 0.18, 0))

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
                          export_materials='EXPORT', export_normals=True, export_texcoords=False, export_cameras=False, export_lights=False)
print('EXPORTED', out)
