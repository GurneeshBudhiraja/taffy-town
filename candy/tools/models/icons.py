# Taffy Town UI icons, all 256x256 from the same three-quarter view with a transparent background.
# Candy icons (one per candy) are rendered from the game's own low-poly crop models, flat shaded, so
# they match the crops on the farm. Menu icons (seeds, pantry, stall, market, rush, bell, town,
# boost) are smooth, glossy toy models built below and lit with their own key, fill and rim lights,
# so they read at 36 px on a cream button.
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/icons.py
# Writes src/client/farm/img/icons/<name>.webp and tools/models/renders/icons.png
import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
lib = {"__name__": "lib", "__file__": os.path.join(HERE, "sprites.py")}
exec(open(os.path.join(HERE, "sprites.py")).read(), lib)  # builders only; resets the scene
scene = bpy.context.scene
srgb = lib["srgb"]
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


# ---------------------------------------------------------------- menu icons: smooth toy models
# Each is built facing -Y, about one unit tall, from rounded, subdivided parts in a few saturated
# colours, then stood on a root that turns it relative to the camera.
RED, GREEN, GOLD, ORANGE, BLUE, INK, CREAM = "#e8473b", "#5fcb45", "#ffc83a", "#e98a26", "#48a6ee", "#5a3415", "#fff8ea"
PURPLE, PINK, WHITE, STRAW = "#a557f2", "#ff6aa9", "#ffffff", "#f6b043"
CLOTH = "#f3f6ff"  # awning white, a touch cool so it parts from a cream button
SWEETS = ["#f2413a", "#ffcf24", "#4fcf3c", "#a557f2", "#35b3f5", "#ff8a1f", "#ff6aa9"]
menu = {}
_mats = {}


def lin(h, k=1.0):
    """sRGB hex to linear RGBA."""
    return (*[c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb(h, k)], 1.0)


def toy(h, rough=0.3, coat=0.35, glow=0.07):
    """Glossy toy plastic: a clear coat for highlights, and a little self colour so shade stays saturated."""
    key = (h, rough, coat, glow)
    if key not in _mats:
        m = bpy.data.materials.new("toy" + h)
        try:
            m.use_nodes = True
        except Exception:
            pass
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = lin(h)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.12
        b.inputs["Emission Color"].default_value = lin(h)
        b.inputs["Emission Strength"].default_value = glow
        _mats[key] = m
    return _mats[key]


def glass(h):
    """See-through glass for the front of the jar: clear in the middle, tinted toward the edges."""
    m = bpy.data.materials.new("glass")
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = lin(h)
    b.inputs["Roughness"].default_value = 0.08
    b.inputs["Emission Color"].default_value = lin(h)
    b.inputs["Emission Strength"].default_value = 0.6
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.35
    edge = nt.nodes.new("ShaderNodeMath")
    edge.operation = "POWER"
    edge.inputs[1].default_value = 2.6
    nt.links.new(lw.outputs["Facing"], edge.inputs[0])
    nt.links.new(edge.outputs[0], b.inputs["Alpha"])
    m.surface_render_method = "BLENDED"
    m.use_backface_culling = True
    return m


