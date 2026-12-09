# Taffy Town low-poly models, built from code in Blender and exported as one small GLB.
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/lowpoly.py
# Writes tools/farm3d/public/models/candy.glb and tools/models/renders/lowpoly.png
#
# Every model uses one material and per-face colours (no textures), so the game can draw each
# kind of model for the whole farm in one go. Models painted white get their colour in the game.
import math
import os
import random

import bmesh
import bpy
from mathutils import Color, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
GLB = os.path.join(HERE, "..", "..", "src", "client", "farm", "field3d", "candy.glb")
PNG = os.path.join(HERE, "renders", "lowpoly.png")
os.makedirs(os.path.dirname(GLB), exist_ok=True)
os.makedirs(os.path.dirname(PNG), exist_ok=True)

random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# One material: base colour from the mesh's colour attribute.
MAT = bpy.data.materials.new("candy")
try:
    MAT.use_nodes = True
except Exception:
    pass
nt = MAT.node_tree
bsdf = nt.nodes["Principled BSDF"]
ca = nt.nodes.new("ShaderNodeVertexColor")
ca.layer_name = "Col"
nt.links.new(ca.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 0.8


def srgb(hexstr, k=1.0):
    h = hexstr.lstrip("#")
    return tuple(min(1.0, int(h[i : i + 2], 16) / 255 * k) for i in (0, 2, 4))


def make(name, bm, paint):
    """paint(face) -> sRGB colour for that face. Flat shaded, origin kept as built."""
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    col = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for poly in me.polygons:
        c = paint(poly)
        for li in poly.loop_indices:
            col.data[li].color_srgb = (*c, 1.0)
    me.color_attributes.active_color = col
    me.polygons.foreach_set("material_index", [0] * len(me.polygons))
    me.polygons.foreach_set("use_smooth", [False] * len(me.polygons))
    me.materials.append(MAT)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def jitter(k):
    return 1.0 + random.uniform(-k, k)


def shade(hexstr, k=0.06):
    return lambda f: srgb(hexstr, jitter(k))


# ---------- leaf: base at the origin, pointing +X, flat (thin in Z) ----------
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=6, v_segments=4, radius=1.0)
for v in bm.verts:
    x, y, z = v.co
    t = (x + 1) / 2  # 0 at the base, 1 at the tip
    w = math.sin(math.pi * min(1, t * 1.05)) * 0.42 + 0.02
    v.co = Vector((t, y * w, z * 0.07 + 0.05 * t * t))
make("leaf", bm, shade("#2fd35e", 0.1))

# ---------- lollipop stick: 1 tall, origin at the bottom ----------
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.022, radius2=0.022, depth=1.0, matrix=Matrix.Translation((0, 0, 0.5)))
make("stick", bm, shade("#fffaf0", 0.03))

# ---------- lollipop heads: a 10-sided disc facing -Y (the game's +Z), pinwheel faces ----------
for name, colour in [("disc0", "#ff3d8b"), ("disc1", "#14c4d6"), ("disc2", "#ffa114"), ("disc3", "#9b5cff")]:
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=True,
        segments=10,
        radius1=0.21,
        radius2=0.21,
        depth=0.075,
        matrix=Matrix.Rotation(math.pi / 2, 4, "X"),
    )
    bm.faces.ensure_lookup_table()

    def paint(f, colour=colour):
        n = f.normal
        if abs(n.y) < 0.5:  # rim
            return srgb(colour, 0.85)
        c = f.center
        a = math.atan2(c.z, c.x) % (2 * math.pi)
        return srgb(colour) if int(a / (2 * math.pi) * 10) % 2 == 0 else srgb("#fffaf2")

    make(name, bm, paint)

# ---------- gumdrop: faceted dome, painted white (coloured in the game) ----------
bm = bmesh.new()
rings, segs, R, H = 4, 7, 0.13, 0.16
rows = []
for k in range(rings + 1):
    t = k / rings
    rad = R * (1 - t**2.2) ** 0.55 * (1 - 0.12 * t) if k < rings else 0.0
    if k == rings:
        rows.append([bm.verts.new((0, 0, H))])
        break
    rows.append([bm.verts.new((rad * math.cos(2 * math.pi * s / segs + k * 0.3), rad * math.sin(2 * math.pi * s / segs + k * 0.3), H * t)) for s in range(segs)])
