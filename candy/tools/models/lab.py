# The Candy Lab's stage, in the toy style of the menu icons (the same glossy materials and lights):
#   lab/flask.webp   a big empty glass flask, seen from the front (the page paints the potion behind it)
#   lab/bg.webp      a wooden bench and a shelf of candy jars and potion bottles behind it (no wall: the
#                    page draws the lilac sky)
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/lab.py
# Prints LAB_FLASK: the flask's inside outline on flask.webp (fractions), for the potion's clip-path.
import json
import math
import os

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
# The icon script's builders (toy and glass materials, lathe, puck, ball, tube, hoop, rbox), without its renders.
src = open(os.path.join(HERE, "icons.py")).read()
g = {"__name__": "icons", "__file__": os.path.join(HERE, "icons.py")}
exec(src[: src.index("# seeds:")], g)
scene = bpy.context.scene
toy, glass, lathe, puck, ball, tube, hoop, rbox = (g[k] for k in ("toy", "glass", "lathe", "puck", "ball", "tube", "hoop", "rbox"))
RED, GOLD, CREAM, STRAW, WHITE, SWEETS = (g[k] for k in ("RED", "GOLD", "CREAM", "STRAW", "WHITE", "SWEETS"))
for o in bpy.data.objects:
    o.hide_render = True  # the icon script's candy groups
OUT = os.path.join(HERE, "..", "..", "src", "client", "farm", "img", "lab")
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- the flask
flask = []
FLASK = [(0, 0), (0.36, 0.0), (0.44, 0.03), (0.47, 0.1), (0.44, 0.2), (0.3, 0.46), (0.17, 0.66), (0.145, 0.72), (0.145, 0.9)]
# No inner wall: the page paints the potion behind the glass, so the glass must stay see-through.
front = lathe(flask, FLASK, glass("#f8ecff"), "flask glass", segs=64)
front.visible_shadow = False
shine = toy(WHITE, glow=1.0)
tube(flask, [(-0.3, -0.33, z) for z in (0.12, 0.3)], 0.02, shine, "shine")
ball(flask, 0.022, (-0.3, -0.33, 0.07), shine, "shine dot")
hoop(flask, 0.155, 0.04, 0.9, toy("#ffe8f4", glow=0.35), "lip")

# ---------------------------------------------------------------- the bench and the shelf
bg = []
wood = toy("#c98d4e", rough=0.5, coat=0.25)
wood_d = toy("#8a5424", rough=0.55, coat=0.2)
# the bench: a thick slab on two legs, its top at z = 0
rbox(bg, 7.2, 1.3, 0.22, (0, 0, -0.11), 0.05, wood, "bench top")
rbox(bg, 7.0, 1.1, 0.1, (0, 0.05, -0.27), 0.03, wood_d, "bench edge")
for x in (-3.0, 3.0):
    rbox(bg, 0.5, 0.9, 1.2, (x, 0.1, -0.92), 0.05, wood_d, "leg")
# the shelf: a plank high behind, on two brackets
SZ = 1.95
rbox(bg, 6.4, 0.6, 0.12, (0, 0.55, SZ), 0.03, wood, "shelf")
for x in (-2.4, 2.4):
    rbox(bg, 0.12, 0.5, 0.5, (x, 0.6, SZ - 0.3), 0.02, wood_d, "bracket")
# jars of candy along the shelf
JAR = [(0, 0), (0.3, 0.0), (0.385, 0.04), (0.4, 0.12), (0.4, 0.5), (0.38, 0.6), (0.31, 0.68), (0.3, 0.74)]
import random