def part(g, name, bm, mats, sub=0, weighted=False, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Turn a bmesh into a smooth-shaded object in group g."""
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    for m in mats if isinstance(mats, (list, tuple)) else [mats]:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    if sub:
        mod = o.modifiers.new("sub", "SUBSURF")
        mod.levels = mod.render_levels = sub
    if weighted:
        o.modifiers.new("wn", "WEIGHTED_NORMAL")
    o.location, o.rotation_euler, o.scale = at, rot, scale
    g.append(o)
    return o


def lathe_bm(profile, segs=40, wave=None):
    """A solid of revolution from (radius, height) pairs, bottom to top; radius 0 closes to a point.
    wave(angle, radius, height) can scale the radius around the turn (ruffles, weave)."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
            continue
        ring = []
        for k in range(segs):
            a = k / segs * 2 * math.pi
            rr = r * (wave(a, r, z) if wave else 1.0)
            ring.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        for k in range(segs):
            k2 = (k + 1) % segs
            if len(a) == 1:
                bm.faces.new((a[0], b[k2], b[k]))
            elif len(b) == 1:
                bm.faces.new((a[k], a[k2], b[0]))
            else:
                bm.faces.new((a[k], a[k2], b[k2], b[k]))
    return bm


def lathe(g, profile, mats, name, segs=40, sub=2, wave=None, pick=None, **kw):
    bm = lathe_bm(profile, segs, wave)
    if pick:  # pick(face centre) -> material index
        for f in bm.faces:
            f.material_index = pick(f.calc_center_median())
    return part(g, name, bm, mats, sub=sub, **kw)


def puck(g, r, h, mats, name, rd=0.03, segs=48, **kw):
    """A cylinder standing on z=0 with rounded rims."""
    rd = min(rd, h / 2, r)
    prof = [(0, 0)]
    prof += [(r - rd + math.sin(t) * rd, rd - math.cos(t) * rd) for t in [k / 5 * math.pi / 2 for k in range(6)]]
    prof += [(r - rd + math.cos(t) * rd, h - rd + math.sin(t) * rd) for t in [k / 5 * math.pi / 2 for k in range(6)]]
    prof += [(0, h)]
    return lathe(g, prof, mats, name, segs=segs, sub=0, weighted=True, **kw)


def ball(g, r, at, mat, name="ball", scale=(1, 1, 1), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=r)
    return part(g, name, bm, mat, at=at, scale=scale, rot=rot)


def rbox(g, sx, sy, sz, at, rd, mat, name="box", **kw):
    """A box with rounded edges, centred at `at`."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((sx, sy, sz)), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(rd, sx / 2.01, sy / 2.01, sz / 2.01), segments=4, affect="EDGES", profile=0.5)
    return part(g, name, bm, mat, weighted=True, at=at, **kw)


def prism(g, pts, depth, mat, name, rd=0.015, **kw):
    """An outline of (x, z) points given a thickness along Y (centred on y=0), with softened edges."""
    bm = bmesh.new()
    front = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    back = [bm.verts.new((x, depth / 2, z)) for x, z in pts]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    n = len(pts)
    for k in range(n):
        bm.faces.new((front[k], back[k], back[(k + 1) % n], front[(k + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if rd:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=rd, segments=3, affect="EDGES", profile=0.5)
    return part(g, name, bm, mat, weighted=True, **kw)


def tube(g, pts, r, mat, name, cyclic=False, **kw):
    """A round tube through the given points (give plenty: it does not smooth the path)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 6
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts):
        p.co = (*co, 1.0)
    sp.use_cyclic_u = cyclic
    sp.use_smooth = True
    cu.materials.append(mat)
    o = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(o)
    for k, v in kw.items():
        setattr(o, {"at": "location", "rot": "rotation_euler", "scale": "scale"}[k], v)
    g.append(o)
    return o


def hoop(g, R, r, z, mat, name="hoop", squash=1.0, **kw):
    """A horizontal ring of tube radius r at height z."""
    pts = [(math.cos(a) * R, math.sin(a) * R * squash, z) for a in [k / 64 * 2 * math.pi for k in range(64)]]
    return tube(g, pts, r, mat, name, cyclic=True, **kw)


def leaf(g, length, width, mat, name="leaf", thick=0.3, bend=0.0, **kw):
    """A pointed leaf growing along +Z from the origin, flat toward -Y, curling by `bend`."""
    n = 10
    prof = [((width * 4 * t * (1 - t) * (1.2 - 0.4 * t)) if 0 < k < n else 0.0, t * length) for k in range(n + 1) for t in [k / n]]
    bm = lathe_bm(prof, 16)
    for v in bm.verts:
        v.co.y = v.co.y * thick - bend * (v.co.z / length) ** 2 * length
    return part(g, name, bm, mat, sub=1, **kw)


def leaf_on(g, profile, length, width, mat, at, lean, name="emblem", squash=1.0):
    """A puffy leaf laid on the front (-Y) of a lathe with this profile: its base at (x, z) = at, leaning `lean` radians."""
    n = 10
    prof = [((width * 4 * t * (1 - t) * (1.2 - 0.4 * t)) if 0 < k < n else 0.0, t * length) for k in range(n + 1) for t in [k / n]]
    bm = lathe_bm(prof, 16)

    def radius(z):
        for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
            if z0 <= z <= z1 and z1 > z0:
                return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
        return 0.0

    for v in bm.verts:
        x, t, z = v.co
        px = at[0] + x * math.cos(lean) + z * math.sin(lean)
        pz = at[1] - x * math.sin(lean) + z * math.cos(lean)
        R = radius(pz)
        v.co = (px, -math.sqrt(max(R * R - px * px, 0.0)) * squash + t * 0.3 + 0.005, pz)
    return part(g, name, bm, mat, sub=1)