for k in range(rings - 1):
    for s in range(segs):
        bm.faces.new((rows[k][s], rows[k][(s + 1) % segs], rows[k + 1][(s + 1) % segs], rows[k + 1][s]))
top = rows[rings][0]
for s in range(segs):
    bm.faces.new((rows[rings - 1][s], rows[rings - 1][(s + 1) % segs], top))
bm.faces.new(list(reversed(rows[0])))
bmesh.ops.triangulate(bm, faces=bm.faces[:])
make("gum", bm, lambda f: srgb("#ffffff", jitter(0.05) * (0.92 if f.normal.z < -0.5 else 1)))

# ---------- crumb: a lumpy little rock, radius 1, white ----------
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
for v in bm.verts:
    v.co *= random.uniform(0.75, 1.1)
    v.co.z *= 0.7
make("crumb", bm, lambda f: srgb("#ffffff", jitter(0.08)))

# ---------- grass tuft: three blades, darker at the base, white-green (tinted in the game) ----------
bm = bmesh.new()
for k in range(3):
    m = Matrix.Rotation(k * 2.1, 4, "Z") @ Matrix.Rotation((k - 1) * 0.35, 4, "Y") @ Matrix.Translation((0, 0, 0.14))
    bmesh.ops.create_cone(bm, cap_ends=False, segments=3, radius1=0.04, radius2=0.0, depth=0.28, matrix=m)
make("tuft", bm, lambda f: srgb("#ffffff", 0.78 + f.center.z * 1.2))

# ---------- lock sign: post, board, padlock; its face looks along -Y (the game's +Z) ----------
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.045, radius2=0.04, depth=0.62, matrix=Matrix.Translation((0, 0, 0.31)))
for f in bm.faces:
    f.material_index = 1  # post
r = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0, 0, 0.68)) @ Matrix.Diagonal((0.56, 0.07, 0.4, 1)))
for f in {f for v in r["verts"] for f in v.link_faces}:
    f.material_index = 2  # board
r = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((0, -0.07, 0.64)) @ Matrix.Diagonal((0.22, 0.09, 0.17, 1)))
for f in {f for v in r["verts"] for f in v.link_faces}:
    f.material_index = 3  # padlock
# shackle: a half ring of 5 segments
ring = []
for i in range(6):
    a = math.pi * i / 5
    c = Vector((0.062 * math.cos(a), -0.07, 0.725 + 0.062 * math.sin(a)))
    ring.append([bm.verts.new(c + Vector((math.cos(a) * math.cos(b), math.sin(b), math.sin(a) * math.cos(b))) * 0.02) for b in (0, math.pi / 2, math.pi, 3 * math.pi / 2)])
for i in range(5):
    for j in range(4):
        bm.faces.new((ring[i][j], ring[i][(j + 1) % 4], ring[i + 1][(j + 1) % 4], ring[i + 1][j])).material_index = 3


def sign_paint(f):
    if f.material_index == 1:
        return srgb("#c98a4b", jitter(0.06))
    if f.material_index == 2:
        return srgb("#fff4e0", jitter(0.03))
    return srgb("#ffc531", jitter(0.08))


make("sign", bm, sign_paint)

# ---------- helpers for the other candies ----------
def tag(faces, k):
    for f in faces:
        f.material_index = k


def made(r):
    """The faces an op just made, from the vertices it returned."""
    return {f for v in r["verts"] for f in v.link_faces}


