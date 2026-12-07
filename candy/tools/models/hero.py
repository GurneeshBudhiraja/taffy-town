# Candy Farm hero picture for the feed card: a small farm built from the game's own models
# (candy.glb) and the delivery van, seen from the same diagonal as the game.
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/hero.py
# Writes src/client/img/hero.webp (feed card) and tools/models/renders/hero.png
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

# meadow
mesh("meadow", box(900, 900, 0.1, (0, 0, -0.05)), lambda f: srgb(random.choice(["#56c236", "#5cc83b", "#51ba33"])))
# owned plots (3 x 2) and the locked ring around them
owned = [(x, y) for x in range(-1, 2) for y in range(0, 2)]
ring = set()
for x, y in owned:
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        if (x + dx, y + dy) not in owned:
            ring.add((x + dx, y + dy))
for x, y in owned:
    cx, cy = x * S, -y * S
    mesh("plot", box(S - 0.04, S - 0.04, 0.32, (cx, cy, 0.16)), two_tone("#6e3518", "#4f250f"))
    for k in range(5):  # furrows
        mesh("ridge", box(S - 0.24, 0.16, 0.1, (cx, cy - 0.72 + k * 0.36, 0.34), 0.03), solid("#7c3f1d"))
for x, y in ring:
    cx, cy = x * S, -y * S
    mesh("locked", box(S - 0.04, S - 0.04, 0.24, (cx, cy, 0.12)), two_tone("#cf8c50", "#a0653a"))
    place("sign", (cx + 0.3, cy + 0.2, 0.24), rot=math.radians(-45), scale=1.0)

# crops: lollipops, gumdrops, a cotton candy and caramel apples
heads = ["disc0", "disc1", "disc2", "disc3"]
gums = ["#ff2a3d", "#ff8a00", "#39d12f", "#a43dff", "#ffd400"]
crops = {(-1, 0): "lolli", (0, 0): "gum", (1, 0): "lolli", (-1, 1): "gum", (0, 1): "cotton", (1, 1): "apple"}
for (x, y), kind in crops.items():
    cx, cy = x * S, -y * S
    for i in range(3):
        for j in range(3):
            px, py = cx - 0.6 + i * 0.6 + random.uniform(-0.05, 0.05), cy - 0.6 + j * 0.6 + random.uniform(-0.05, 0.05)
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

# grass tufts around the land
for k in range(220):
    x, y = random.uniform(-16, 16), random.uniform(-16, 14)
    if -7.6 < y < -5.4:
        continue
    gx, gy = round(x / S), round(-y / S)
    if (gx, gy) in owned or (gx, gy) in ring:
        continue
    place("tuft", (x, y, 0.0), rot=random.random() * 6, scale=random.uniform(0.9, 1.6), tint=random.choice(["#4fc82e", "#6fe043", "#3fb922"]))

# trees and hills on the horizon
import bmesh
from mathutils import Matrix
for k in range(26):
    x, y = random.uniform(-40, 40), random.uniform(14, 34)
    h = random.uniform(1.6, 3.0)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=h * 0.42, radius2=0, depth=h, matrix=Matrix.Translation((x, y, h / 2 + 0.6)))
    mesh("tree", bm, lambda f: srgb(random.choice(["#2f9e45", "#38a84d", "#2b8f3f"]), 0.9 + max(0, f.normal.z) * 0.2))
    mesh("trunk", box(0.22, 0.22, 0.7, (x, y, 0.35)), solid("#7a4e2d"))
for k in range(7):
    x, y, r = random.uniform(-60, 60), random.uniform(38, 55), random.uniform(8, 16)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=r, matrix=Matrix.Translation((x, y, -r * 0.55)))
    mesh("hill", bm, lambda f: srgb(random.choice(["#4cb23a", "#53ba3f"]), 0.95))

# a road in front and the van on it
mesh("road", box(60, 1.9, 0.06, (0, -6.5, 0.03)), solid("#6b625c"))
for k in range(-14, 15):
    mesh("dash", box(0.8, 0.12, 0.02, (k * 1.8, -6.5, 0.07)), solid("#efe6d6"))
truck, _ = build_truck("#e8607a", "#c4475f")
truck.location = (-0.6, -6.5, 0.06)
truck.rotation_euler = (0, 0, 0)
truck.scale = (0.85, 0.85, 0.85)

# light and camera: the game's diagonal, a little lower for a picture
world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.38, 0.68, 0.95, 1)
bg.inputs["Strength"].default_value = 0.9
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.4
sun.data.angle = math.radians(6)
sun.rotation_euler = (math.radians(40), math.radians(-14), math.radians(-30))
scene.collection.objects.link(sun)

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.lens = 50
scene.collection.objects.link(cam)
scene.camera = cam
target = Vector((0.4, -3.2, 0.5))
yaw, pitch, dist = math.radians(-58), math.radians(17), 15.5
d = Vector((math.cos(pitch) * math.cos(yaw), math.cos(pitch) * math.sin(yaw), math.sin(pitch)))
cam.location = target + d * dist
cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
cam.data.shift_y = 0.2  # leave sky at the top for the title

scene.render.engine = "BLENDER_EEVEE"
scene.render.film_transparent = False
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x, scene.render.resolution_y = 1204, 1024
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGB"
scene.render.image_settings.quality = 82
scene.render.filepath = os.path.join(OUT, "hero.webp")
bpy.ops.render.render(write_still=True)
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = os.path.join(HERE, "renders", "hero.png")
bpy.ops.render.render(write_still=True)
