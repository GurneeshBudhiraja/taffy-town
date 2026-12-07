# Granny Taffy, the farm's old hand who shows new players around, as a round vinyl-toy mascot:
# a big head with a soft silver bun (pink scrunchie, lollipop hairpin), round raspberry glasses over
# glossy eyes, rosy cheeks, a lilac cardigan with a gold bow and a cream apron with a candy pocket,
# and mitten hands. Three poses with different silhouettes and faces: talk (one open hand, head
# tilted), point (arm out and up to screen right, eyes following), cheer (both arms up, eyes shut
# in happy arcs, big open smile). She is framed from the waist up and runs off the bottom edge, so
# she can stand behind a counter or rise from the bottom of the screen. Self-contained (it does not
# need sprites.py); rendered in Cycles on the CPU (about 20 s a pose) with a soft key, a fill and
# warm rim lights on a transparent background.
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/granny.py
# Writes src/client/farm/img/granny-<pose>.webp (960x1088, shown at 480x544 or smaller)
# and the review sheet tools/models/renders/granny.png (the three poses on cream)
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
# For a quick look while editing: GRANNY_OUT=<dir> writes everything there instead, and
# GRANNY_SCALE=0.5 renders at half size.
PREVIEW = os.environ.get("GRANNY_OUT")
OUT = PREVIEW or os.path.join(HERE, "..", "..", "src", "client", "farm", "img")
SHEET = os.path.join(PREVIEW or os.path.join(HERE, "renders"), "granny.png")
SCALE = float(os.environ.get("GRANNY_SCALE", "1"))
W, H = 960, 1088  # twice the 480x544 slot
SAMPLES = 64
QUALITY = 86

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ------------------------------------------------------------------ colours and materials
SKIN, SKIN_NOSE, BLUSH = "#ffd0ac", "#f7ab8c", "#ff7189"
HAIR, HAIR_LINE = "#e6e2f1", "#bdb3dd"
KNIT, KNIT_CUFF = "#b497f2", "#fff6e6"
APRON, PIPING, POCKET = "#fff3dc", "#ff7fa6", "#ffc4d6"
BOW = "#ffc233"
FRAME = "#d63d6c"
INK, BROW = "#3a2114", "#a59dc4"
MOUTH, TONGUE, TOOTH = "#7c2430", "#ff8296", "#fffaf2"
SCRUNCHIE, POP_A, POP_B = "#ff6f9c", "#ff5c8d", "#fff8f0"
COLLAR = "#fffaf0"
CANDY_A, CANDY_B = "#39c8b4", "#ffc233"


def lin(h):
    """Hex sRGB to the linear RGBA that shader inputs expect."""
    h = h.lstrip("#")

    def f(c):
        c = int(c, 16) / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (f(h[0:2]), f(h[2:4]), f(h[4:6]), 1.0)


_mats = {}


def new_mat(name):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    return m, m.node_tree, m.node_tree.nodes["Principled BSDF"]


def mat(colour, rough=0.4, coat=0.3, sss=0.0, emit=0.0):
    """A slightly glossy toy plastic in one colour."""
    key = (colour, rough, coat, sss, emit)
    if key in _mats:
        return _mats[key]
    m, nt, b = new_mat(colour)
    b.inputs["Base Color"].default_value = lin(colour)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.18
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (1.0, 0.45, 0.3)
        b.inputs["Subsurface Scale"].default_value = 0.06
    if emit:
        b.inputs["Emission Color"].default_value = lin(colour)
        b.inputs["Emission Strength"].default_value = emit
    _mats[key] = m
    return m


def skin_mat(cheeks):
    """Skin with a soft round blush painted around each cheek point (object space = rest pose)."""
    m, nt, b = new_mat("skin")
    b.inputs["Roughness"].default_value = 0.45
    b.inputs["Coat Weight"].default_value = 0.2
    b.inputs["Coat Roughness"].default_value = 0.25
    b.inputs["Subsurface Weight"].default_value = 0.35
    b.inputs["Subsurface Radius"].default_value = (1.0, 0.45, 0.3)
    b.inputs["Subsurface Scale"].default_value = 0.07
    co = nt.nodes.new("ShaderNodeTexCoord")
    amount = None
    for c in cheeks:
        d = nt.nodes.new("ShaderNodeVectorMath")
        d.operation = "DISTANCE"
        nt.links.new(co.outputs["Object"], d.inputs[0])
        d.inputs[1].default_value = tuple(c)
        r = nt.nodes.new("ShaderNodeMapRange")
        r.interpolation_type = "SMOOTHSTEP"
        r.inputs["From Min"].default_value = 0.05
        r.inputs["From Max"].default_value = 0.155
        r.inputs["To Min"].default_value = 0.8
        r.inputs["To Max"].default_value = 0.0
        nt.links.new(d.outputs["Value"], r.inputs["Value"])
        if amount is None:
            amount = r.outputs["Result"]
        else:
            mx = nt.nodes.new("ShaderNodeMath")
            mx.operation = "MAXIMUM"
            nt.links.new(amount, mx.inputs[0])
            nt.links.new(r.outputs["Result"], mx.inputs[1])
            amount = mx.outputs[0]
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    nt.links.new(amount, mix.inputs[0])
    mix.inputs[6].default_value = lin(SKIN)
    mix.inputs[7].default_value = lin(BLUSH)
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    return m