def pinwheel(g, r, at, c1, c2, n=8, thick=0.1, twist=0.9, spin=0.0):
    """A round swirl lollipop head facing -Y, turned by `spin` about the upright."""
    t = thick / 2
    radii = [0.2, 0.4, 0.6, 0.8, 0.93]
    prof = [(0, -t)] + [(r * q, -t) for q in radii] + [(r, -t * 0.45), (r, t * 0.45)] + [(r * q, t) for q in reversed(radii)] + [(0, t)]
    bm = lathe_bm(prof, n * 6)
    for f in bm.faces:
        c = f.calc_center_median()
        f.material_index = int((math.atan2(c.y, c.x) % (2 * math.pi)) / (2 * math.pi) * n) % 2
    for v in bm.verts:
        a = twist * math.hypot(v.co.x, v.co.y) / r
        v.co.x, v.co.y = v.co.x * math.cos(a) - v.co.y * math.sin(a), v.co.x * math.sin(a) + v.co.y * math.cos(a)
    return part(g, "pinwheel", bm, [toy(c1), toy(c2)], at=at, rot=(math.pi / 2, 0, spin))


def stand(name, g, turn=0.0, tilt=0.0, roll=0.0):
    """Finish a menu icon: turn it (degrees) away from facing the camera, lean it back and roll it."""
    root = bpy.data.objects.new(name, None)
    scene.collection.objects.link(root)
    root.rotation_euler = (math.radians(-tilt), math.radians(roll), math.radians(30 + turn))
    for o in g:
        o.parent = root
    icons[name] = menu[name] = g


# seeds: a plump golden sack tied with a red cord, a big green sprout growing out of it, candy seeds
g = []
sack = toy("#ffc247", rough=0.5, coat=0.2)
SACK = [(0, 0), (0.28, 0.0), (0.41, 0.07), (0.46, 0.25), (0.41, 0.42), (0.27, 0.54), (0.17, 0.6)]
lathe(g, SACK, sack, "sack", scale=(1, 0.86, 1))
lathe(g, [(0.15, 0.58), (0.19, 0.65), (0.27, 0.72), (0.28, 0.76), (0.2, 0.74), (0, 0.7)], sack, "ruffle", segs=42,
      wave=lambda a, r, z: 1 + 0.06 * math.sin(6 * a) * min(1.0, (z - 0.58) * 12), scale=(1, 0.86, 1))
hoop(g, 0.175, 0.042, 0.605, toy(RED), "cord", squash=0.86)
ball(g, 0.06, (0, -0.19, 0.605), toy(RED), "knot")
for sx in (-1, 1):
    ball(g, 0.065, (sx * 0.085, -0.2, 0.55), toy(RED), "tail", scale=(0.7, 0.6, 1.4), rot=(0, sx * -0.6, 0))
sprout = toy("#72e04c", glow=0.18)
tube(g, [(0, 0, 0.68), (0, 0, 0.95)], 0.045, sprout, "stem")
leaf(g, 0.5, 0.185, sprout, bend=0.2, at=(0, 0, 0.91), rot=(0, math.radians(-54), 0))
leaf(g, 0.42, 0.17, sprout, bend=0.2, at=(0, 0, 0.91), rot=(0, math.radians(48), 0))
leaf_on(g, SACK, 0.34, 0.12, toy(CREAM, glow=0.15), (-0.1, 0.12), math.radians(32), squash=0.86)
for x, y, c in [(-0.42, -0.24, SWEETS[0]), (-0.24, -0.4, SWEETS[4]), (0.4, -0.3, SWEETS[3])]:
    ball(g, 0.1, (x, y, 0.075), toy(c), "seed", scale=(1.2, 1, 0.85), rot=(0, 0, x * 3))
stand("seeds", g)

# pantry: a chunky glass jar with a red lid, full of mixed bright candy
g = []
jar = [(0, 0), (0.3, 0.0), (0.385, 0.04), (0.4, 0.12), (0.4, 0.5), (0.38, 0.6), (0.31, 0.68), (0.3, 0.74)]
back = lathe(g, [(r * 0.985, z + 0.004) for r, z in jar], toy("#aee0ff", rough=0.4, coat=0.0, glow=0.3), "jar back")
back.data.flip_normals()  # with back-face culling only the far, inner wall shows: the jar is hollow
back.data.materials[0].use_backface_culling = True
back.visible_shadow = False
random.seed(4)
k = 0
for z, n, rr in [(0.115, 6, 0.26), (0.115, 1, 0.0), (0.29, 6, 0.255), (0.29, 1, 0.0), (0.46, 5, 0.22), (0.5, 1, 0.0)]:
    for j in range(n):
        a = j / n * 2 * math.pi + z * 9
        ball(g, 0.118, (math.cos(a) * rr, math.sin(a) * rr, z + random.uniform(-0.015, 0.015)), toy(SWEETS[(k * 3) % 7]), "sweet")
        k += 1
