# Granny Taffy, the farm's old hand who shows new players around: a soft, rounded toy-like bust
# (smooth shading, big kind face, fluffy white bun, little round glasses, pink cardigan, cream apron),
# rendered with a transparent background in a few poses.
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/granny.py
# Writes src/client/farm/img/granny-<pose>.webp and tools/models/renders/granny.png
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
lib = {"__name__": "lib", "__file__": os.path.join(HERE, "sprites.py")}
exec(open(os.path.join(HERE, "sprites.py")).read(), lib)  # builders only; resets the scene
scene = bpy.context.scene
box, mesh, srgb, solid = (lib[k] for k in ("box", "mesh", "srgb", "solid"))
MAT = lib["MAT"]
MAT.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.62
OUT = os.path.join(HERE, "..", "..", "src", "client", "farm", "img")

SKIN, SKIN_D = "#f7d2b4", "#e9b796"
HAIR, HAIR_D = "#efeef6", "#c6c3d8"
KNIT, KNIT_D = "#f28cae", "#d96f93"
APRON = "#fff7ea"
TRIM = "#ef5a4c"
EYE = "#3a2418"
FRAME = "#b07a3c"


def smooth(o):
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def ball(r, at, scale=(1, 1, 1), name="ball", paint=None, segs=(32, 20), sm=True):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs[0], v_segments=segs[1], radius=r, matrix=Matrix.Translation(at) @ Matrix.Diagonal((*scale, 1)))
    o = mesh(name, bm, paint or solid("#ffffff"))
    return smooth(o) if sm else o