def swirl_mat(a, b_col, arms=4, twist=22.0):
    """A lollipop swirl in the object's XZ plane."""
    key = ("swirl", a, b_col, arms, twist)
    if key in _mats:
        return _mats[key]
    m, nt, b = new_mat("swirl")
    b.inputs["Roughness"].default_value = 0.25
    b.inputs["Coat Weight"].default_value = 0.6
    b.inputs["Coat Roughness"].default_value = 0.1
    co = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(co.outputs["Object"], sep.inputs[0])

    def math_node(op, x, y=None):
        n = nt.nodes.new("ShaderNodeMath")
        n.operation = op
        for i, v in enumerate((x, y)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]

    ang = math_node("ARCTAN2", sep.outputs["Z"], sep.outputs["X"])
    rad = math_node("SQRT", math_node("ADD", math_node("MULTIPLY", sep.outputs["X"], sep.outputs["X"]), math_node("MULTIPLY", sep.outputs["Z"], sep.outputs["Z"])))
    wave = math_node("SINE", math_node("ADD", math_node("MULTIPLY", ang, arms), math_node("MULTIPLY", rad, twist)))
    fac = math_node("GREATER_THAN", wave, 0.0)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    nt.links.new(fac, mix.inputs[0])
    mix.inputs[6].default_value = lin(a)
    mix.inputs[7].default_value = lin(b_col)
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    _mats[key] = m
    return m


# ------------------------------------------------------------------ mesh builders
def add_ball(bm, at, r, scale=(1, 1, 1), rot=None, segs=(32, 16)):
    m = Matrix.Translation(Vector(at)) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((*scale, 1))
    bmesh.ops.create_uvsphere(bm, u_segments=segs[0], v_segments=segs[1], radius=r, matrix=m)


def catmull(pts, vals, n, closed=False):
    """n points on a smooth curve through pts (and the values that go with them)."""
    m = len(pts)
    spans = m if closed else m - 1
    out_p, out_v = [], []
    for i in range(n):
        t = i / (n if closed else n - 1) * spans
        k = min(int(t), spans - 1)
        f = t - k

        def g(seq, j):
            return seq[j % m] if closed else seq[max(0, min(m - 1, j))]

        p0, p1, p2, p3 = g(pts, k - 1), g(pts, k), g(pts, k + 1), g(pts, k + 2)
        out_p.append(0.5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
        s = f * f * (3 - 2 * f)
        out_v.append(g(vals, k) * (1 - s) + g(vals, k + 1) * s)
    return out_p, out_v


def add_tube(bm, pts, r, segs=14, n=None, closed=False):
    """A round tube through pts; r is one radius or one per point. Open tubes get round ends."""
    pts = [Vector(p) for p in pts]
    rr = list(r) if isinstance(r, (list, tuple)) else [r] * len(pts)
    if n:
        pts, rr = catmull(pts, rr, n, closed)
    m = len(pts)
    tang = []
    for i in range(m):
        a = pts[(i - 1) % m] if closed else pts[max(i - 1, 0)]
        b = pts[(i + 1) % m] if closed else pts[min(i + 1, m - 1)]
        tang.append((b - a).normalized())
    nrm = tang[0].orthogonal().normalized()
    rings = []

    def ring(c, t, rad):
        nonlocal nrm
        nrm = (nrm - t * nrm.dot(t)).normalized()
        v = t.cross(nrm).normalized()
        return [bm.verts.new(c + (nrm * math.cos(k / segs * 2 * math.pi) + v * math.sin(k / segs * 2 * math.pi)) * rad) for k in range(segs)]

    cap = 4
    if not closed:
        for j in range(1, cap):
            a = j / cap * math.pi / 2
            rings.append(ring(pts[0] - tang[0] * rr[0] * math.cos(a), tang[0], rr[0] * math.sin(a)))
    for i in range(m):
        if i:
            nrm = tang[i - 1].rotation_difference(tang[i]) @ nrm
        rings.append(ring(pts[i], tang[i], rr[i]))
    if not closed:
        for j in range(1, cap):
            a = j / cap * math.pi / 2
            rings.append(ring(pts[-1] + tang[-1] * rr[-1] * math.sin(a), tang[-1], rr[-1] * math.cos(a)))
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b in pairs:
        for k in range(segs):
            bm.faces.new((a[k], a[(k + 1) % segs], b[(k + 1) % segs], b[k]))
    if not closed:
        for rg, tip, flip in ((rings[0], pts[0] - tang[0] * rr[0], True), (rings[-1], pts[-1] + tang[-1] * rr[-1], False)):
            pole = bm.verts.new(tip)
            for k in range(segs):
                bm.faces.new((rg[(k + 1) % segs], rg[k], pole) if flip else (rg[k], rg[(k + 1) % segs], pole))


def add_grid(bm, rows):
    """Quads between successive rows of points (a decal or a cloth panel)."""
    vs = [[bm.verts.new(p) for p in row] for row in rows]
    for a, b in zip(vs, vs[1:]):
        for k in range(len(a) - 1):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))