front = lathe(g, jar, glass("#bfe6ff"), "jar glass")
front.visible_shadow = False
shine = toy(WHITE, glow=1.0)
tube(g, [(-0.3, -0.27, z) for z in (0.27, 0.5)], 0.016, shine, "shine")
ball(g, 0.018, (-0.3, -0.27, 0.2), shine, "shine dot")
hoop(g, 0.305, 0.03, 0.725, toy("#bfe6ff", glow=0.3), "rim")
puck(g, 0.345, 0.17, toy(RED), "lid", rd=0.045, at=(0, 0, 0.74))
stand("pantry", g)

# stall: a market tent, a bold red and white striped awning with a scalloped edge over a counter of candy
g = []
wood = toy(STRAW, rough=0.45, coat=0.3)
rbox(g, 0.9, 0.46, 0.4, (0, 0, 0.2), 0.05, wood, "counter")
rbox(g, 1.0, 0.56, 0.09, (0, 0, 0.445), 0.04, toy(CREAM), "counter top")
for k in range(3):
    rbox(g, 0.05, 0.02, 0.26, (-0.24 + k * 0.24, -0.23, 0.2), 0.008, toy(ORANGE), "plank line")
slope = math.atan2(0.2, 0.62)
for x in (-0.45, 0.45):
    tube(g, [(x, 0.22, 0.45), (x, 0.22, 1.24)], 0.034, toy(INK, glow=0.04), "post")
    tube(g, [(x, -0.22, 0.45), (x, -0.22, 1.1)], 0.034, toy(INK, glow=0.04), "post")
tab = [(-0.115, 0.04), (0.115, 0.04), (0.115, -0.05)] + [(math.cos(a) * 0.115, -0.05 + math.sin(a) * 0.115) for a in [-k / 10 * math.pi for k in range(1, 10)]] + [(-0.115, -0.05)]
for k in range(5):
    c = toy(RED if k % 2 == 0 else CLOTH, rough=0.4, coat=0.3)
    x = -0.46 + k * 0.23
    rbox(g, 0.235, 0.68, 0.08, (x, -0.04, 1.2), 0.03, c, "stripe", rot=(slope, 0, 0))
    prism(g, tab, 0.07, c, "scallop", rd=0.02, at=(x, -0.37, 1.07))
pinwheel(g, 0.17, (-0.22, -0.1, 0.76), PINK, WHITE)
tube(g, [(-0.22, -0.1, 0.48), (-0.22, -0.1, 0.62)], 0.024, toy(CREAM), "stick")
ball(g, 0.125, (0.08, -0.1, 0.61), toy(SWEETS[1]), "sweet")
ball(g, 0.125, (0.31, -0.06, 0.61), toy(SWEETS[2]), "sweet")
ball(g, 0.115, (0.2, -0.04, 0.8), toy(SWEETS[3]), "sweet")
stand("stall", g, turn=-14)

# market: a straw basket with a tall handle, heaped with bright candy
g = []
straw = toy(STRAW, rough=0.5, coat=0.2)
lathe(g, [(0, 0), (0.27, 0.0), (0.33, 0.03), (0.4, 0.2), (0.45, 0.4)], straw, "basket", segs=48,
      wave=lambda a, r, z: 1 + 0.025 * math.sin(16 * a) * (1 if z > 0.01 else 0))
for z, R in [(0.1, 0.375), (0.2, 0.41), (0.3, 0.435)]:
    hoop(g, R, 0.022, z, toy(ORANGE, rough=0.5, coat=0.2), "weave")
hoop(g, 0.455, 0.05, 0.4, toy("#ffc85e", rough=0.45, coat=0.3), "rim")
tube(g, [(math.cos(a) * 0.44, 0, 0.4 + math.sin(a) * 0.56) for a in [k / 40 * math.pi for k in range(41)]], 0.045, toy(ORANGE, rough=0.45, coat=0.3), "handle")
heap = [(0.26, 0.0, 0.46, 0), (0.13, 0.225, 0.46, 2), (-0.13, 0.225, 0.46, 4), (-0.26, 0.0, 0.46, 1), (-0.13, -0.225, 0.47, 3), (0.13, -0.225, 0.47, 5),
        (0.0, 0.0, 0.5, 6), (0.12, -0.07, 0.62, 1), (-0.12, -0.07, 0.62, 0), (0.0, 0.14, 0.62, 2), (0.0, -0.02, 0.74, 4)]
for x, y, z, c in heap:
    ball(g, 0.14, (x, y, z), toy(SWEETS[c]), "sweet")
pinwheel(g, 0.17, (-0.2, 0.02, 0.9), RED, WHITE, spin=math.radians(35))
tube(g, [(-0.2, 0.02, 0.6), (-0.2, 0.02, 0.76)], 0.022, toy(CREAM), "stick")
stand("market", g, turn=-35)