def tube(bm, path, radius, sides, twist=0.0, star=0.0):
    """Rings along a path, joined into a tube. Returns faces per segment (for stripes)."""
    rings = []
    for k, c in enumerate(path):
        c = Vector(c)
        nxt = Vector(path[min(k + 1, len(path) - 1)])
        prv = Vector(path[max(k - 1, 0)])
        t = (nxt - prv).normalized()
        a = t.orthogonal().normalized()
        b = t.cross(a).normalized()
        ring = []
        for s in range(sides):
            ang = 2 * math.pi * s / sides + twist * k
            r = radius * (1 + (star if s % 2 else 0))
            ring.append(bm.verts.new(c + (a * math.cos(ang) + b * math.sin(ang)) * r))
        rings.append(ring)
    segs = []
    for k in range(len(rings) - 1):
        row = []
        for s in range(sides):
            row.append(bm.faces.new((rings[k][s], rings[k][(s + 1) % sides], rings[k + 1][(s + 1) % sides], rings[k + 1][s])))
        segs.append(row)
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return segs


def painter(table):
    first = next(iter(table.values()))
    return lambda f: srgb(table.get(f.material_index, first), jitter(0.05))


# ---------- candy cane: a striped hook, 0.5 tall ----------
bm = bmesh.new()
path = [(0, 0, z) for z in (0.0, 0.08, 0.16, 0.24, 0.32, 0.4)]
for k in range(1, 8):
    a = math.pi * k / 7
    path.append((0.09 - 0.09 * math.cos(a), 0, 0.4 + 0.09 * math.sin(a)))
path.append((0.18, 0, 0.36))
segs = tube(bm, path, 0.03, 6)
for k, row in enumerate(segs):
    tag(row, k % 2)
make("cane", bm, painter({0: "#e8263c", 1: "#fff8f2"}))

# ---------- jelly bean: a little bent capsule, white (tinted in the game) ----------
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=7, v_segments=5, radius=1.0)
for v in bm.verts:
    x, y, z = v.co
    v.co = Vector((x * 0.075, y * 0.045, z * 0.045 - (x * x) * 0.02))
make("bean", bm, lambda f: srgb("#ffffff", jitter(0.06)))

# ---------- cotton candy: paper cone with a pink-blue puff, origin at the bottom ----------
bm = bmesh.new()
tag(made(bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.012, radius2=0.05, depth=0.3, matrix=Matrix.Translation((0, 0, 0.15)))), 1)
for (cx, cy, cz, r) in [(0, 0, 0.42, 0.14), (0.08, 0.03, 0.38, 0.09), (-0.07, -0.04, 0.39, 0.09), (0.0, 0.07, 0.48, 0.08)]:
    for f in made(bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r, matrix=Matrix.Translation((cx, cy, cz)))):
        f.material_index = 2 if random.random() < 0.35 else 3
make("cotton", bm, painter({1: "#fff3dc", 2: "#8fd3ff", 3: "#ff9fd2"}))

# ---------- chocolate kiss: a faceted drop with a curled tip ----------
bm = bmesh.new()
segs_n = 8
rows = []
for k, (rad, z) in enumerate([(0.085, 0.0), (0.08, 0.035), (0.055, 0.08), (0.025, 0.12)]):
    rows.append([bm.verts.new((rad * math.cos(2 * math.pi * s / segs_n), rad * math.sin(2 * math.pi * s / segs_n), z)) for s in range(segs_n)])
tip = bm.verts.new((0.015, 0, 0.16))
for k in range(len(rows) - 1):
    for s in range(segs_n):
        bm.faces.new((rows[k][s], rows[k][(s + 1) % segs_n], rows[k + 1][(s + 1) % segs_n], rows[k + 1][s]))
for s in range(segs_n):
    bm.faces.new((rows[-1][s], rows[-1][(s + 1) % segs_n], tip))
bm.faces.new(list(reversed(rows[0])))
make("kiss", bm, lambda f: srgb("#6b3a1e", 0.85 + max(0, f.normal.z) * 0.4 + random.uniform(-0.04, 0.04)))

# ---------- marshmallow: a soft 7-sided puck, white (tinted in the game) ----------
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=0.065, radius2=0.06, depth=0.075, matrix=Matrix.Translation((0, 0, 0.0375)))
make("marsh", bm, lambda f: srgb("#ffffff", 0.97 + max(0, f.normal.z) * 0.03 - random.uniform(0, 0.05)))