def put(coll, name, bm, material, parent=None, pivot=None, matrix=None, fuse=None, solid=0.0):
    """Turn a bmesh into a smooth-shaded object. `fuse` = (voxel, smoothing passes) melts the
    overlapping pieces into one sculpted form."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    if matrix is not None:
        o.matrix_basis = matrix
    if parent is not None:
        o.parent = parent
        if pivot is not None:
            o.matrix_parent_inverse = Matrix.Translation(-Vector(pivot))
    if solid:
        s = o.modifiers.new("solid", "SOLIDIFY")
        s.thickness = solid
        s.offset = 1.0
    if fuse:
        r = o.modifiers.new("fuse", "REMESH")
        r.mode = "VOXEL"
        r.voxel_size = fuse[0]
        r.use_smooth_shade = True
        s = o.modifiers.new("melt", "SMOOTH")
        s.factor = 0.5
        s.iterations = fuse[1]
    return o


def empty(coll, name, at=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    o.location = at
    coll.objects.link(o)
    if parent is not None:
        o.parent = parent
    return o


def roll(deg):
    return Matrix.Rotation(math.radians(deg), 4, "Y")


# ------------------------------------------------------------------ the body (camera looks from -Y)
DEPTH = 0.86  # the body is a little flatter front to back than it is wide
_ctrl = [(0.0, 0.0), (0.2, 0.0), (0.38, 0.04), (0.49, 0.13), (0.535, 0.26), (0.52, 0.36), (0.48, 0.46), (0.4, 0.6), (0.32, 0.71), (0.23, 0.81), (0.12, 0.88), (0.0, 0.9)]
PROFILE, _ = catmull([Vector((r, z, 0)) for r, z in _ctrl], [0] * len(_ctrl), 44)


def body_r(z):
    for a, b in zip(PROFILE, PROFILE[1:]):
        if a.y <= z <= b.y and b.y > a.y:
            return a.x + (b.x - a.x) * (z - a.y) / (b.y - a.y)
    return 0.45


def on_body(deg, z, off=0.0):
    """A point on the body at an angle from straight ahead (deg > 0 is screen right)."""
    r = body_r(z) + off
    a = math.radians(deg)
    return Vector((math.sin(a) * r, -math.cos(a) * r * DEPTH, z))


def body(coll, root):
    knit = mat(KNIT, 0.5, 0.15)
    bm = bmesh.new()
    segs = 56
    rings = []
    for p in PROFILE[1:-1]:
        rings.append([bm.verts.new((math.cos(k / segs * 2 * math.pi) * p.x, math.sin(k / segs * 2 * math.pi) * p.x * DEPTH, p.y)) for k in range(segs)])
    for a, b in zip(rings, rings[1:]):
        for k in range(segs):
            bm.faces.new((a[k], a[(k + 1) % segs], b[(k + 1) % segs], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    put(coll, "cardigan", bm, knit, root)

    # apron: a bib with rounded top corners hugging the front, piped in pink
    z0, z1, half, corner = 0.075, 0.53, 45.0, 0.1

    def edge(z):
        if z > z1 - corner:
            return half - 15 * (1 - math.sqrt(max(0.0, 1 - ((z - (z1 - corner)) / corner) ** 2)))
        return half

    rows = []
    for i in range(19):
        z = z0 + (z1 - z0) * i / 18
        rows.append([on_body(-edge(z) + 2 * edge(z) * k / 20, z, 0.012) for k in range(21)])
    bm = bmesh.new()
    add_grid(bm, rows)
    put(coll, "apron", bm, mat(APRON, 0.55, 0.1), root, solid=0.022)
    border = [r[0] for r in rows] + rows[-1][1:-1] + [r[-1] for r in reversed(rows)]
    bm = bmesh.new()
    add_tube(bm, [on_body(math.degrees(math.atan2(p.x, -p.y / DEPTH)), p.z, 0.034) for p in border], 0.016, 10)
    put(coll, "piping", bm, mat(PIPING), root)
    # pocket with a lollipop and a wrapped sweet peeking out
    pz0, pz1, ph = 0.15, 0.34, 19.0
    rows = []
    for i in range(9):
        z = pz0 + (pz1 - pz0) * i / 8
        w = ph - 9 * (1 - math.sqrt(max(0.0, 1 - max(0.0, (pz0 + 0.07 - z) / 0.07) ** 2)))
        rows.append([on_body(-w + 2 * w * k / 10, z, 0.04) for k in range(11)])
    bm = bmesh.new()
    add_grid(bm, rows)
    put(coll, "pocket", bm, mat(POCKET, 0.5, 0.1), root, solid=0.02)
    bm = bmesh.new()
    add_tube(bm, [p + Vector((0, -0.024, 0)) for p in rows[-1]], 0.019, 10)
    put(coll, "pocket_rim", bm, mat(PIPING), root)
    top = on_body(-7, pz1, 0.05)
    bm = bmesh.new()
    add_tube(bm, [top + Vector((0.02, 0.0, -0.1)), top + Vector((-0.02, -0.01, 0.1))], 0.013, 8)
    put(coll, "pop_stick", bm, mat(POP_B), root)
    bm = bmesh.new()
    add_ball(bm, (0, 0, 0), 0.075, (1, 0.42, 1))
    put(coll, "pocket_pop", bm, swirl_mat(CANDY_A, POP_B, 3, 44.0), root, matrix=Matrix.Translation(top + Vector((-0.03, -0.03, 0.14))) @ roll(15))
    sweet = on_body(8, pz1 + 0.05, 0.055)
    bm = bmesh.new()
    add_ball(bm, sweet, 0.05, (1.25, 0.8, 0.9), roll(-14))
    put(coll, "sweet", bm, mat(CANDY_B, 0.3, 0.5), root)
    for d in (-1, 1):
        bm = bmesh.new()
        c = sweet + roll(-14).to_3x3() @ Vector((d * 0.08, 0, 0))
        bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=0.04, radius2=0.008, depth=0.055,
                              matrix=Matrix.Translation(c) @ roll(-14) @ Matrix.Rotation(-d * math.pi / 2, 4, "Y"))
        put(coll, "twist", bm, mat(CANDY_B, 0.3, 0.5), root)

    # a round white collar and a small gold bow tie under the chin
    for s in (-1, 1):
        bm = bmesh.new()
        add_ball(bm, (s * 0.15, -0.17, 0.765), 0.18, (1.0, 0.7, 0.36), roll(s * 20))
        put(coll, "collar", bm, mat(COLLAR, 0.5, 0.1), root)
    by, bz = -0.3, 0.725
    bow = mat(BOW, 0.3, 0.5)
    for s in (-1, 1):
        bm = bmesh.new()
        add_tube(bm, [(s * 0.015, by, bz), (s * 0.065, by, bz + 0.003), (s * 0.1, by, bz + 0.006)], [0.018, 0.042, 0.05], 14, n=9)
        add_tube(bm, [(s * 0.01, by, bz - 0.02), (s * 0.04, by, bz - 0.085)], [0.022, 0.025], 10)
        for v in bm.verts:
            v.co.y = by + (v.co.y - by) * 0.6
        put(coll, "bow", bm, bow, root)
    bm = bmesh.new()
    add_ball(bm, (0, by - 0.012, bz), 0.034, (1, 0.8, 1.1))
    put(coll, "knot", bm, bow, root)


# ------------------------------------------------------------------ arms and mitten hands
def hand(coll, root, at, fingers, thumb, kind):
    """A mitten at the wrist `at`: fingers point along `fingers`, the thumb sticks out toward `thumb`."""
    f = Vector(fingers).normalized()
    x = Vector(thumb)
    x = (x - f * x.dot(f)).normalized()
    y = f.cross(x)
    m = Matrix((x, y, f)).transposed().to_4x4() @ Matrix.Scale(1.18, 4)
    m.translation = Vector(at)
    bm = bmesh.new()
    if kind == "open":
        add_ball(bm, (0, 0, 0.115), 1.0, (0.115, 0.075, 0.155))
        add_tube(bm, [(0.05, 0, 0.06), (0.14, -0.005, 0.11), (0.18, -0.01, 0.17)], [0.05, 0.047, 0.042], 12, n=8)
    elif kind == "point":
        add_ball(bm, (0, 0, 0.09), 1.0, (0.11, 0.09, 0.115))
        add_tube(bm, [(0.03, 0, 0.12), (0.035, 0, 0.325)], [0.056, 0.05], 12)
        add_tube(bm, [(0.05, -0.03, 0.05), (0.115, -0.05, 0.1)], [0.048, 0.044], 12)
    else:  # a soft fist
        add_ball(bm, (0, 0, 0.09), 1.0, (0.112, 0.09, 0.12))
        add_tube(bm, [(0.05, -0.04, 0.06), (0.11, -0.06, 0.13)], [0.046, 0.04], 12)
    put(coll, "hand", bm, SKIN_M, root, matrix=m, fuse=(0.008, 6))


def arm(coll, root, shoulder, elbow, wrist, fingers, thumb, kind):
    s, e, w = Vector(shoulder), Vector(elbow), Vector(wrist)
    bm = bmesh.new()
    add_tube(bm, [s, e, w], [0.135, 0.118, 0.104], 28, n=40)
    put(coll, "sleeve", bm, mat(KNIT, 0.5, 0.15), root)
    d = (w - e).normalized()
    bm = bmesh.new()
    add_tube(bm, [w - d * 0.02, w + d * 0.03], 0.122, 32)
    put(coll, "cuff", bm, mat(KNIT_CUFF, 0.5, 0.1), root)
    hand(coll, root, w + d * 0.05, fingers, thumb, kind)


# ------------------------------------------------------------------ the head
NECK = Vector((0, 0, 0.86))
HC = Vector((0, 0, 1.36))
HRX, HRY, HRZ = 0.6, 0.56, 0.54
EZ, EX, GLASS_R = 1.315, 0.222, 0.178


def head_bm():
    """A round head with full cheeks low on the face."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=72, v_segments=44, radius=1.0)
    puff = [Vector((s * 0.74, -0.46, -0.5)).normalized() for s in (-1, 1)]
    for v in bm.verts:
        d = v.co.normalized()
        k = 1.0 + sum(0.1 * math.exp(-(d - c).length_squared / 0.2) for c in puff)
        v.co = Vector((d.x * HRX * k, d.y * HRY * k, d.z * HRZ * k)) + HC
    return bm