# rush: a red stopwatch, white face, one thick dark hand, and a lightning bolt across the corner
g = []
C = Vector((0, 0, 0.5))
flat = (math.pi / 2, 0, 0)
puck(g, 0.48, 0.2, toy(RED), "case", rd=0.07, at=C + Vector((0, 0.1, 0)), rot=flat, segs=64)
puck(g, 0.385, 0.03, toy(WHITE, rough=0.5, coat=0.2, glow=0.25), "face", rd=0.01, at=C + Vector((0, -0.095, 0)), rot=flat, segs=64)
for k in range(4):
    a = k / 4 * 2 * math.pi
    rbox(g, 0.065, 0.02, 0.12, C + Vector((math.sin(a) * 0.3, -0.13, math.cos(a) * 0.3)), 0.01, toy(INK, glow=0.05), "tick", rot=(0, a, 0))
hand = math.radians(40)
prism(g, [(-0.055, -0.07), (0.055, -0.07), (0.035, 0.26), (0, 0.31), (-0.035, 0.26)], 0.035, toy(INK, glow=0.05), "hand", rd=0.01, at=C + Vector((0, -0.145, 0)), rot=(0, hand, 0))
puck(g, 0.06, 0.04, toy(GOLD), "pin", rd=0.015, at=C + Vector((0, -0.13, 0)), rot=flat)
puck(g, 0.075, 0.12, toy(GOLD), "stem", rd=0.02, at=C + Vector((0, 0, 0.45)))
puck(g, 0.14, 0.1, toy(GOLD), "crown", rd=0.035, at=C + Vector((0, 0, 0.55)))
for s in (-1, 1):
    a = s * math.radians(42)
    puck(g, 0.07, 0.1, toy(GOLD), "button", rd=0.03, at=C + Vector((math.sin(a) * 0.46, 0, math.cos(a) * 0.46)), rot=(0, a, 0))
bolt = [(0.06, 0.5), (-0.2, -0.04), (-0.02, -0.04), (-0.1, -0.5), (0.22, 0.1), (0.03, 0.1), (0.2, 0.5)]
prism(g, [(x * 0.74, z * 0.74) for x, z in bolt], 0.08, toy(GOLD, glow=0.3), "bolt", rd=0.02, at=C + Vector((0.34, -0.2, -0.22)), rot=(0, math.radians(8), 0))
stand("rush", g, turn=-8, tilt=16, roll=-8)

# bell: a fat golden bell swinging mid ring, clapper showing, with a big red bow on top
g = []
gold = toy("#ffbf22", rough=0.22, coat=0.6)
deep = toy(ORANGE, rough=0.25, coat=0.6)
lathe(g, [(0, 0.14), (0.3, 0.13), (0.45, 0.1), (0.5, 0.12), (0.5, 0.16), (0.42, 0.22), (0.36, 0.34), (0.33, 0.5), (0.29, 0.64), (0.2, 0.75), (0.08, 0.8), (0, 0.81)], gold, "bell", segs=48)
hoop(g, 0.34, 0.03, 0.125, deep, "mouth")
hoop(g, 0.5, 0.032, 0.14, toy("#f7a51d", rough=0.22, coat=0.6), "lip")
ball(g, 0.12, (0.12, -0.02, 0.03), deep, "clapper")
puck(g, 0.07, 0.08, gold, "crown", rd=0.03, at=(0, 0, 0.79))
bow = toy(RED)
for s in (-1, 1):
    lathe(g, [(0, 0), (0.05, 0.03), (0.14, 0.17), (0.16, 0.27), (0.11, 0.35), (0, 0.37)], bow, "bow loop", segs=20, at=(0, -0.03, 0.9), rot=(0, s * math.radians(64), 0), scale=(1, 0.6, 1))
    leaf(g, 0.24, 0.08, bow, "bow tail", thick=0.5, at=(s * 0.03, -0.09, 0.9), rot=(math.radians(-18), s * math.radians(148), 0))
ball(g, 0.09, (0, -0.06, 0.9), bow, "bow knot")
stand("bell", g, tilt=12, roll=-16)

