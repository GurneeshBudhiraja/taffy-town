# Taffy Town: the farm scene, built from code so it can be re-made and tuned.
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/farm.py -- [shot]
#   shot = farm (default) | close | both
# Writes tools/models/renders/<shot>.png and tools/models/farm.blend
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "renders")
os.makedirs(OUT, exist_ok=True)
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
SHOT = args[0] if args else "both"

random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- layout ----------
S = 2.3  # tile step
T = 2.1  # tile size
OPEN = {(0, 0), (1, 0), (0, 1), (1, 1)}
RING = [(i, j) for i in range(-1, 3) for j in range(-1, 3) if (i, j) not in OPEN]
YAW = math.radians(-135)  # camera sits to the south-west, looking north-east
CENTER = Vector((S * 0.5, S * 0.5, 0))


def tile_center(i, j):
    return Vector((i * S, j * S, 0))


# ---------- materials ----------
def principled(m):
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    return nt, nt.nodes.get("Principled BSDF")


def setin(node, name, val):
    if name in node.inputs:
        node.inputs[name].default_value = val


def mat(name, color, rough=0.5, coat=0.0, coat_rough=0.05, sss=0.0, metal=0.0, spec=0.5, sheen=0.0):
    m = bpy.data.materials.new(name)
    nt, p = principled(m)
    setin(p, "Base Color", (*color, 1))
    setin(p, "Roughness", rough)
    setin(p, "Metallic", metal)
    setin(p, "Coat Weight", coat)
    setin(p, "Coat Roughness", coat_rough)
    setin(p, "Subsurface Weight", sss)
    setin(p, "Subsurface Radius", Vector((0.3, 0.12, 0.08)))
    setin(p, "Subsurface Scale", 0.05)
    setin(p, "Specular IOR Level", spec)
    setin(p, "Sheen Weight", sheen)
    return m