def lathe(profile, segs, paint, name, at=(0, 0, 0)):
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        rings.append([bm.verts.new((at[0] + math.cos(k / segs * 2 * math.pi) * r, at[1] + math.sin(k / segs * 2 * math.pi) * r, at[2] + z)) for k in range(segs)])
    for i in range(len(rings) - 1):
        for k in range(segs):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % segs], rings[i + 1][(k + 1) % segs], rings[i + 1][k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return smooth(mesh(name, bm, paint))


def tube(points, r, paint, name, segs=10):
    """A smooth bent tube through points (for the smile, glasses rims, eyebrows)."""
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(points):
        p = Vector(p)
        t = (Vector(points[min(i + 1, len(points) - 1)]) - Vector(points[max(i - 1, 0)])).normalized()
        q = t.to_track_quat("Z", "Y")
        rings.append([bm.verts.new(p + q @ Vector((math.cos(k / segs * 2 * math.pi) * r, math.sin(k / segs * 2 * math.pi) * r, 0))) for k in range(segs)])
    for a, b in zip(rings, rings[1:]):
        for k in range(segs):
            bm.faces.new((a[k], a[(k + 1) % segs], b[(k + 1) % segs], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return smooth(mesh(name, bm, paint))


def soft(main, dark):
    return lambda f: srgb(main) if f.normal.z > -0.35 else srgb(dark)


parts = {}
# ---- body: a round little cardigan with a cream apron (the camera looks from -Y)
BODY = [(0.0, 0.0), (0.56, 0.0), (0.62, 0.14), (0.61, 0.36), (0.53, 0.58), (0.38, 0.73), (0.18, 0.8), (0.0, 0.81)]
parts["body"] = lathe(BODY, 40, soft(KNIT, KNIT_D), "body")


def body_r(z):
    for (r0, z0), (r1, z1) in zip(BODY, BODY[1:]):
        if z0 <= z <= z1 and z1 > z0:
            return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return 0.56


# apron: a curved panel hugging the front, with a red candy-stripe hem and a pocket
bm = bmesh.new()
cols, rows = 14, 10
grid = []
for i in range(rows + 1):
    z = 0.04 + i / rows * 0.5
    half = math.radians(40 - 10 * (i / rows))
    row = []
    for k in range(cols + 1):
        a = -math.pi / 2 - half + 2 * half * k / cols
        r = body_r(z) + 0.02
        row.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
    grid.append(row)
for i in range(rows):
    for k in range(cols):
        bm.faces.new((grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1]))
bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.02)
parts["apron"] = smooth(mesh("apron", bm, lambda f: srgb(TRIM) if f.center.z < 0.1 and int((math.atan2(f.center.y, f.center.x) + 4) * 18) % 2 else srgb(APRON)))
parts["pocket"] = smooth(mesh("pocket", box(0.26, 0.04, 0.16, (0.0, -0.61, 0.24), 0.03), solid("#ffe8ec")))
parts["heart"] = ball(0.035, (0.0, -0.64, 0.26), (1, 0.4, 1), "heart", solid(TRIM), (12, 8))
# lace collar and buttons
parts["collar"] = lathe([(0.15, 0.76), (0.3, 0.77), (0.32, 0.8), (0.2, 0.86), (0.13, 0.88)], 28, solid("#fffdf8"), "collar")
for k, z in enumerate((0.66, 0.58)):
    parts[f"button{k}"] = ball(0.032, (0, -0.47 + 0.02 * k, z + 0.0), (1, 0.6, 1), "button", solid("#ffd23f"), (12, 8))

# ---- head
HC = Vector((0, 0, 1.28))
HR = 0.5
parts["neck"] = lathe([(0.14, 0.78), (0.14, 0.95)], 16, solid(SKIN_D), "neck")
parts["head"] = ball(HR, tuple(HC), (1.04, 1.0, 0.97), "head", soft(SKIN, SKIN_D), (40, 28))
for side in (-1, 1):
    parts[f"ear{side}"] = ball(0.09, (side * 0.5, 0.02, 1.24), (0.55, 0.8, 1.0), "ear", solid(SKIN_D), (16, 10))


def on_face(x, z, out=0.0):
    """A point on the front of the head at (x, z), pushed `out` beyond the skin."""
    dx, dz = x / 1.04, (z - HC.z) / 0.97
    y = -math.sqrt(max(0.0, HR * HR - dx * dx - dz * dz))
    n = Vector((x, y, z - HC.z)).normalized()
    return Vector((x, y, z)) + n * out


EZ = 1.27
for side in (-1, 1):
    ex = side * 0.17
    parts[f"eye{side}"] = ball(0.052, tuple(on_face(ex, EZ, 0.0)), (1, 0.55, 1.3), "eye", solid(EYE), (16, 10))
    parts[f"spark{side}"] = ball(0.016, tuple(on_face(ex + 0.018, EZ + 0.03, 0.03)), (1, 1, 1), "spark", solid("#ffffff"), (8, 6))
    parts[f"cheek{side}"] = ball(0.085, tuple(on_face(side * 0.29, 1.13, -0.03)), (1, 0.35, 0.72), "cheek", solid("#ff9fa6"), (16, 10))
    # round glasses
    c = on_face(ex, EZ, 0.05)
    ring = [c + Vector((math.cos(k / 24 * 2 * math.pi) * 0.115, 0, math.sin(k / 24 * 2 * math.pi) * 0.115)) for k in range(25)]
    parts[f"glass{side}"] = tube(ring, 0.014, solid(FRAME), "glass", 8)
    # soft white eyebrows, a little raised and kind
    bx = side * 0.17
    parts[f"brow{side}"] = tube([on_face(bx - 0.07, 1.43 - (0.0 if side < 0 else 0.015), 0.015), on_face(bx, 1.455, 0.02), on_face(bx + 0.07, 1.43 - (0.015 if side < 0 else 0.0), 0.015)], 0.022, solid("#d7d2dc"), "brow", 8)
parts["bridge"] = tube([on_face(-0.06, EZ + 0.01, 0.055), on_face(0.0, EZ + 0.03, 0.06), on_face(0.06, EZ + 0.01, 0.055)], 0.013, solid(FRAME), "bridge", 8)
parts["nose"] = ball(0.058, tuple(on_face(0, 1.17, -0.01)), (1.1, 0.9, 0.9), "nose", solid("#f2b493"), (16, 10))
parts["smile"] = tube([on_face(x, 1.065 - 0.03 * math.cos(x / 0.1 * math.pi / 2), 0.0) for x in (-0.1, -0.06, -0.02, 0.02, 0.06, 0.1)], 0.016, solid("#a2453f"), "smile", 8)

# ---- hair: a silver cap over the top and back, side puffs, curls along the hairline, a big bun
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=28, radius=HR + 0.05, matrix=Matrix.Translation(HC + Vector((0, 0.04, 0.03))) @ Matrix.Diagonal((1.06, 1.02, 1.0, 1)))
# keep what is above a plane through the forehead that slopes down to the nape
p0, n = Vector((0, -0.5, 1.52)), Vector((0, 0.6, 1)).normalized()
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p0, plane_no=n, clear_inner=True)
parts["cap"] = smooth(mesh("cap", bm, lambda f: srgb(HAIR) if f.normal.z > -0.1 else srgb(HAIR_D)))
for k in range(9):
    t = k / 8
    a = math.radians(-160 + t * 140)
    x = math.cos(a) * 0.47
    y = math.sin(a) * 0.47 - 0.02
    z = 1.52 + (0.5 + y) * -0.3 + 0.0
    parts[f"curl{k}"] = ball(0.085, (x * 1.04, y, z), (1, 1, 0.85), "curl", soft(HAIR, HAIR_D), (16, 10))
for side in (-1, 1):
    parts[f"puff{side}"] = ball(0.18, (side * 0.47, 0.06, 1.16), (0.75, 0.95, 1.0), "puff", soft(HAIR, HAIR_D), (20, 14))
parts["bun"] = ball(0.27, (0, 0.14, 1.86), (1.0, 0.95, 0.9), "bun", soft(HAIR, HAIR_D), (28, 18))
parts["bun2"] = ball(0.15, (0, 0.18, 2.07), (1, 1, 0.9), "bun2", soft(HAIR, HAIR_D), (20, 12))
# a peppermint flower tucked in the bun
for k in range(6):
    a = k / 6 * 2 * math.pi
    parts[f"petal{k}"] = ball(0.055, (0.22 + math.cos(a) * 0.06, -0.06, 1.9 + math.sin(a) * 0.06), (1, 0.45, 1), "petal", solid("#ff8fb1" if k % 2 else "#ffffff"), (12, 8))