# town: a cosy farmhouse to visit, red roof, yellow walls, a round-topped door and a round window
g = []
wall = toy("#ffd45c", rough=0.45, coat=0.3)
rbox(g, 0.72, 0.6, 0.58, (0, 0, 0.3), 0.04, wall, "walls")
rbox(g, 0.86, 0.74, 0.09, (0, 0, 0.045), 0.04, toy(GREEN), "lawn")
prism(g, [(-0.52, 0.5), (0.52, 0.5), (0.52, 0.59), (0.06, 1.04), (-0.06, 1.04), (-0.52, 0.59)], 0.8, toy(RED), "roof", rd=0.04)
prism(g, [(-0.36, 0.5), (0.36, 0.5), (0, 0.86)], 0.62, wall, "gable", rd=0.0)
arch = [(-0.14, 0.0), (0.14, 0.0), (0.14, 0.2)] + [(math.cos(a) * 0.14, 0.2 + math.sin(a) * 0.14) for a in [k / 10 * math.pi for k in range(1, 10)]] + [(-0.14, 0.2)]
prism(g, [(x * 1.28, z * 1.14) for x, z in arch], 0.03, toy(CREAM), "door frame", rd=0.008, at=(0, -0.305, 0.09))
prism(g, arch, 0.05, toy(INK, rough=0.4), "door", rd=0.012, at=(0, -0.315, 0.09))
ball(g, 0.03, (0.07, -0.35, 0.24), toy(GOLD), "knob")
puck(g, 0.105, 0.04, toy(CREAM), "window frame", rd=0.012, at=(0, -0.385, 0.68), rot=flat)
puck(g, 0.072, 0.05, toy(BLUE), "window", rd=0.012, at=(0, -0.39, 0.68), rot=flat)
rbox(g, 0.04, 0.28, 0.28, (0.365, 0.02, 0.32), 0.012, toy(CREAM), "side frame")
rbox(g, 0.05, 0.2, 0.2, (0.37, 0.02, 0.32), 0.012, toy(BLUE), "side window")
rbox(g, 0.16, 0.16, 0.32, (0.28, 0.14, 0.9), 0.025, toy(ORANGE), "chimney")
rbox(g, 0.2, 0.2, 0.07, (0.28, 0.14, 1.06), 0.02, toy(CREAM), "chimney cap")
stand("town", g, turn=-28)

# boost: a round potion bottle of glowing purple grow tonic, a cork, a leaf and sparkles
g = []
tonic = toy("#a34dff", rough=0.15, coat=0.7, glow=0.35)
vial = toy("#dcc2ff", rough=0.12, coat=0.7, glow=0.25)
BOTTLE = [(0, 0), (0.2, 0.0), (0.34, 0.06), (0.43, 0.2), (0.44, 0.34), (0.37, 0.5), (0.22, 0.62), (0.13, 0.68), (0.12, 0.8)]
lathe(g, BOTTLE, [tonic, vial], "bottle",
      segs=48, pick=lambda c: 0 if c.z < 0.5 else 1)
hoop(g, 0.135, 0.035, 0.81, vial, "lip")
lathe(g, [(0, 0.8), (0.1, 0.8), (0.125, 0.96), (0.105, 1.0), (0, 1.0)], toy(STRAW, rough=0.6, coat=0.1), "cork", segs=24)
for x, z, r in [(0.26, 0.36, 0.045), (0.3, 0.22, 0.03), (0.16, 0.44, 0.025)]:
    ball(g, r, (x, -math.sqrt(0.44 ** 2 - x * x) + 0.05, z), toy("#e2c2ff", glow=0.6), "bubble")
leaf_on(g, BOTTLE, 0.36, 0.14, toy(GREEN, glow=0.25), (-0.12, 0.1), math.radians(30))
tube(g, [(-0.3, -0.21, z) for z in (0.52, 0.58)], 0.024, shine, "shine")
star = [(math.sin(a) * (0.17 if k % 2 == 0 else 0.055), math.cos(a) * (0.17 if k % 2 == 0 else 0.055)) for k in range(8) for a in [k / 8 * 2 * math.pi]]
prism(g, star, 0.05, toy(GOLD, glow=0.5), "sparkle", rd=0.012, at=(0.37, -0.2, 0.8))
prism(g, [(x * 0.5, z * 0.5) for x, z in star], 0.04, toy(GOLD, glow=0.5), "sparkle", rd=0.008, at=(-0.36, -0.2, 0.92))
stand("boost", g)