def add_noise(m, c1, c2, scale=8.0, bump=0.3, bump_scale=None, detail=6.0, coords="Object"):
    """Colour variation between c1 and c2 plus a bump, all from one noise."""
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    setin(nz, "Scale", scale)
    setin(nz, "Detail", detail)
    setin(nz, "Roughness", 0.6)
    nt.links.new(tc.outputs[coords], nz.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*c1, 1)
    ramp.color_ramp.elements[1].color = (*c2, 1)
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[1].position = 0.7
    nt.links.new(nz.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    if bump:
        nz2 = nz
        if bump_scale:
            nz2 = nt.nodes.new("ShaderNodeTexNoise")
            setin(nz2, "Scale", bump_scale)
            setin(nz2, "Detail", 4.0)
            nt.links.new(tc.outputs[coords], nz2.inputs["Vector"])
        b = nt.nodes.new("ShaderNodeBump")
        setin(b, "Strength", bump)
        setin(b, "Distance", 0.02)
        nt.links.new(nz2.outputs["Fac"], b.inputs["Height"])
        nt.links.new(b.outputs["Normal"], p.inputs["Normal"])
    return m


def swirl_mat(name, c1, c2, turns=3.0, arms=2.0):
    """Hard-candy spiral in the object's XY plane (a lollipop's face)."""
    m = mat(name, c1, rough=0.18, coat=1.0, coat_rough=0.03, sss=0.25)
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    ang = nt.nodes.new("ShaderNodeMath")
    ang.operation = "ARCTAN2"
    nt.links.new(sep.outputs["Y"], ang.inputs[0])
    nt.links.new(sep.outputs["X"], ang.inputs[1])
    angn = nt.nodes.new("ShaderNodeMath")
    angn.operation = "MULTIPLY"
    angn.inputs[1].default_value = arms / (2 * math.pi)
    nt.links.new(ang.outputs[0], angn.inputs[0])
    ln = nt.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    nt.links.new(tc.outputs["Object"], ln.inputs[0])
    rr = nt.nodes.new("ShaderNodeMath")
    rr.operation = "MULTIPLY"
    rr.inputs[1].default_value = turns * 5.0
    nt.links.new(ln.outputs["Value"], rr.inputs[0])
    add = nt.nodes.new("ShaderNodeMath")
    add.operation = "ADD"
    nt.links.new(angn.outputs[0], add.inputs[0])
    nt.links.new(rr.outputs[0], add.inputs[1])
    fr = nt.nodes.new("ShaderNodeMath")
    fr.operation = "FRACT"
    nt.links.new(add.outputs[0], fr.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.interpolation = "EASE"
    cr.elements[0].position = 0.42
    cr.elements[0].color = (*c1, 1)
    cr.elements[1].position = 0.58
    cr.elements[1].color = (*c2, 1)
    nt.links.new(fr.outputs[0], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    return m


M = {}
M["soil"] = add_noise(mat("soil", (0.1, 0.045, 0.025), rough=0.92), (0.06, 0.026, 0.016), (0.17, 0.08, 0.045), scale=14, bump=0.6, bump_scale=60)
M["soil_dry"] = add_noise(mat("soil_dry", (0.25, 0.14, 0.08), rough=0.95), (0.2, 0.11, 0.06), (0.33, 0.19, 0.11), scale=14, bump=0.6, bump_scale=60)
M["crumb"] = add_noise(mat("crumb", (0.12, 0.055, 0.03), rough=0.85), (0.07, 0.03, 0.018), (0.2, 0.1, 0.055), scale=40, bump=0.4)
M["biscuit"] = add_noise(mat("biscuit", (0.75, 0.47, 0.22), rough=0.7, sheen=0.2), (0.62, 0.36, 0.15), (0.86, 0.6, 0.32), scale=9, bump=0.35, bump_scale=45)
M["sand"] = add_noise(mat("sand", (0.5, 0.33, 0.2), rough=0.9, spec=0.4), (0.4, 0.26, 0.15), (0.6, 0.42, 0.27), scale=6, bump=0.45, bump_scale=70)
M["meadow"] = add_noise(mat("meadow", (0.3, 0.62, 0.3), rough=0.85), (0.22, 0.5, 0.22), (0.4, 0.7, 0.34), scale=0.8, bump=0.2, bump_scale=30)
M["grass"] = mat("grass", (0.3, 0.66, 0.3), rough=0.45, sss=0.3, coat=0.3)
M["leaf"] = mat("leaf", (0.24, 0.66, 0.34), rough=0.3, sss=0.5, coat=0.6, coat_rough=0.1)
M["stick"] = mat("stick", (0.96, 0.94, 0.9), rough=0.6, sheen=0.3)
M["gold"] = mat("gold", (1.0, 0.72, 0.28), rough=0.28, metal=1.0)
M["sign"] = add_noise(mat("sign", (0.98, 0.9, 0.78), rough=0.6), (0.95, 0.86, 0.72), (1, 0.94, 0.86), scale=6, bump=0.15)
M["lolli"] = [
    swirl_mat("lolli_pink", (0.98, 0.32, 0.55), (1.0, 0.95, 0.95)),
    swirl_mat("lolli_teal", (0.15, 0.72, 0.75), (1.0, 0.97, 0.92)),
    swirl_mat("lolli_sun", (1.0, 0.62, 0.12), (1.0, 0.95, 0.85)),
]
M["gum"] = [
    add_noise(mat(f"gum{i}", c, rough=0.55, sss=0.7, spec=0.7), c, tuple(min(1, x * 1.25 + 0.05) for x in c), scale=300, bump=0.5, detail=2)
    for i, c in enumerate([(0.85, 0.08, 0.12), (1.0, 0.45, 0.05), (0.2, 0.62, 0.15), (0.5, 0.15, 0.62), (0.98, 0.78, 0.1)])
]


# ---------- mesh helpers ----------
def link(obj):
    scene.collection.objects.link(obj)
    return obj


def smooth(obj):
    me = obj.data
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return obj


def from_bm(name, bm, material):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    return link(bpy.data.objects.new(name, me))


def box(name, size, loc, material, bevel=0.05, segs=4, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    o = from_bm(name, bm, material)
    o.location = loc
    o.rotation_euler = rot
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = segs
        b.limit_method = "NONE"
    return smooth(o)


def cyl(name, r, h, loc, material, rot=(0, 0, 0), segs=24, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=h)
    o = from_bm(name, bm, material)
    o.location = loc
    o.rotation_euler = rot
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width = bevel
        b.segments = 3
        b.limit_method = "ANGLE"
    return smooth(o)


def ball(name, r, loc, material, scale=(1, 1, 1), rot=(0, 0, 0), sub=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    o = from_bm(name, bm, material)
    o.location = loc
    o.scale = scale
    o.rotation_euler = rot
    return smooth(o)


def dome(name, r, h, loc, material, rot=(0, 0, 0)):
    """A gumdrop: a squat rounded cone with a soft flat bottom."""
    bm = bmesh.new()
    rings, segs = 14, 32
    verts = []
    for k in range(rings + 1):
        t = k / rings
        z = h * t
        rad = r * (1 - t**2.2) ** 0.55 * (1 - 0.12 * t)
        ring = []
        for s in range(segs):
            a = 2 * math.pi * s / segs
            ring.append(bm.verts.new((rad * math.cos(a), rad * math.sin(a), z)))
        verts.append(ring)
    for k in range(rings):
        for s in range(segs):
            a, b2 = verts[k][s], verts[k][(s + 1) % segs]
            c, d = verts[k + 1][(s + 1) % segs], verts[k + 1][s]
            bm.faces.new((a, b2, c, d))
    bm.faces.new(list(reversed(verts[0])))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    o = from_bm(name, bm, material)
    o.location = loc
    o.rotation_euler = rot
    sub = o.modifiers.new("sub", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    return smooth(o)


def leaf(name, loc, length, width, yaw, tilt, material):
    """A soft jelly leaf: a flattened, slightly cupped ellipsoid."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=10, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        x = (x + 1) * 0.5 * length
        y = y * width * (1 - abs(v.co.x) ** 3 * 0.2)
        z = z * width * 0.18 + (x / length) ** 2 * 0.0 - (y / max(width, 1e-3)) ** 2 * width * 0.2
        v.co = Vector((x, y, z))
    o = from_bm(name, bm, material)
    o.location = loc
    o.rotation_euler = (0, -tilt, yaw)
    return smooth(o)


# ---------- ground ----------
def bed_height(x, y, rows=0.62):
    """Tilled rows running along x, with crumbly noise."""
    ridge = 0.045 * math.cos(2 * math.pi * y / rows)
    n = noise.noise(Vector((x * 3.1, y * 3.1, 0.3))) * 0.025 + noise.noise(Vector((x * 11, y * 11, 1.7))) * 0.008
    return ridge + n


def soil_bed(name, center, material, tilled=True):
    inner = T - 0.26
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=72, y_segments=72, size=inner / 2)
    for v in bm.verts:
        v.co.z = bed_height(v.co.x, v.co.y) if tilled else noise.noise(Vector((v.co.x * 3, v.co.y * 3, 4))) * 0.02
    o = from_bm(name, bm, material)
    o.location = center + Vector((0, 0, 0.26))
    smooth(o)
    # the bed body under the soil
    box(name + "_body", (inner, inner, 0.26), center + Vector((0, 0, 0.13)), material, bevel=0.0)
    # crumbs on top
    bm = bmesh.new()
    for _ in range(420):
        x = random.uniform(-inner / 2 + 0.04, inner / 2 - 0.04)
        y = random.uniform(-inner / 2 + 0.04, inner / 2 - 0.04)
        r = random.uniform(0.012, 0.034)
        z = (bed_height(x, y) if tilled else 0) + r * 0.4
        mtx = Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, random.uniform(0.7, 1.2), random.uniform(0.6, 0.9), 1))
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r, matrix=mtx)
    for v in bm.verts:
        v.co += Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1))) * 0.004
    c = from_bm(name + "_crumbs", bm, M["crumb"] if tilled else material)
    c.location = center + Vector((0, 0, 0.26))
    # biscuit border, four bars
    w, h, th = T, 0.34, 0.15
    for k, (dx, dy, sx, sy) in enumerate([(0, -1, w, th), (0, 1, w, th), (-1, 0, th, w - 2 * th + 0.02), (1, 0, th, w - 2 * th + 0.02)]):
        loc = center + Vector((dx * (w - th) / 2, dy * (w - th) / 2, h / 2))
        box(f"{name}_rim{k}", (sx, sy, h), loc, M["biscuit"], bevel=0.05)
    return o


def locked_tile(name, center, post=True):
    inner = T - 0.04
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=40, y_segments=40, size=inner / 2)
    for v in bm.verts:
        v.co.z = noise.noise(Vector((v.co.x * 2.2 + center.x, v.co.y * 2.2 + center.y, 9))) * 0.035
    o = from_bm(name, bm, M["sand"])
    o.location = center + Vector((0, 0, 0.07))
    smooth(o)
    box(name + "_body", (inner, inner, 0.07), center + Vector((0, 0, 0.035)), M["sand"], bevel=0.03, segs=2)
    # sugar-grass tufts and a few pebbles
    bm = bmesh.new()
    for _ in range(random.randint(4, 7)):
        tx, ty = random.uniform(-0.8, 0.8), random.uniform(-0.8, 0.8)
        if post and abs(tx) < 0.35 and abs(ty) < 0.35:
            continue
        for _ in range(random.randint(5, 9)):
            hgt = random.uniform(0.1, 0.22)
            mtx = (
                Matrix.Translation((tx + random.uniform(-0.06, 0.06), ty + random.uniform(-0.06, 0.06), hgt / 2))
                @ Matrix.Rotation(random.uniform(-0.35, 0.35), 4, "X")
                @ Matrix.Rotation(random.uniform(-0.35, 0.35), 4, "Y")
            )
            bmesh.ops.create_cone(bm, cap_ends=False, segments=5, radius1=0.018, radius2=0.0, depth=hgt, matrix=mtx)
    g = from_bm(name + "_grass", bm, M["grass"])
    g.location = center + Vector((0, 0, 0.08))
    if post:
        lock_post(name + "_lock", center + Vector((0, 0, 0.1)))


def lock_post(name, base):
    cyl(name + "_post", 0.035, 0.5, base + Vector((0, 0, 0.25)), M["biscuit"], segs=12)
    face = (math.radians(90), 0, YAW + math.radians(180) + math.radians(90))
    box(name + "_board", (0.42, 0.05, 0.3), base + Vector((0, 0, 0.6)), M["sign"], bevel=0.04, rot=(0, 0, YAW + math.pi / 2))
    # padlock on the board's face, toward the camera
    fwd = Vector((math.cos(YAW), math.sin(YAW), 0))
    p = base + Vector((0, 0, 0.57)) + fwd * 0.05
    box(name + "_lockbody", (0.15, 0.06, 0.12), p, M["gold"], bevel=0.025, rot=(0, 0, YAW + math.pi / 2))
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, segments=8, radius1=0.0, radius2=0.0, depth=0.0)
    bm.free()
    tor = bpy.data.meshes.new(name + "_shackle")
    bmt = bmesh.new()
    segs, ring = 20, 8
    R, rr = 0.045, 0.012
    vs = []
    for i in range(segs + 1):
        a = math.pi * i / segs
        c = Vector((R * math.cos(a), 0, R * math.sin(a)))
        rr_ = []
        for j in range(ring):
            b = 2 * math.pi * j / ring
            n = Vector((math.cos(a) * math.cos(b), math.sin(b), math.sin(a) * math.cos(b)))
            rr_.append(bmt.verts.new(c + n * rr))
        vs.append(rr_)
    for i in range(segs):
        for j in range(ring):
            bmt.faces.new((vs[i][j], vs[i][(j + 1) % ring], vs[i + 1][(j + 1) % ring], vs[i + 1][j]))
    bmt.to_mesh(tor)
    bmt.free()
    tor.materials.append(M["gold"])
    so = link(bpy.data.objects.new(name + "_shackle", tor))
    so.location = p + Vector((0, 0, 0.055))
    so.rotation_euler = (0, 0, YAW + math.pi / 2)
    smooth(so)


# ---------- plants ----------
def sprout(name, loc, s=1.0):
    cyl(name + "_stem", 0.012 * s, 0.12 * s, loc + Vector((0, 0, 0.06 * s)), M["leaf"], segs=8)
    a = random.uniform(0, math.pi)
    leaf(name + "_l1", loc + Vector((0, 0, 0.11 * s)), 0.13 * s, 0.055 * s, a, math.radians(25), M["leaf"])
    leaf(name + "_l2", loc + Vector((0, 0, 0.11 * s)), 0.13 * s, 0.055 * s, a + math.pi, math.radians(25), M["leaf"])


def lollipop(name, loc, g=1.0, colour=0):
    """g = growth 0..1: the stick rises and the candy swells."""
    h = 0.22 + 0.4 * g
    lean = (random.uniform(-0.08, 0.08), random.uniform(-0.08, 0.08))
    cyl(name + "_stick", 0.016, h, loc + Vector((0, 0, h / 2)), M["stick"], segs=10, rot=(*lean, 0))
    top = loc + Vector((math.sin(lean[1]) * h, -math.sin(lean[0]) * h, h))
    r = 0.06 + 0.15 * g
    cyl(name + "_candy", r, 0.06 + 0.02 * g, top + Vector((0, 0, r * 0.85)), M["lolli"][colour], rot=(math.radians(90), 0, YAW + math.pi / 2 + random.uniform(-0.3, 0.3)), segs=40, bevel=0.025)
    for k in range(2):
        a = random.uniform(0, 2 * math.pi) + k * math.pi
        leaf(f"{name}_l{k}", loc + Vector((0, 0, 0.02)), 0.17, 0.07, a, math.radians(-8), M["leaf"])


def gumdrop_plant(name, loc, g=1.0):
    for k in range(4):
        a = k * math.pi / 2 + random.uniform(-0.3, 0.3)
        leaf(f"{name}_l{k}", loc + Vector((0, 0, 0.02)), 0.2, 0.08, a, math.radians(-12), M["leaf"])
    for k in range(3):
        a = k * 2 * math.pi / 3 + random.uniform(-0.4, 0.4)
        d = 0.1
        r = 0.06 + 0.07 * g
        p = loc + Vector((math.cos(a) * d, math.sin(a) * d, 0.04))
        dome(f"{name}_g{k}", r, r * 1.25, p, random.choice(M["gum"]), rot=(random.uniform(-0.15, 0.15), random.uniform(-0.15, 0.15), 0))


def plants_in(center, fn, rows=3):
    step = 0.62
    for a in range(rows):
        for b in range(rows):
            x = (a - (rows - 1) / 2) * step + random.uniform(-0.03, 0.03)
            y = (b - (rows - 1) / 2) * step
            z = 0.26 + bed_height(x, y)
            fn(Vector((center.x + x, center.y + y, center.z + z)), a, b)


# ---------- build the farm ----------
ground = bpy.data.meshes.new("meadow")
bm = bmesh.new()
bmesh.ops.create_grid(bm, x_segments=4, y_segments=4, size=60)
bm.to_mesh(ground)
bm.free()
ground.materials.append(M["meadow"])
g = link(bpy.data.objects.new("meadow", ground))
g.location = CENTER + Vector((0, 0, -0.01))

# grass tufts in the meadow around the land
bm = bmesh.new()
for _ in range(1400):
    x, y = random.uniform(-9, 11.3), random.uniform(-9, 11.3)
    if -1.5 * S < x < 2.5 * S and -1.5 * S < y < 2.5 * S:
        continue
    for _ in range(4):
        hgt = random.uniform(0.12, 0.26)
        mtx = (
            Matrix.Translation((x + random.uniform(-0.07, 0.07), y + random.uniform(-0.07, 0.07), hgt / 2))
            @ Matrix.Rotation(random.uniform(-0.4, 0.4), 4, "X")
            @ Matrix.Rotation(random.uniform(-0.4, 0.4), 4, "Y")
        )
        bmesh.ops.create_cone(bm, cap_ends=False, segments=5, radius1=0.022, radius2=0.0, depth=hgt, matrix=mtx)
from_bm("meadow_grass", bm, M["grass"])

for i, j in RING:
    edge = (i in (0, 1)) or (j in (0, 1))  # touches an open patch along a side
    locked_tile(f"locked_{i}_{j}", tile_center(i, j), post=edge)

c00, c10, c01, c11 = tile_center(0, 0), tile_center(1, 0), tile_center(0, 1), tile_center(1, 1)
soil_bed("bed_ripe", c01, M["soil"])
soil_bed("bed_mid", c11, M["soil"])
soil_bed("bed_sprout", c00, M["soil"])
soil_bed("bed_empty", c10, M["soil_dry"])

plants_in(c01, lambda p, a, b: lollipop(f"lol_{a}{b}", p, 1.0, (a + b) % 3))
plants_in(c11, lambda p, a, b: gumdrop_plant(f"gum_{a}{b}", p, 0.75 + random.uniform(-0.1, 0.1)))
plants_in(c00, lambda p, a, b: sprout(f"spr_{a}{b}", p, 1.0 + random.uniform(-0.15, 0.15)))

# ---------- light, world, camera ----------
world = bpy.data.worlds.new("sky")
scene.world = world
try:
    world.use_nodes = True
except Exception:
    pass
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.78, 0.86, 1.0, 1)
bg.inputs["Strength"].default_value = 0.55

sun_data = bpy.data.lights.new("sun", "SUN")
sun_data.energy = 5.0
sun_data.angle = math.radians(6)
sun_data.color = (1.0, 0.95, 0.86)
sun = link(bpy.data.objects.new("sun", sun_data))
sun.rotation_euler = (math.radians(42), 0, math.radians(-160))

cam_data = bpy.data.cameras.new("cam")
cam_data.sensor_fit = "HORIZONTAL"
cam_data.sensor_width = 36
cam = link(bpy.data.objects.new("cam", cam_data))
scene.camera = cam


def aim(target, dist, pitch_deg, lens):
    cam_data.lens = lens
    pitch = math.radians(pitch_deg)
    d = Vector((math.cos(YAW) * math.cos(pitch), math.sin(YAW) * math.cos(pitch), math.sin(pitch)))
    cam.location = target + d * dist
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()


r = scene.render
r.resolution_x, r.resolution_y = 900, 1600
r.resolution_percentage = 100
r.image_settings.file_format = "PNG"
try:
    r.engine = "BLENDER_EEVEE"
    ee = scene.eevee
    for k, v in [("taa_render_samples", 64), ("use_raytracing", True), ("use_shadows", True), ("shadow_ray_count", 2), ("shadow_step_count", 8)]:
        if hasattr(ee, k):
            setattr(ee, k, v)
    if hasattr(ee, "ray_tracing_options"):
        ee.ray_tracing_options.resolution_scale = "1"
except Exception as e:
    print("eevee setup failed", e)
for k, v in [("view_transform", "AgX"), ("look", "AgX - Punchy")]:
    try:
        setattr(scene.view_settings, k, v)
    except Exception as e:
        print("view setting", k, e)

shots = {
    "farm": (CENTER + Vector((0, 0, 0.3)), 17, 50, 70),
    "close": (c01 + Vector((0.2, -0.2, 0.4)), 7.5, 40, 70),
}
for name, (tgt, dist, pitch, lens) in shots.items():
    if SHOT not in (name, "both"):
        continue
    aim(tgt, dist, pitch, lens)
    r.filepath = os.path.join(OUT, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print("wrote", r.filepath)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "farm.blend"))