_bm = head_bm()
FACE = BVHTree.FromBMesh(_bm)
_bm.free()


def face(x, z, out=0.0):
    """The point on the front of the face at (x, z), pushed `out` off the skin."""
    hit, n, _, _ = FACE.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))
    return hit + n * out


def face_rot(x, z):
    """Rotation that lays a flat thing on the face there (local Z out of the skin, local Y up)."""
    _, n, _, _ = FACE.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))
    return n.to_track_quat("Z", "Y").to_matrix().to_4x4()


SKIN_M = skin_mat([face(s * 0.39, 1.115) for s in (-1, 1)])


_strands = None


def head(coll, pivot, look=(0.0, 0.0), eyes="open", mouth="smile", brows=(0.0, 0.0, 0.0)):
    def add(name, bm, material, **kw):
        return put(coll, name, bm, material, pivot, NECK, **kw)

    add("head", head_bm(), SKIN_M)
    bm = bmesh.new()
    add_ball(bm, face(0, 1.195, -0.012), 0.06, (1.15, 0.9, 0.85))
    add("nose", bm, mat(SKIN_NOSE, 0.4, 0.3, sss=0.3))

    # hair: one sculpted silver shape (cap, parted fringe, side curls, big bun)
    bm = bmesh.new()
    add_ball(bm, HC + Vector((0, 0.15, 0.09)), 1.0, (0.645, 0.61, 0.56), segs=(48, 24))
    for s in (-1, 1):
        add_ball(bm, HC + Vector((s * 0.27, -0.27, 0.42)), 1.0, (0.355, 0.19, 0.165), roll(s * 26))
        add_ball(bm, HC + Vector((s * 0.54, 0.0, 0.03)), 0.22, (0.82, 1.0, 1.3))
    add_ball(bm, HC + Vector((0, 0.1, 0.86)), 0.3, (1.04, 1, 0.92))
    hair = add("hair", bm, mat(HAIR, 0.5, 0.12), fuse=(0.016, 8))
    # a few combed lines pressed into the fringe and a swirl on the bun
    global _strands
    if _strands is None:
        dg = bpy.context.evaluated_depsgraph_get()
        dg.update()
        tree = BVHTree.FromObject(hair, dg)

        def on_hair(x, z):
            hit, n, _, _ = tree.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))
            return hit - n * 0.004

        _strands = []
        for s in (-1, 1):
            for x0, z0, x1, z1, sag in ((0.1, 0.5, 0.38, 0.385, 0.03), (0.18, 0.4, 0.43, 0.27, 0.03)):
                _strands.append([on_hair(s * (x0 + (x1 - x0) * t), HC.z + z0 + (z1 - z0) * t + sag * math.sin(t * math.pi)) for t in (0, 0.2, 0.4, 0.6, 0.8, 1)])
        _strands.append([on_hair(0.02 + (0.03 + 0.18 * t) * math.cos(2.4 - t * 7.6), HC.z + 0.86 + (0.03 + 0.18 * t) * 0.9 * math.sin(2.4 - t * 7.6)) for t in [k / 15 for k in range(16)]])
    bm = bmesh.new()
    for line in _strands:
        add_tube(bm, line, 0.011, 8, n=3 * len(line))
    add("strands", bm, mat(HAIR_LINE, 0.5, 0.1))
    bm = bmesh.new()
    c = HC + Vector((0, 0.1, 0.645))
    add_tube(bm, [c + Vector((math.cos(k / 24 * 2 * math.pi) * 0.18, math.sin(k / 24 * 2 * math.pi) * 0.18, 0)) for k in range(24)], 0.05, 12, closed=True)
    add("scrunchie", bm, mat(SCRUNCHIE, 0.45, 0.2))
    # lollipop hairpin stuck in the bun
    pin = HC + Vector((0.36, -0.16, 0.92))
    bm = bmesh.new()
    add_tube(bm, [HC + Vector((0.1, 0.02, 0.74)), pin], 0.016, 8)
    add("pin_stick", bm, mat(POP_B))
    bm = bmesh.new()
    add_ball(bm, (0, 0, 0), 0.15, (1, 0.36, 1))
    add("pin", bm, swirl_mat(POP_A, POP_B, 4, 26.0), matrix=Matrix.Translation(pin) @ roll(20) @ Matrix.Rotation(math.radians(-12), 4, "Z"))

    # glasses: round raspberry rims, bridge and side arms
    gm = mat(FRAME, 0.3, 0.6)
    inner = {}
    for s in (-1, 1):
        ex = s * EX
        pi, po = face(ex - s * GLASS_R, EZ), face(ex + s * GLASS_R, EZ)
        h = (po - pi).normalized()
        up = Vector((0, 0.06, 1)).normalized()
        n = h.cross(up)
        n = n if n.y < 0 else -n
        c = (pi + po) / 2 + n * 0.09
        ring = [c + h * math.cos(k / 40 * 2 * math.pi) * GLASS_R + up * math.sin(k / 40 * 2 * math.pi) * GLASS_R for k in range(40)]
        bm = bmesh.new()
        add_tube(bm, ring, 0.024, 10, closed=True)
        add("rim", bm, gm)
        inner[s] = c - h * GLASS_R
        bm = bmesh.new()
        add_tube(bm, [c + h * GLASS_R, Vector((s * 0.53, -0.14, EZ + 0.03))], 0.018, 8)
        add("temple", bm, gm)
    bm = bmesh.new()
    mid = (inner[-1] + inner[1]) / 2 + Vector((0, -0.015, 0.03))
    add_tube(bm, [inner[-1], mid, inner[1]], 0.021, 10, n=9)
    add("bridge", bm, gm)

    # eyes
    for s in (-1, 1):
        ex, ez = s * EX + look[0], EZ + look[1]
        bm = bmesh.new()
        if eyes == "open":
            # a tall glossy oval whose bottom edge is pushed up by the smiling cheek
            bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=1.0, matrix=Matrix.Rotation(math.pi / 2, 4, "X"))
            for v in bm.verts:
                low = -0.8 + 0.26 * (1 - v.co.x * v.co.x)
                v.co.y = (v.co.y + low + math.sqrt((v.co.y - low) ** 2 + 0.012)) / 2  # a soft max
            bmesh.ops.transform(bm, verts=bm.verts, matrix=Matrix.Translation(face(ex, ez, -0.004)) @ face_rot(ex, ez) @ Matrix.Diagonal((0.084, 0.108, 0.035, 1)))
            add("eye", bm, mat(INK, 0.25, 0.4))
            bm = bmesh.new()
            add_ball(bm, face(ex - 0.028, ez + 0.045, 0.031), 0.029, (1, 0.6, 1))
            add_ball(bm, face(ex + 0.034, ez - 0.022, 0.033), 0.013, (1, 0.6, 1))
            add("glint", bm, mat("#ffffff", 0.3, 0.0, emit=1.0))
            bm = bmesh.new()
            for x0, z0, x1, z1 in ((0.062, 0.072, 0.094, 0.106), (0.078, 0.042, 0.118, 0.062)):
                add_tube(bm, [face(ex + s * x0, ez + z0, 0.012), face(ex + s * x1, ez + z1, 0.014)], [0.012, 0.007], 8)
            add("lashes", bm, mat(INK, 0.3, 0.4))
        else:  # shut in a happy arc
            add_tube(bm, [face(ex + t * 0.1, ez - 0.04 + 0.08 * (1 - t * t), 0.012) for t in (-1, -0.6, -0.2, 0.2, 0.6, 1)], 0.026, 10, n=13)
            add("eye", bm, mat(INK, 0.3, 0.4))
        # eyebrow
        bx, bz = s * 0.232, 1.555 + brows[0 if s < 0 else 1]
        tilt = brows[2]
        bm = bmesh.new()
        add_tube(bm, [face(bx - s * 0.09, bz - 0.012 + tilt, 0.012), face(bx, bz + 0.02, 0.016), face(bx + s * 0.09, bz - 0.024 - tilt, 0.012)], [0.025, 0.03, 0.023], 10, n=9)
        add("brow", bm, mat(BROW, 0.5, 0.1))

    # mouth
    mz = 1.065
    if mouth == "smile":
        bm = bmesh.new()
        w = 0.16
        add_tube(bm, [face(w * u, mz - 0.048 + 0.064 * u * u, 0.006) for u in (-1, -0.66, -0.33, 0, 0.33, 0.66, 1)], 0.022, 10, n=15)
        add("smile", bm, mat(MOUTH, 0.35, 0.3))
    else:
        w, depth, lift = (0.125, 0.108, 0.022) if mouth == "talk" else (0.185, 0.18, 0.038)
        top = mz + (0.022 if mouth == "talk" else 0.05)

        def at(u, v, off):
            zt = top - lift * (1 - u * u)
            zb = zt - depth * math.sqrt(max(0.0, 1 - u * u)) ** 0.85
            return face(w * u, zt + (zb - zt) * v, off)

        us = [-0.985 + 1.97 * k / 22 for k in range(23)]
        bm = bmesh.new()
        add_grid(bm, [[at(u, v / 8, 0.006) for u in us] for v in range(9)])
        add("mouth", bm, mat(MOUTH, 0.5, 0.0))
        bm = bmesh.new()
        tus = [-0.62 + 1.24 * k / 12 for k in range(13)]

        def tongue_top(u):
            return 0.52 + 0.45 * (u / 0.62) ** 2

        add_grid(bm, [[at(u, tongue_top(u) + (0.985 - tongue_top(u)) * v / 5, 0.011) for u in tus] for v in range(6)])
        add("tongue", bm, mat(TONGUE, 0.4, 0.2))
        if mouth == "cheer":
            bm = bmesh.new()
            eus = [-0.78 + 1.56 * k / 14 for k in range(15)]
            add_grid(bm, [[at(u, 0.2 * v / 2 * math.sqrt(max(0.0, 1 - (u / 0.8) ** 2)), 0.012) for u in eus] for v in range(3)])
            add("teeth", bm, mat(TOOTH, 0.3, 0.3))
        bm = bmesh.new()
        add_tube(bm, [at(-0.985 + 1.97 * k / 22, 0, 0.008) for k in range(23)] + [at(0.985 - 1.97 * k / 22, 1, 0.008) for k in range(1, 22)], 0.011, 8, closed=True)
        add("lips", bm, mat(MOUTH, 0.4, 0.2))