# ---------- licorice: a twisted rope, gently curved, white (tinted in the game) ----------
bm = bmesh.new()
path = [(0.02 * math.sin(k * 0.6), 0, 0.06 * k) for k in range(8)]
tube(bm, path, 0.022, 6, twist=0.5, star=0.35)
make("licorice", bm, lambda f: srgb("#ffffff", jitter(0.1)))

# ---------- rock candy: crystals on a stick ----------
bm = bmesh.new()
tag(made(bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.012, radius2=0.012, depth=0.5, matrix=Matrix.Translation((0, 0, 0.25)))), 1)
for k in range(14):
    a = random.uniform(0, 2 * math.pi)
    z = random.uniform(0.22, 0.5)
    tilt = random.uniform(0.3, 1.2)
    m = Matrix.Translation((0, 0, z)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(tilt, 4, "Y") @ Matrix.Translation((0, 0, 0.04))
    tag(made(bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.028, radius2=0.0, depth=random.uniform(0.07, 0.11), matrix=m)), 2 if k % 2 else 3)
make("rock", bm, painter({1: "#e6c08a", 2: "#7fe3e0", 3: "#c9a8ff"}))

# ---------- caramel apple: red apple, caramel on top, a stick ----------
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.12, matrix=Matrix.Translation((0, 0, 0.11)) @ Matrix.Diagonal((1, 1, 0.9, 1)))
for f in bm.faces:
    f.material_index = 1 if f.calc_center_median().z > 0.11 + random.uniform(-0.02, 0.03) else 2
tag(made(bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.012, radius2=0.012, depth=0.18, matrix=Matrix.Translation((0, 0, 0.27)))), 3)
make("apple", bm, painter({1: "#d98a2b", 2: "#e2283a", 3: "#e6c08a"}))

# ---------- pine tree: two stacked faceted cones on a trunk, about 1.6 tall, origin at the ground ----------
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.09, radius2=0.07, depth=0.36, matrix=Matrix.Translation((0, 0, 0.18)))
tag(bm.faces[:], 1)
r1 = bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=0.62, radius2=0.0, depth=0.85, matrix=Matrix.Translation((0, 0, 0.72)))
tag(made(r1), 2)
r2 = bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=0.45, radius2=0.0, depth=0.7, matrix=Matrix.Translation((0, 0, 1.18)))
tag(made(r2), 3)
make("tree", bm, painter({1: "#7a4e2d", 2: "#2f9e45", 3: "#38b04f"}))

# ---------- export ----------
bpy.ops.object.select_all(action="SELECT")
kw = dict(filepath=GLB, export_format="GLB", use_selection=True, export_apply=True, export_yup=True, export_texcoords=False, export_normals=False)
try:
    bpy.ops.export_scene.gltf(**kw, export_vertex_color="ACTIVE")
except TypeError:
    bpy.ops.export_scene.gltf(**kw)
print("wrote", GLB, os.path.getsize(GLB), "bytes")

# ---------- preview: every model in a row ----------
for k, o in enumerate(sorted(scene.objects, key=lambda o: o.name)):
    o.location = ((k % 7) * 0.8, (k // 7) * 0.9, 0)
    if o.name in ("crumb",):
        o.scale = (0.12, 0.12, 0.12)
    if o.name in ("stick",):
        o.scale = (1, 1, 0.6)
    if o.name in ("gum",):
        o.scale = (2.2, 2.2, 2.2)
    if o.name in ("leaf",):
        o.scale = (0.4, 0.4, 0.4)
world = bpy.data.worlds.new("w")
scene.world = world
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.55, 0.8, 1.0, 1)
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 4
sun.rotation_euler = (math.radians(45), 0, math.radians(-150))
scene.collection.objects.link(sun)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
cam.data.type = "ORTHO"
cam.data.ortho_scale = 6.2
tgt = Vector((2.4, 0.9, 0.3))
d = Vector((-0.6, -1, 0.75)).normalized()
cam.location = tgt + d * 10
cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x, scene.render.resolution_y = 1200, 800
scene.render.filepath = PNG
scene.view_settings.view_transform = "Standard"
bpy.ops.render.render(write_still=True)
print("wrote", PNG)