# lab: a glass flask of bubbling pink candy potion, a lollipop swirl dipped in it, bubbles popping out
g = []
FLASK = [(0, 0), (0.33, 0.0), (0.42, 0.03), (0.45, 0.1), (0.42, 0.2), (0.3, 0.42), (0.17, 0.6), (0.14, 0.66), (0.14, 0.8)]
inner = lathe(g, [(r * 0.97, z + 0.004) for r, z in FLASK], toy("#ffd6ec", rough=0.4, coat=0.0, glow=0.3), "flask back")
inner.data.flip_normals()
inner.data.materials[0].use_backface_culling = True
inner.visible_shadow = False
potion = toy("#ff4fa3", rough=0.15, coat=0.7, glow=0.45)
lathe(g, [(0, 0.02), (0.32, 0.02), (0.41, 0.05), (0.43, 0.1), (0.4, 0.2), (0.33, 0.33), (0, 0.33)], potion, "potion")
for x, y, z, r in [(0.12, -0.2, 0.36, 0.06), (-0.1, -0.15, 0.4, 0.045), (0.02, -0.05, 0.86, 0.07), (0.1, -0.05, 1.0, 0.05), (-0.04, -0.03, 1.1, 0.035)]:
    ball(g, r, (x, y, z), toy("#ff9ccd", glow=0.6), "bubble")
tube(g, [(-0.07, 0.02, 0.25), (-0.2, 0.02, 0.96)], 0.024, toy(CREAM), "stick")
pinwheel(g, 0.15, (-0.22, -0.02, 1.06), "#8a5cf6", WHITE, spin=math.radians(20))
front = lathe(g, FLASK, glass("#ffe3f1"), "flask glass")
front.visible_shadow = False
tube(g, [(-0.26, -0.29, z) for z in (0.1, 0.24)], 0.018, shine, "shine")
hoop(g, 0.15, 0.035, 0.8, toy("#ffe3f1", glow=0.3), "lip")
star = [(math.sin(a) * (0.16 if k % 2 == 0 else 0.05), math.cos(a) * (0.16 if k % 2 == 0 else 0.05)) for k in range(8) for a in [k / 8 * 2 * math.pi]]
prism(g, star, 0.05, toy(GOLD, glow=0.5), "sparkle", rd=0.012, at=(0.36, -0.2, 0.74))
stand("lab", g, turn=-10)

# vote: a plump candy heart, glossy red, with a gold star badge
g = []
red = toy("#ff4b5c", rough=0.2, coat=0.7, glow=0.08)
# a square turned 45 degrees for the point, and two round lobes on its upper sides
rbox(g, 0.46, 0.26, 0.46, (0, 0, 0.42), 0.08, red, "heart point", rot=(0, math.radians(45), 0))
for sx in (-1, 1):
    ball(g, 0.235, (sx * 0.163, 0, 0.583), red, "heart lobe", scale=(1, 0.56, 1))
tube(g, [(-0.2, -0.14, z) for z in (0.6, 0.7)], 0.026, shine, "shine")
prism(g, [(x * 1.2, z * 1.2) for x, z in star], 0.07, toy(GOLD, glow=0.4), "star", rd=0.015, at=(0.3, -0.18, 0.24))
stand("vote", g, turn=-12)

# hall: a gold trophy cup with a candy swirl on top
g = []
cup = toy("#ffbf22", rough=0.22, coat=0.6)
puck(g, 0.32, 0.1, toy(ORANGE, rough=0.25, coat=0.6), "base", rd=0.04)
lathe(g, [(0.08, 0.1), (0.07, 0.26), (0.06, 0.3)], cup, "stem", segs=32)
lathe(g, [(0, 0.28), (0.12, 0.3), (0.28, 0.4), (0.38, 0.6), (0.4, 0.76), (0.37, 0.78), (0, 0.72)], cup, "cup")
for s in (-1, 1):
    tube(g, [(s * (0.36 + 0.13 * math.sin(a)), 0, 0.5 + 0.15 * math.cos(a)) for a in [k / 12 * math.pi for k in range(13)]], 0.035, cup, "handle")
pinwheel(g, 0.2, (0, 0, 0.98), "#ff5c8a", WHITE)
tube(g, [(0, 0, 0.72), (0, 0, 0.8)], 0.024, toy(CREAM), "stick")
stand("hall", g, turn=-20)

# ---------------------------------------------------------------- lights, camera, render each group alone
world = bpy.data.worlds.new("w")
scene.world = world
try:
    world.use_nodes = True
except Exception:
    pass
sky = world.node_tree.nodes["Background"]
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.engine = "BLENDER_EEVEE"
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x = scene.render.resolution_y = SIZE = 256
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.eevee.taa_render_samples = 64
scene.eevee.use_raytracing = True  # soft contact shading where parts meet
scene.eevee.use_fast_gi = True

everything = [o for grp in icons.values() for o in grp]
yaw, pitch = math.radians(-60), math.radians(24)
d = Vector((math.cos(pitch) * math.cos(yaw), math.cos(pitch) * math.sin(yaw), math.sin(pitch)))
rot = (-d).to_track_quat("-Z", "Y")
right = rot @ Vector((1, 0, 0))
up = rot @ Vector((0, 1, 0))


