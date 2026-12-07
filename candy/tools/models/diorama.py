# Candy Farm diorama for the feed card and the intro: the farm as a small floating island (the
# Lunch Bunch "Reward" look), built from the game's own models (candy.glb) and the delivery van, on a
# clear background so the page's warm light rays show behind it.
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/diorama.py
# Writes src/client/img/diorama.webp and tools/models/renders/diorama.png
import math
import os
import random

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
lib = {"__name__": "lib", "__file__": os.path.join(HERE, "sprites.py")}
exec(open(os.path.join(HERE, "sprites.py")).read(), lib)  # builders only; resets the scene
scene = bpy.context.scene
box, mesh, srgb, solid, two_tone, build_truck = (lib[k] for k in ("box", "mesh", "srgb", "solid", "two_tone", "build_truck"))
MAT = lib["MAT"]
random.seed(7)

GLB = os.path.join(HERE, "..", "..", "src", "client", "farm", "field3d", "candy.glb")
OUT = os.path.join(HERE, "..", "..", "src", "client", "img")
os.makedirs(OUT, exist_ok=True)

bpy.ops.import_scene.gltf(filepath=GLB)
models = {o.name: o for o in bpy.context.selected_objects if o.type == "MESH"}
for o in models.values():
    o.hide_render = True
    o.hide_viewport = True


def tinted(hexstr):
    """A copy of the flat material that multiplies the face colours by a tint (for models painted white)."""
    m = MAT.copy()
    nt = m.node_tree
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    attr = next(n for n in nt.nodes if n.type == "VERTEX_COLOR")
    nt.links.new(attr.outputs["Color"], mix.inputs["A"])
    mix.inputs["B"].default_value = (*[c ** 2.2 for c in srgb(hexstr)], 1)
    nt.links.new(mix.outputs["Result"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def place(name, at, rot=0.0, scale=1.0, tint=None):
    src = models[name]
    o = src.copy()
    o.data = src.data
    o.hide_render = False
    o.hide_viewport = False
    scene.collection.objects.link(o)
    o.location = Vector(at)
    o.rotation_euler = (math.pi / 2, 0, rot)  # glTF import is Y-up; stand it back up
    o.scale = (scale, scale, scale)
    if tint:
        o.data = src.data.copy()
        o.data.materials.clear()
        o.data.materials.append(tinted(tint))
    else:
        o.data.materials.clear()
        o.data.materials.append(MAT)
    return o


# The game's units: a plot is 2 wide. Blender's ground is XY; the game's Z is Blender's -Y.
S = 2.0
attr = next(n for n in MAT.node_tree.nodes if n.type == "VERTEX_COLOR")
attr.layer_name = ""  # use each mesh's own colour attribute (imported meshes name it differently)


import bmesh
from mathutils import Matrix

X0, X1, Y0, Y1 = -7.2, 7.2, -7.9, 5.4  # the island's edges


def top_side(top, side, base=None):
    """Upward faces get the top colour, the rest the side colour."""
    return lambda f: srgb(top) if f.normal.z > 0.5 else srgb(side, 0.92 if f.normal.x > 0 else 1.0)


# the island: a grass layer over a thick slab of soil
cx, cy, w, d = (X0 + X1) / 2, (Y0 + Y1) / 2, X1 - X0, Y1 - Y0
mesh("grass", box(w, d, 0.42, (cx, cy, -0.21), 0.12), top_side("#5cc83b", "#46a92c"))
mesh("soil", box(w - 0.3, d - 0.3, 1.1, (cx, cy, -0.95), 0.08), top_side("#8a5a33", "#7a4a26"))
mesh("soil2", box(w - 0.6, d - 0.6, 0.35, (cx, cy, -1.6), 0.08), top_side("#6b4020", "#5e381b"))

# owned plots (3 x 2) and the locked ring around them
owned = [(x, y) for x in range(-1, 2) for y in range(0, 2)]
ring = set()
for x, y in owned:
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        if (x + dx, y + dy) not in owned:
            ring.add((x + dx, y + dy))
for x, y in owned:
    px, py = x * S, -y * S
    mesh("plot", box(S - 0.04, S - 0.04, 0.32, (px, py, 0.16)), two_tone("#6e3518", "#4f250f"))
    for k in range(5):
        mesh("ridge", box(S - 0.24, 0.16, 0.1, (px, py - 0.72 + k * 0.36, 0.34), 0.03), solid("#7c3f1d"))
for x, y in ring:
    px, py = x * S, -y * S
    mesh("locked", box(S - 0.04, S - 0.04, 0.24, (px, py, 0.12)), two_tone("#cf8c50", "#a0653a"))
place("sign", (2 * S + 0.3, 0.2, 0.24), rot=math.radians(-45), scale=1.1)

heads = ["disc0", "disc1", "disc2", "disc3"]
gums = ["#ff2a3d", "#ff8a00", "#39d12f", "#a43dff", "#ffd400"]
crops = {(-1, 0): "lolli", (0, 0): "gum", (1, 0): "lolli", (-1, 1): "gum", (0, 1): "cotton", (1, 1): "apple"}
for (x, y), kind in crops.items():
    px0, py0 = x * S, -y * S
    for i in range(3):
        for j in range(3):
            px, py = px0 - 0.6 + i * 0.6 + random.uniform(-0.05, 0.05), py0 - 0.6 + j * 0.6 + random.uniform(-0.05, 0.05)
            for a in range(3):
                place("leaf", (px, py, 0.36), rot=a * 2.1 + random.random(), scale=0.2)
            if kind == "lolli":
                h = 0.5 + random.uniform(-0.05, 0.05)
                st = place("stick", (px, py, 0.36))
                st.scale = (1, h, 1)
                place(random.choice(heads), (px, py, 0.36 + h + 0.16), rot=math.radians(-45) + random.uniform(-0.3, 0.3))
            elif kind == "gum":
                for g in range(2):
                    place("gum", (px + random.uniform(-0.1, 0.1), py + random.uniform(-0.1, 0.1), 0.38), rot=random.random() * 6, tint=random.choice(gums))
            elif kind == "cotton":
                place("cotton", (px, py, 0.36), rot=random.random() * 6, scale=1.1)
            else:
                place("apple", (px, py, 0.36), rot=random.random() * 6, scale=1.25)

# round trees in the back corner, a few pines along the back edge
def round_tree(x, y, r):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r, matrix=Matrix.Translation((x, y, 0.9 + r)))
    mesh("crown", bm, lambda f: srgb(random.choice(["#3aa64a", "#43b052", "#349a43"]), 0.88 + max(0, f.normal.z) * 0.25))
    mesh("trunk", box(0.3, 0.3, 1.1, (x, y, 0.55)), solid("#7a4e2d"))
for x, y, r in ((-6.0, 4.3, 1.35), (-4.2, 4.6, 1.0), (-6.2, 2.1, 1.0), (-5.2, 3.2, 0.8)):
    round_tree(x, y, r)
for x, y in ((-1.8, 4.7), (0.4, 4.9), (2.6, 4.6), (4.8, 4.7), (6.3, 3.6)):
    h = random.uniform(1.8, 2.4)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=h * 0.4, radius2=0, depth=h, matrix=Matrix.Translation((x, y, h / 2 + 0.5)))
    mesh("tree", bm, lambda f: srgb(random.choice(["#2f9e45", "#38a84d", "#2b8f3f"]), 0.9 + max(0, f.normal.z) * 0.2))
    mesh("trunk", box(0.2, 0.2, 0.6, (x, y, 0.3)), solid("#7a4e2d"))

