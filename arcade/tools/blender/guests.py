# Lunch Bunch guests: rice ball, mochi and tofu, each with a face, blush, arms and feet.
# Each species is one node ("guest-<species>") facing -Y, standing on the origin.
# Mouths: "mouth-happy", "mouth-flat", "mouth-sad" (the game shows one).
# The body uses material "guest-body", which the game recolours per guest.
# Run: /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/guests.py -- <out.glb>
import math
import os
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import ball, box, export, finish, reset, ring  # noqa: E402

out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/guests.glb'
reset()


def root(name, x):
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, 0))
    o = bpy.context.active_object
    o.name = name
    return o


def rice_body(parent):
    """A rounded triangle prism, point up."""
    me = bpy.data.meshes.new('rice')
    bm = bmesh.new()
    R, depth, cz = 0.25, 0.2, 0.2
    ring_pts = [(math.cos(a) * R, cz + math.sin(a) * R) for a in (math.pi / 2, math.pi / 2 + 2.094, math.pi / 2 + 4.189)]
    front = [bm.verts.new((x, -depth / 2, z)) for x, z in ring_pts]
    back = [bm.verts.new((x, depth / 2, z)) for x, z in ring_pts]
    bm.faces.new(front[::-1])
    bm.faces.new(back)
    for i in range(3):
        j = (i + 1) % 3
        bm.faces.new((front[i], front[j], back[j], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('body', me)
    bpy.context.collection.objects.link(o)
    mod = o.modifiers.new('round', 'BEVEL')
    mod.width = 0.09
    mod.segments = 6
    mod.affect = 'EDGES'
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='round')
    return finish(o, 'guest-body', smooth=True, parent=parent)


def face(parent, front_y, eye_z, eye_dx=0.066, cheek_dx=0.115, mouth_y=None):
    for i, s in enumerate([-1, 1]):
        ball(f'eye{i}', (s * eye_dx, front_y, eye_z), (0.024, 0.014, 0.034), 'dark', segs=10, parent=parent)
        ball(f'shine{i}', (s * eye_dx - 0.006, front_y - 0.011, eye_z + 0.012), (0.006, 0.003, 0.007), 'ink', segs=6, parent=parent)
        ball(f'blush{i}', (s * cheek_dx, front_y + 0.004, eye_z - 0.045), (0.03, 0.006, 0.017), 'pen-pink', segs=10, parent=parent)
    mz = eye_z - 0.055
    my = front_y if mouth_y is None else mouth_y
    ring('mouth-happy', (0, my - 0.004, mz + 0.014), 0.028, 0.011, 'dark', rot=(math.pi / 2, 0, 0), half='bottom', parent=parent, segs=20)
    ring('mouth-sad', (0, my - 0.004, mz - 0.014), 0.026, 0.011, 'dark', rot=(math.pi / 2, 0, 0), half='top', parent=parent, segs=20)
    box('mouth-flat', (0, my - 0.004, mz), (0.044, 0.012, 0.014), 'dark', bevel=0.004, parent=parent)


def limbs(parent, half_w, arm_z, foot_dx=0.075):
    for i, s in enumerate([-1, 1]):
        ball(f'arm{i}', (s * (half_w + 0.012), -0.01, arm_z), (0.038, 0.036, 0.055), 'guest-body', segs=10, parent=parent)
        ball(f'foot{i}', (s * foot_dx, -0.035, 0.022), (0.048, 0.06, 0.024), 'ink', segs=10, parent=parent)


# Rice ball: white rice with a strip of nori.
r = root('guest-onigiri', 0)
rice_body(r)
box('nori', (0, 0, 0.085), (0.21, 0.225, 0.13), 'dark', bevel=0.012, parent=r)
face(r, -0.106, 0.255)
limbs(r, 0.2, 0.15)

# Mochi: a soft squashed ball.
m = root('guest-mochi', 0)
ball('body', (0, 0, 0.19), (0.25, 0.23, 0.19), 'guest-body', segs=28, parent=m)
face(m, -0.203, 0.27, eye_dx=0.07, cheek_dx=0.122, mouth_y=-0.226)
limbs(m, 0.235, 0.14)

# Tofu: a soft-cornered cube.
t = root('guest-tofu', 0)
box('body', (0, 0, 0.18), (0.36, 0.3, 0.34), 'guest-body', bevel=0.06, segments=4, parent=t, smooth=True)
face(t, -0.152, 0.27, eye_dx=0.07, cheek_dx=0.12)
limbs(t, 0.18, 0.15)

export(out)