parts["flower"] = ball(0.04, (0.22, -0.09, 1.9), (1, 0.6, 1), "flower", solid("#ffd23f"), (12, 8))

# ---- the arm that rests on the apron
def limb(a, b, r0, r1, paint, name):
    d = Vector(b) - Vector(a)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=r0, radius2=r1, depth=d.length,
                          matrix=Matrix.Translation(Vector(a) + d / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4())
    return smooth(mesh(name, bm, paint))


shL, hdL = Vector((-0.5, -0.02, 0.6)), Vector((-0.26, -0.56, 0.36))
parts["armL"] = limb(shL, hdL, 0.12, 0.1, soft(KNIT, KNIT_D), "armL")
parts["shoulderL"] = ball(0.125, tuple(shL), (1, 1, 1), "sh", soft(KNIT, KNIT_D), (20, 12))
parts["cuffL"] = ball(0.105, tuple(hdL + (shL - hdL).normalized() * 0.06), (1, 1, 1), "cuff", solid("#fffdf8"), (16, 10))
parts["handL"] = ball(0.1, tuple(hdL), (1, 1, 1), "handL", solid(SKIN), (20, 12))


# Poses: a lollipop held by her shoulder (talk), held out (point), or raised high (cheer).
def arm(pose):
    objs = []
    hand = {"talk": (0.7, -0.38, 0.84), "point": (0.86, -0.42, 0.9)}.get(pose, (0.62, -0.26, 1.5))
    shoulder = Vector((0.5, -0.02, 0.6))
    objs.append(limb(shoulder, hand, 0.12, 0.1, soft(KNIT, KNIT_D), "arm"))
    objs.append(ball(0.125, tuple(shoulder), (1, 1, 1), "sh", soft(KNIT, KNIT_D), (20, 12)))
    objs.append(ball(0.105, tuple(Vector(hand) + (shoulder - Vector(hand)).normalized() * 0.06), (1, 1, 1), "cuff", solid("#fffdf8"), (16, 10)))
    objs.append(ball(0.1, hand, (1, 1, 1), "hand", solid(SKIN), (20, 12)))
    top = Vector(hand) + Vector((0.02, 0, 0.46))
    objs.append(limb(Vector(hand) + Vector((0, 0, -0.05)), top, 0.022, 0.022, solid("#fffaf2"), "stick"))
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=36, radius1=0.21, radius2=0.21, depth=0.07,
                          matrix=Matrix.Translation(top) @ Matrix.Rotation(math.pi / 2, 4, "X"))

    def pop(f, c0=top):
        if abs(f.normal.y) < 0.5:
            return srgb("#e8473b", 0.85)
        c = f.center
        a = math.atan2(c.z - c0.z, c.x - c0.x) % (2 * math.pi)
        return srgb("#e8473b") if int(a / (2 * math.pi) * 12) % 2 == 0 else srgb("#fffaf2")

    o = mesh("pop", bm, pop)
    o.data.polygons.foreach_set("use_smooth", [False] * len(o.data.polygons))
    objs.append(o)
    return objs


# ---- light and camera: soft key light, warm rim, gentle fill
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.96, 0.94, 0.92, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.85
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.2
sun.data.angle = math.radians(25)
sun.rotation_euler = (math.radians(48), math.radians(-8), math.radians(-28))
scene.collection.objects.link(sun)
rim = bpy.data.objects.new("rim", bpy.data.lights.new("rim", "SUN"))
rim.data.energy = 2.0
rim.data.color = (1.0, 0.9, 0.8)
rim.rotation_euler = (math.radians(-60), math.radians(30), math.radians(160))
scene.collection.objects.link(rim)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
cam.data.ortho_scale = 2.55
scene.collection.objects.link(cam)
scene.camera = cam
target = Vector((0.1, 0, 1.08))
yaw, pitch = math.radians(-80), math.radians(6)
d = Vector((math.cos(pitch) * math.cos(yaw), math.cos(pitch) * math.sin(yaw), math.sin(pitch)))
cam.location = target + d * 10
cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
scene.render.engine = "BLENDER_EEVEE"
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = -0.25
scene.render.resolution_x, scene.render.resolution_y = 480, 544
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 90

poses = {}
for pose in ("talk", "point", "cheer"):
    poses[pose] = arm(pose)
for pose, objs in poses.items():
    for p, o in poses.items():
        for x in o:
            x.hide_render = p != pose
    scene.render.filepath = os.path.join(OUT, f"granny-{pose}.webp")
    bpy.ops.render.render(write_still=True)

# review sheet
for p, objs in poses.items():
    for x in objs:
        x.hide_render = p != "talk"
scene.render.image_settings.file_format = "PNG"
scene.render.film_transparent = False
scene.render.resolution_x = 600
scene.render.resolution_y = 680
cam.data.ortho_scale = 2.9
scene.render.filepath = os.path.join(HERE, "renders", "granny.png")
bpy.ops.render.render(write_still=True)
