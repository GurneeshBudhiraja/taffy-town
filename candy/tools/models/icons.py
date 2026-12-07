# Candy Farm UI icons rendered from the game's own models: one icon per candy, and the menu icons
# (seed sack, pantry jar, market basket, stall), all from the same three-quarter view with a
# transparent background, so the menus match the farm.
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/icons.py
# Writes src/client/farm/img/icons/<name>.webp and tools/models/renders/icons.png
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
lib = {"__name__": "lib", "__file__": os.path.join(HERE, "sprites.py")}
exec(open(os.path.join(HERE, "sprites.py")).read(), lib)  # builders only; resets the scene
scene = bpy.context.scene
box, mesh, srgb, solid, two_tone = (lib[k] for k in ("box", "mesh", "srgb", "solid", "two_tone"))
MAT = lib["MAT"]
random.seed(11)

GLB = os.path.join(HERE, "..", "..", "src", "client", "farm", "field3d", "candy.glb")
OUT = os.path.join(HERE, "..", "..", "src", "client", "farm", "img", "icons")
os.makedirs(OUT, exist_ok=True)

bpy.ops.import_scene.gltf(filepath=GLB)
models = {o.name: o for o in bpy.context.selected_objects if o.type == "MESH"}
for o in models.values():
    o.hide_render = True
attr = next(n for n in MAT.node_tree.nodes if n.type == "VERTEX_COLOR")
attr.layer_name = ""