# ------------------------------------------------------------------ poses
# lean = the whole figure, tilt = the head (degrees about X, Y, Z; +Y leans to screen right, +Z
# turns to screen right, -X looks up). Arms: (shoulder, elbow, wrist, finger direction, thumb
# direction, hand shape); +X is screen right.
POSES = {
    "talk": dict(
        shift=-0.06, lean=(0, 0, 3), tilt=(0, 6, 5), look=(0.012, 0.0), eyes="open", mouth="talk", brows=(0.0, 0.012, 0.0),
        arms=[
            ((0.3, 0.0, 0.72), (0.6, -0.1, 0.58), (0.76, -0.28, 0.86), (0.45, -0.15, 1), (-1, -0.2, 0.3), "open"),
            ((-0.3, 0.0, 0.72), (-0.66, 0.02, 0.5), (-0.5, -0.28, 0.3), (0.9, -0.3, -0.25), (0, -0.2, 1), "fist"),
        ],
    ),
    "point": dict(
        shift=-0.2, lean=(0, 3, 7), tilt=(-5, 3, 12), look=(0.03, 0.026), eyes="open", mouth="smile", brows=(0.012, 0.04, 0.0),
        arms=[
            ((0.32, 0.0, 0.74), (0.6, -0.1, 0.98), (0.82, -0.18, 1.26), (0.66, -0.1, 0.75), (-0.6, -0.3, 0.6), "point"),
            ((-0.3, 0.0, 0.72), (-0.67, 0.04, 0.52), (-0.5, -0.27, 0.32), (0.9, -0.3, -0.25), (0, -0.2, 1), "fist"),
        ],
    ),
    "cheer": dict(
        shift=0.09, lean=(0, -3, 0), tilt=(-7, -7, 0), look=(0.0, 0.0), eyes="happy", mouth="cheer", brows=(0.03, 0.03, 0.0),
        arms=[
            ((0.32, 0.0, 0.76), (0.6, -0.06, 0.99), (0.76, -0.14, 1.33), (0.32, -0.1, 1), (-1, -0.2, 0.2), "open"),
            ((-0.32, 0.0, 0.76), (-0.62, -0.06, 0.95), (-0.79, -0.14, 1.27), (-0.4, -0.1, 1), (1, -0.2, 0.2), "open"),
        ],
    ),
}