# a candy fence along the left edge: white posts with red tops
for k in range(12):
    y = Y0 + 2.2 + k * ((Y1 - 1.6) - (Y0 + 2.2)) / 11
    mesh("post", box(0.16, 0.16, 0.7, (X0 + 0.3, y, 0.35)), solid("#fbf4ea"))
    mesh("cap", box(0.2, 0.2, 0.14, (X0 + 0.3, y, 0.74)), solid("#e8473b"))
mesh("rail", box(0.08, (Y1 - 1.6) - (Y0 + 2.2), 0.1, (X0 + 0.3, ((Y1 - 1.6) + (Y0 + 2.2)) / 2, 0.5)), solid("#fbf4ea"))

# grass tufts
for k in range(140):
    x, y = random.uniform(X0 + 0.4, X1 - 0.4), random.uniform(Y0 + 2.2, Y1 - 0.4)
    gx, gy = round(x / S), round(-y / S)
    if (gx, gy) in owned or (gx, gy) in ring:
        continue
    place("tuft", (x, y, 0.0), rot=random.random() * 6, scale=random.uniform(0.9, 1.5), tint=random.choice(["#4fc82e", "#6fe043", "#3fb922"]))

# the road along the front edge and the van on it
mesh("road", box(w - 0.02, 1.9, 0.08, (cx, -6.6, 0.04)), top_side("#6b625c", "#56504b"))
for k in range(-3, 4):
    mesh("dash", box(0.8, 0.12, 0.02, (k * 1.9, -6.6, 0.09)), solid("#efe6d6"))
truck, _ = build_truck("#e8607a", "#c4475f")
truck.location = (-1.2, -6.6, 0.08)
truck.rotation_euler = (0, 0, 0)
truck.scale = (0.85, 0.85, 0.85)

# light and camera
world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (1.0, 0.86, 0.66, 1)
bg.inputs["Strength"].default_value = 0.85
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.4
sun.data.angle = math.radians(6)
sun.rotation_euler = (math.radians(40), math.radians(-14), math.radians(-30))
scene.collection.objects.link(sun)

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
cam.data.ortho_scale = float(os.environ.get("ORTHO", "20.8"))
scene.collection.objects.link(cam)
scene.camera = cam
target = Vector((0.1, -1.0, 0.5))
yaw, pitch, dist = math.radians(float(os.environ.get("YAW", "-52"))), math.radians(float(os.environ.get("PITCH", "33"))), 40
dv = Vector((math.cos(pitch) * math.cos(yaw), math.cos(pitch) * math.sin(yaw), math.sin(pitch)))
cam.location = target + dv * dist
cam.rotation_euler = (-dv).to_track_quat("-Z", "Y").to_euler()

scene.render.engine = "BLENDER_EEVEE"
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x, scene.render.resolution_y = 1200, 880
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 84
scene.render.filepath = os.path.join(OUT, "diorama.webp")
bpy.ops.render.render(write_still=True)
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = os.path.join(HERE, "renders", "diorama.png")
bpy.ops.render.render(write_still=True)