def tinted(hexstr):
    m = MAT.copy()
    nt = m.node_tree
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    a = next(n for n in nt.nodes if n.type == "VERTEX_COLOR")
    nt.links.new(a.outputs["Color"], mix.inputs["A"])
    mix.inputs["B"].default_value = (*[c ** 2.2 for c in srgb(hexstr)], 1)
    nt.links.new(mix.outputs["Result"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def place(group, name, at, rot=(0, 0, 0), scale=1.0, tint=None):
    src = models[name]
    o = src.copy()
    o.data = src.data.copy() if tint else src.data
    o.hide_render = False
    scene.collection.objects.link(o)
    o.location = Vector(at)
    o.rotation_euler = (math.pi / 2 + rot[0], rot[1], rot[2])
    o.scale = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
    o.data.materials.clear()
    o.data.materials.append(tinted(tint) if tint else MAT)
    group.append(o)
    return o


GUMS = ["#ff2a3d", "#ff8a00", "#39d12f", "#a43dff", "#ffd400"]
BEANS = ["#ff3b6b", "#ffb400", "#7ad13a", "#9b5cff", "#29c3e0", "#ff7a1a"]
icons = {}

g = []
place(g, "stick", (0, 0, 0), scale=(1, 0.55, 1))
place(g, "disc0", (0, 0, 0.72), rot=(0, 0, math.radians(30)), scale=1.6)
icons["lollipop"] = g

g = []
for k, (x, y, c) in enumerate([(-0.1, 0.06, "#39d12f"), (0.12, 0.08, "#ff2a3d"), (0.0, -0.12, "#ffd400")]):
    place(g, "gum", (x, y, 0), rot=(0, 0, k * 1.3), scale=1.05, tint=c)
icons["gumdrop"] = g

g = []
place(g, "cane", (0, 0, 0), rot=(0, 0, math.radians(-30)), scale=1.4)
icons["cane"] = g

g = []
for k, (x, y, z, c) in enumerate([(-0.08, 0.05, 0.04, "#ff3b6b"), (0.09, 0.06, 0.04, "#7ad13a"), (0.0, -0.08, 0.04, "#ffb400"), (0.01, 0.02, 0.13, "#9b5cff")]):
    place(g, "bean", (x, y, z), rot=(random.random(), random.random() * 3, random.random() * 3), scale=1.1, tint=c)
icons["jellybean"] = g

g = []
place(g, "cotton", (0, 0, 0), scale=1.2)
icons["cotton"] = g

g = []
for x, y in [(-0.08, 0.04), (0.1, 0.05), (0.01, -0.1)]:
    place(g, "kiss", (x, y, 0), rot=(0, 0, random.random() * 6), scale=1.3)
icons["choco"] = g

g = []
place(g, "marsh", (0, 0, 0), scale=1.5, tint="#ffffff")
place(g, "marsh", (0.02, 0.0, 0.12), rot=(0, 0, 0.5), scale=1.5, tint="#ffd6ea")
icons["marsh"] = g

g = []
for k in range(3):
    a = k * 2.1
    place(g, "licorice", (math.cos(a) * 0.05, math.sin(a) * 0.05, 0), rot=(math.sin(a) * 0.3, a, -math.cos(a) * 0.3), scale=1.3, tint="#d6233a")
icons["licorice"] = g

g = []
place(g, "rock", (0, 0, 0), scale=1.2)
icons["rock"] = g

g = []
place(g, "apple", (0, 0, 0), scale=1.4)
icons["caramel"] = g


# ---------------------------------------------------------------- menu icons
def lathe(profile, segs, paint, name, at=(0, 0, 0)):
    """A solid of revolution from (radius, height) pairs, bottom to top."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        ring = []
        for k in range(segs):
            a = k / segs * 2 * math.pi
            ring.append(bm.verts.new((at[0] + math.cos(a) * r, at[1] + math.sin(a) * r, at[2] + z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(segs):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % segs], rings[i + 1][(k + 1) % segs], rings[i + 1][k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return mesh(name, bm, paint)


g = []  # seed sack: a bulging burlap bag tied at the neck, a few seeds in front
g.append(lathe([(0.0, 0.0), (0.3, 0.02), (0.38, 0.2), (0.36, 0.38), (0.2, 0.54), (0.12, 0.6), (0.16, 0.7), (0.2, 0.74), (0.0, 0.76)], 9,
               lambda f: srgb("#d2a46a", 0.92 + random.uniform(0, 0.12)), "sack"))
g.append(lathe([(0.13, 0.57), (0.135, 0.63)], 9, solid("#8a5a2b"), "tie"))
for x, y in [(0.3, -0.25), (0.42, -0.12), (0.2, -0.34)]:
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=6, v_segments=4, radius=0.05, matrix=Matrix.Translation((x, y, 0.04)) @ Matrix.Scale(1.3, 4, Vector((1, 0, 0))))
    g.append(mesh("seed", bm, solid("#f3e2bf")))
icons["seeds"] = g

g = []  # pantry jar: a glass jar with a lid, candy inside
g.append(lathe([(0.0, 0.0), (0.3, 0.0), (0.33, 0.06), (0.33, 0.55), (0.27, 0.64), (0.0, 0.64)], 10,
               lambda f: srgb("#cfe9f5") if f.normal.z < 0.9 else srgb("#e6f4fa"), "jar"))
g.append(lathe([(0.0, 0.62), (0.29, 0.62), (0.3, 0.74), (0.0, 0.76)], 10, two_tone("#c8364f", "#a52740"), "lid"))
for k, c in enumerate(["#ff5c8a", "#ffd400", "#39d12f", "#a43dff", "#29c3e0", "#ff8a00"]):
    bm = bmesh.new()
    a = k * 1.05
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.1, matrix=Matrix.Translation((math.cos(a) * 0.16, math.sin(a) * 0.16 - 0.16, 0.16 + (k % 2) * 0.12)))
    g.append(mesh("sweet", bm, solid(c)))
icons["pantry"] = g

g = []  # market: a woven basket with candy
g.append(lathe([(0.0, 0.0), (0.26, 0.0), (0.36, 0.3), (0.38, 0.34), (0.0, 0.34)], 10,
               lambda f: srgb("#c98d4e", 0.9 + (0.15 if int(f.center.z * 20) % 2 else 0)), "basket"))
bm = bmesh.new()
bmesh.ops.create_circle(bm, segments=12, radius=0.3)
for v in bm.verts:
    v.co = Vector((v.co.x, 0, abs(v.co.y) * 1.3 + 0.32)) if v.co.y > 0 else Vector((v.co.x, 0, 0.32))
res = bmesh.ops.extrude_edge_only(bm, edges=bm.edges[:])
bmesh.ops.translate(bm, vec=Vector((0, 0.06, 0)), verts=[e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)])
g.append(mesh("handle", bm, solid("#a8723f")))
place(g, "disc1", (-0.1, 0.0, 0.44), rot=(0, 0, math.radians(30)), scale=1.2)
place(g, "gum", (0.12, -0.02, 0.32), tint="#ff2a3d", scale=1.2)
place(g, "gum", (0.02, -0.14, 0.32), tint="#ffd400", scale=1.1)
icons["market"] = g

g = []  # stall: a little booth with a striped awning
g.append(mesh("counter", box(0.9, 0.5, 0.42, (0, 0, 0.21), 0.03), two_tone("#e9d9bf", "#cbb592")))
for x in (-0.42, 0.42):
    g.append(mesh("post", box(0.05, 0.05, 0.62, (x, 0.2, 0.72)), solid("#f7f0e3")))
for k in range(6):
    x = -0.5 + k * 0.2 + 0.1
    bm = box(0.2, 0.62, 0.05, (x, -0.02, 1.06))
    for v in bm.verts:
        v.co.z -= (v.co.y + 0.31) * 0.28
    g.append(mesh("stripe", bm, solid("#c8364f" if k % 2 == 0 else "#fbf6ee")))
place(g, "disc2", (-0.18, -0.12, 0.42), rot=(0, 0, math.radians(30)), scale=1.1)
place(g, "gum", (0.18, -0.1, 0.42), tint="#39d12f", scale=1.1)
icons["stall"] = g

g = []  # grow boost: a round glass bottle of purple tonic with a cork and a little label
g.append(lathe([(0.0, 0.0), (0.26, 0.0), (0.33, 0.12), (0.34, 0.3), (0.26, 0.46), (0.1, 0.54), (0.09, 0.7), (0.0, 0.7)], 12,
               lambda f: srgb("#9b6ee6") if f.center.z < 0.42 else srgb("#d9ccf5"), "bottle"))
g.append(lathe([(0.0, 0.68), (0.085, 0.68), (0.09, 0.84), (0.0, 0.86)], 8, solid("#c98d4e"), "cork"))
bm = box(0.3, 0.04, 0.16, (0, -0.33, 0.22), 0.01)
for v in bm.verts:
    v.co.y += v.co.x * v.co.x * 1.2
g.append(mesh("label", bm, solid("#fbf6ee")))
icons["boost"] = g

g = []  # town: a little farmhouse with a red roof, a door and a window, and a lollipop by the door
g.append(mesh("walls", box(0.8, 0.6, 0.5, (0, 0, 0.25), 0.02), two_tone("#f7f0e3", "#e2d7c3")))
bm = bmesh.new()
v = [bm.verts.new(p) for p in [(-0.48, -0.36, 0.48), (0.48, -0.36, 0.48), (0.48, 0.36, 0.48), (-0.48, 0.36, 0.48), (-0.48, 0, 0.84), (0.48, 0, 0.84)]]
for f in [(v[0], v[1], v[5], v[4]), (v[2], v[3], v[4], v[5]), (v[1], v[2], v[5]), (v[3], v[0], v[4]), (v[0], v[3], v[2], v[1])]:
    bm.faces.new(f)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
g.append(mesh("roof", bm, lambda f: srgb("#c8364f") if f.normal.z > 0.2 else srgb("#a52740")))
g.append(mesh("door", box(0.18, 0.03, 0.3, (0.12, -0.31, 0.15)), solid("#8a5a2b")))
g.append(mesh("window", box(0.2, 0.03, 0.16, (-0.2, -0.31, 0.3)), solid("#9fd3f0")))
g.append(mesh("chimney", box(0.1, 0.1, 0.2, (0.24, 0.12, 0.82)), solid("#a52740")))
place(g, "stick", (0.42, -0.4, 0), scale=(1, 0.45, 1))
place(g, "disc1", (0.42, -0.4, 0.5), rot=(0, 0, math.radians(30)), scale=0.9)
icons["town"] = g


g = []  # rush: a red stopwatch with a gold button and a white face
g.append(lathe([(0.0, 0.0), (0.36, 0.0), (0.4, 0.06), (0.4, 0.14), (0.36, 0.2), (0.0, 0.2)], 24, two_tone("#e8473b", "#a82a20"), "watch", at=(0, 0, 0)))
for o in g[-1:]:
    o.rotation_euler = (math.pi / 2, 0, 0)
    o.location = (0, 0.1, 0.42)
face = lathe([(0.0, 0.0), (0.31, 0.0), (0.31, 0.02), (0.0, 0.02)], 24, solid("#fffdf6"), "face")
face.rotation_euler = (math.pi / 2, 0, 0)
face.location = (0, -0.11, 0.42)
g.append(face)
g.append(mesh("hand", box(0.035, 0.02, 0.22, (0.0, -0.135, 0.5)), solid("#5a3415")))
h2 = mesh("hand2", box(0.035, 0.02, 0.15, (0.0, -0.135, 0.42)), solid("#e8473b"))
h2.rotation_euler = (0, math.radians(-60), 0)
h2.location = (0.06, 0, 0.03)
g.append(h2)
g.append(mesh("crown", box(0.1, 0.1, 0.1, (0, 0, 0.86), 0.02), solid("#ffc83a")))
g.append(mesh("knob", box(0.2, 0.12, 0.07, (0, 0, 0.94), 0.03), solid("#ffc83a")))
icons["rush"] = g

g = []  # bell: a golden shop bell with a little clapper
g.append(lathe([(0.0, 0.08), (0.4, 0.08), (0.38, 0.14), (0.3, 0.24), (0.26, 0.4), (0.24, 0.56), (0.18, 0.66), (0.08, 0.7), (0.0, 0.71)], 20,
               lambda f: srgb("#ffc83a") if f.normal.z > -0.2 else srgb("#e0a21c"), "bell"))
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.09, matrix=Matrix.Translation((0, 0, 0.05)))
g.append(mesh("clapper", bm, solid("#c98d1a")))
g.append(lathe([(0.0, 0.7), (0.06, 0.7), (0.06, 0.8), (0.0, 0.82)], 10, solid("#e0a21c"), "top"))
icons["bell"] = g

# ---------------------------------------------------------------- render each group alone
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.95, 0.93, 0.9, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.0
sun.rotation_euler = (math.radians(40), math.radians(-15), math.radians(-35))
scene.collection.objects.link(sun)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.engine = "BLENDER_EEVEE"
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = -0.35  # keep white candy stripes off pure white, so they read on cream
scene.render.resolution_x = scene.render.resolution_y = 128
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 90

everything = [o for grp in icons.values() for o in grp]
yaw, pitch = math.radians(-60), math.radians(24)
d = Vector((math.cos(pitch) * math.cos(yaw), math.cos(pitch) * math.sin(yaw), math.sin(pitch)))
rot = (-d).to_track_quat("-Z", "Y")
right = rot @ Vector((1, 0, 0))
up = rot @ Vector((0, 1, 0))

for name, grp in icons.items():
    for o in everything:
        o.hide_render = o not in grp
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in grp for c in o.bound_box]
    xs = [p.dot(right) for p in pts]
    ys = [p.dot(up) for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    size = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.12
    centre = sum(pts, Vector()) / len(pts)
    depth = centre.dot(d)
    cam.location = right * cx + up * cy + d * (depth + 10)
    cam.rotation_euler = rot.to_euler()
    cam.data.ortho_scale = size
    scene.render.filepath = os.path.join(OUT, f"{name}.webp")
    bpy.ops.render.render(write_still=True)

# Contact sheet for review: every icon in a row.
for o in everything:
    o.hide_render = False
for k, (name, grp) in enumerate(icons.items()):
    off = right * ((k % 7) * 1.3) - up * ((k // 7) * 1.3)
    for o in grp:
        o.location += off
bpy.context.view_layer.update()
pts = [o.matrix_world @ Vector(c) for o in everything for c in o.bound_box]
xs = [p.dot(right) for p in pts]
ys = [p.dot(up) for p in pts]
cam.location = right * (min(xs) + max(xs)) / 2 + up * (min(ys) + max(ys)) / 2 + d * 20
cam.data.ortho_scale = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.05
scene.render.resolution_x, scene.render.resolution_y = 1400, 420
scene.render.film_transparent = False
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = os.path.join(HERE, "renders", "icons.png")
bpy.ops.render.render(write_still=True)