random.seed(7)
for k, (x, tint) in enumerate([(-2.2, SWEETS[0]), (-1.25, SWEETS[3]), (-0.3, SWEETS[1]), (0.75, SWEETS[2]), (1.75, SWEETS[6])]):
    s = 0.92 + (k % 2) * 0.12
    at = (x, 0.5, SZ + 0.06)
    back = lathe(bg, [(r * 0.985 * s, z * s + 0.004) for r, z in JAR], toy("#aee0ff", rough=0.4, coat=0.0, glow=0.3), "jar back", at=at)
    back.data.flip_normals()
    back.data.materials[0].use_backface_culling = True
    back.visible_shadow = False
    for z, n, rr in [(0.115, 6, 0.26), (0.115, 1, 0.0), (0.29, 6, 0.255), (0.29, 1, 0.0), (0.46, 5, 0.22), (0.5, 1, 0.0)]:
        for j in range(n):
            a = j / n * 2 * math.pi + z * 9 + k
            c = tint if random.random() < 0.7 else SWEETS[(k * 3 + j) % 7]
            ball(bg, 0.118 * s, (at[0] + math.cos(a) * rr * s, at[1] + math.sin(a) * rr * s, at[2] + (z + random.uniform(-0.015, 0.015)) * s), toy(c), "sweet")
    fr = lathe(bg, [(r * s, z * s) for r, z in JAR], glass("#bfe6ff"), "jar glass", at=at)
    fr.visible_shadow = False
    hoop(bg, 0.305 * s, 0.03 * s, at[2] + 0.725 * s, toy("#bfe6ff", glow=0.3), "rim", at=(at[0], at[1], 0))
    puck(bg, 0.345 * s, 0.17 * s, toy([RED, GOLD, "#48a6ee", "#5fcb45", "#a557f2"][k]), "lid", rd=0.045 * s, at=(at[0], at[1], at[2] + 0.74 * s))
# potion bottles at the shelf's right end, and one on the bench
BOTTLE = [(0, 0), (0.2, 0.0), (0.34, 0.06), (0.43, 0.2), (0.44, 0.34), (0.37, 0.5), (0.22, 0.62), (0.13, 0.68), (0.12, 0.8)]
for at, col, s in [((2.6, 0.5, SZ + 0.06), "#a34dff", 0.75), ((-2.75, -0.1, 0.0), "#35b3f5", 0.62), ((2.9, 0.2, 0.0), "#ff6aa9", 0.7)]:
    tonic = toy(col, rough=0.15, coat=0.7, glow=0.35)
    vial = toy("#dcc2ff", rough=0.12, coat=0.7, glow=0.25)
    lathe(bg, [(r * s, z * s) for r, z in BOTTLE], [tonic, vial], "bottle", segs=40, pick=lambda c, s=s: 0 if c.z < 0.5 * s else 1, at=at)
    hoop(bg, 0.135 * s, 0.035 * s, at[2] + 0.81 * s, vial, "lip", at=(at[0], at[1], 0))
    lathe(bg, [(0, 0.8 * s), (0.1 * s, 0.8 * s), (0.125 * s, 0.96 * s), (0.105 * s, 1.0 * s), (0, 1.0 * s)], toy(STRAW, rough=0.6, coat=0.1), "cork", segs=24, at=at)
# a few loose sweets on the bench, out of the flask's way (it stands in the middle)
for x, y, c in [(-2.2, -0.35, SWEETS[4]), (-1.9, -0.1, SWEETS[0]), (2.3, -0.3, SWEETS[1]), (2.05, 0.05, SWEETS[3])]:
    ball(bg, 0.11, (x, y, 0.1), toy(c), "sweet", scale=(1.2, 1, 0.85))

# ---------------------------------------------------------------- lights, camera, renders
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
sky = world.node_tree.nodes["Background"]
sky.inputs["Color"].default_value = (0.9, 0.82, 1.0, 1)
sky.inputs["Strength"].default_value = 0.35
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.engine = "BLENDER_EEVEE"
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 88
scene.eevee.taa_render_samples = 64
scene.eevee.use_raytracing = True
scene.eevee.use_fast_gi = True