def lamp(name, toward, energy, angle, colour=(1, 1, 1)):
    """A sun shining from the direction `toward`."""
    o = bpy.data.objects.new(name, bpy.data.lights.new(name, "SUN"))
    o.data.energy = energy
    o.data.angle = math.radians(angle)
    o.data.color = colour
    o.rotation_euler = Vector(toward).normalized().to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(o)
    return o


# Candy icons keep the farm's flat look: one sun, bright even sky.
candy_sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
candy_sun.data.energy = 3.0
candy_sun.rotation_euler = (math.radians(40), math.radians(-15), math.radians(-35))
scene.collection.objects.link(candy_sun)
# Menu icons: a soft key from the upper left, a warm fill from the lower right, a rim from behind.
studio = [
    lamp("key", d * 0.7 - right * 0.8 + up * 0.95, 4.0, 30),
    lamp("fill", d * 0.8 + right * 0.9 - up * 0.15, 0.4, 60, (1.0, 0.9, 0.8)),
    lamp("rim", -d * 0.8 + right * 0.6 + up * 0.7, 1.2, 20),
]


def frame_points(grp, exact):
    """World points to frame: the real surface for menu icons, bounding boxes for candy (as before)."""
    if not exact:
        return [o.matrix_world @ Vector(c) for o in grp for c in o.bound_box]
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in grp:
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        pts += [e.matrix_world @ v.co for v in me.vertices]
        e.to_mesh_clear()
    return pts


for name, grp in icons.items():
    toy_look = name in menu
    for o in everything:
        o.hide_render = o not in grp
    candy_sun.hide_render = toy_look
    for o in studio:
        o.hide_render = not toy_look
    sky.inputs["Color"].default_value = (1.0, 0.96, 0.9, 1) if toy_look else (0.95, 0.93, 0.9, 1)
    sky.inputs["Strength"].default_value = 0.3 if toy_look else 1.0
    # candy: keep white stripes off pure white, so they read on cream
    scene.view_settings.exposure = 0.0 if toy_look else -0.35
    scene.render.image_settings.quality = 88 if toy_look else 90
    bpy.context.view_layer.update()
    pts = frame_points(grp, toy_look)
    xs = [p.dot(right) for p in pts]
    ys = [p.dot(up) for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    extent = max(max(xs) - min(xs), max(ys) - min(ys))
    size = extent / 0.86 if toy_look else extent * 1.12  # menu icons fill 86% of the canvas
    centre = sum(pts, Vector()) / len(pts)
    depth = centre.dot(d)
    cam.location = right * cx + up * cy + d * (depth + 10)
    cam.rotation_euler = rot.to_euler()
    cam.data.ortho_scale = size
    scene.render.filepath = os.path.join(OUT, f"{name}.webp")
    bpy.ops.render.render(write_still=True)

# Contact sheet for review, on the cream of the buttons: the candy in a row, then the menu icons.
def pixels(name, size):
    img = bpy.data.images.load(os.path.join(OUT, f"{name}.webp"), check_existing=False)
    a = np.empty(SIZE * SIZE * 4, np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(SIZE, SIZE, 4)
    k = SIZE // size
    a[..., :3] *= a[..., 3:]
    a = a.reshape(size, k, size, k, 4).mean(axis=(1, 3))
    return a


candy = [n for n in icons if n not in menu]
W, H = 1280, 128 + -(-len(menu) // 4) * SIZE
sheet = np.empty((H, W, 3), np.float32)
sheet[:] = srgb("#fff1d8")
cells = [(n, 128, k * 128, 0) for k, n in enumerate(candy)] + [(n, SIZE, 128 + (k % 4) * 288, 128 + (k // 4) * SIZE) for k, n in enumerate(menu)]
for n, size, x, y in cells:
    a = pixels(n, size)
    y0 = H - y - size  # image rows run bottom to top
    sheet[y0 : y0 + size, x : x + size] = sheet[y0 : y0 + size, x : x + size] * (1 - a[..., 3:]) + a[..., :3]
    if n in menu:
        solid_px = np.argwhere(a[..., 3] > 0.5)
        span = (solid_px.max(axis=0) - solid_px.min(axis=0) + 1).max() / size
        print(f"{n}: fills {span:.0%}, {os.path.getsize(os.path.join(OUT, n + '.webp')) / 1024:.1f} KB")
out = bpy.data.images.new("sheet", W, H, alpha=False)
out.pixels.foreach_set(np.dstack([sheet, np.ones((H, W, 1), np.float32)]).ravel())
out.filepath_raw = os.path.join(HERE, "renders", "icons.png")
out.file_format = "PNG"
out.save()