def build(pose):
    p = POSES[pose]
    coll = bpy.data.collections.new(pose)
    scene.collection.children.link(coll)
    root = empty(coll, "root")
    pivot = empty(coll, "neck", NECK, root)
    body(coll, root)
    for a in p["arms"]:
        arm(coll, root, *a)
    head(coll, pivot, p["look"], p["eyes"], p["mouth"], p["brows"])
    root.location.x = p["shift"]
    root.rotation_euler = [math.radians(a) for a in p["lean"]]
    pivot.rotation_euler = [math.radians(a) for a in p["tilt"]]
    return coll


# ------------------------------------------------------------------ light and camera
world = bpy.data.worlds.new("w")
scene.world = world
try:
    world.use_nodes = True
except Exception:
    pass
world.node_tree.nodes["Background"].inputs["Color"].default_value = (1.0, 0.96, 0.92, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.38


def light(name, at, energy, size, colour, target=(0, 0, 1.25)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy, d.size, d.color = energy, size, colour
    o = bpy.data.objects.new(name, d)
    o.location = at
    o.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)
    return o


light("key", (-2.4, -5.0, 2.8), 300, 3.5, (1.0, 0.97, 0.93))
light("fill", (3.4, -3.4, 1.0), 70, 5.0, (0.95, 0.93, 1.0))
light("rim_warm", (2.8, 3.6, 3.6), 400, 2.5, (1.0, 0.82, 0.6))
light("rim_cool", (-3.2, 3.4, 2.2), 200, 2.5, (0.9, 0.92, 1.0))

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.lens = 110
scene.collection.objects.link(cam)
scene.camera = cam
SPAN = 2.56  # world height the frame covers at the figure
target = Vector((0, 0, 1.275))  # the frame cuts her off just above the hem
pitch = math.radians(5)
d = Vector((0, -math.cos(pitch), math.sin(pitch)))
cam.location = target + d * (SPAN * cam.data.lens / cam.data.sensor_width)
cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"  # the GPU would first spend minutes compiling its kernels
scene.cycles.samples = SAMPLES
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.03
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.resolution_percentage = round(100 * SCALE)
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = QUALITY

ORDER = ("talk", "point", "cheer")
colls = {pose: build(pose) for pose in ORDER}
for pose in ORDER:
    for other, coll in colls.items():
        coll.hide_render = other != pose
    scene.render.filepath = os.path.join(OUT, f"granny-{pose}.webp")
    bpy.ops.render.render(write_still=True)

# ------------------------------------------------------------------ review sheet: the three poses on cream
tiles = []
for pose in ORDER:
    img = bpy.data.images.load(os.path.join(OUT, f"granny-{pose}.webp"))
    px = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)
    if SCALE == 1:  # halve to the size she is shown at
        px = (px[::2, ::2] + px[1::2, ::2] + px[::2, 1::2] + px[1::2, 1::2]) / 4
    tiles.append(px)
row = np.concatenate(tiles, axis=1)
bg = np.array([1.0, 0.945, 0.847], dtype=np.float32)
sheet = np.ones((row.shape[0], row.shape[1], 4), dtype=np.float32)
sheet[..., :3] = row[..., :3] * row[..., 3:4] + bg * (1 - row[..., 3:4])
out = bpy.data.images.new("sheet", row.shape[1], row.shape[0], alpha=False)
out.pixels[:] = sheet.ravel()
out.filepath_raw = SHEET
out.file_format = "PNG"
out.save()