def lamp(name, toward, energy, angle, colour=(1, 1, 1)):
    o = bpy.data.objects.new(name, bpy.data.lights.new(name, "SUN"))
    o.data.energy = energy
    o.data.angle = math.radians(angle)
    o.data.color = colour
    o.rotation_euler = Vector(toward).normalized().to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(o)
    return o


lamp("key", (-0.6, -0.7, 1.0), 4.0, 30)
lamp("fill", (0.9, -0.8, 0.2), 0.5, 60, (1.0, 0.9, 0.85))
lamp("rim", (0.5, 0.8, 0.7), 1.2, 20)
everything = flask + bg


def show(group):
    for o in everything:
        o.hide_render = o not in group


def aim(pitch_deg):
    p = math.radians(pitch_deg)
    d = Vector((0, -math.cos(p), math.sin(p)))
    rot = (-d).to_track_quat("-Z", "Y")
    return d, rot, rot @ Vector((1, 0, 0)), rot @ Vector((0, 1, 0))


# the flask: front view, a little from above, framed tight
show(flask)
bpy.context.view_layer.update()
PITCH = 8
d, rot, right, up = aim(PITCH)
pts = [o.matrix_world @ Vector(c) for o in flask for c in o.bound_box]
xs, ys = [p.dot(right) for p in pts], [p.dot(up) for p in pts]
cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
RES = (560, 640)
aspect = RES[0] / RES[1]
w, h = max(xs) - min(xs), max(ys) - min(ys)
size = max(w / aspect, h) * 1.04  # ortho_scale is the larger side; here the height
hgt, wid = size, size * aspect
cam.data.type = "ORTHO"
cam.data.ortho_scale = size
cam.location = right * cx + up * cy + d * 30
cam.rotation_euler = rot.to_euler()
scene.render.resolution_x, scene.render.resolution_y = RES
scene.render.filepath = os.path.join(OUT, "flask.webp")
bpy.ops.render.render(write_still=True)


def frac(p):
    return round((p.dot(right) - cx) / wid + 0.5, 4), round(0.5 - (p.dot(up) - cy) / hgt, 4)


# the inside of the flask, as an outline on the picture: down the left side, back up the right
inside = [(r * 0.96, z) for r, z in FLASK if r > 0]
left = [frac(Vector((-r, 0, z + 0.01))) for r, z in inside]
rightside = [frac(Vector((r, 0, z + 0.01))) for r, z in reversed(inside)]
print("LAB_FLASK " + json.dumps(left + rightside))

# the bench and shelf: a perspective view from the front, a little above the bench
show(bg)
cam.data.type = "PERSP"
cam.data.lens = 36
cam.location = (0, -8.2, 1.7)
cam.rotation_euler = (math.radians(82), 0, 0)
scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
scene.render.filepath = os.path.join(OUT, "bg.webp")
bpy.ops.render.render(write_still=True)
# where the bench top sits on bg.webp (a fraction from the top), for standing the flask on it
bpy.context.view_layer.update()
from bpy_extras.object_utils import world_to_camera_view

v = world_to_camera_view(scene, cam, Vector((0, -0.4, 0)))
print("LAB_BENCH " + json.dumps({"top": round(1 - v.y, 4)}))

# review sheet
scene.render.film_transparent = False
scene.render.image_settings.file_format = "PNG"
scene.render.resolution_x, scene.render.resolution_y = 800, 500
scene.render.filepath = os.path.join(HERE, "renders", "lab-bg.png")
bpy.ops.render.render(write_still=True)
show(flask)
cam.data.type = "ORTHO"
cam.data.ortho_scale = size
cam.location = right * cx + up * cy + d * 30
cam.rotation_euler = rot.to_euler()
scene.render.resolution_x, scene.render.resolution_y = 280, 320
scene.render.filepath = os.path.join(HERE, "renders", "lab-flask.png")
bpy.ops.render.render(write_still=True)
