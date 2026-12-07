# Granny Taffy, the farm's old hand who shows new players around. A low-poly bust in the same
# face-colour style as the farm, rendered with a transparent background in a few poses.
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
OUT = os.path.join(HERE, "..", "..", "src", "client", "farm", "img")

SKIN, SKIN_D = "#f1c6a2", "#dca582"
HAIR = "#f3eee6"
DRESS = "#7d6bb3"
APRON = "#fbf6ee"
HAT, HAT_D = "#e8c46b", "#c9a14a"
RIBBON = "#c8364f"


def ball(r, at, segs=(8, 6), scale=(1, 1, 1), name="ball", paint=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs[0], v_segments=segs[1], radius=r,
                              matrix=Matrix.Translation(at) @ Matrix.Diagonal((*scale, 1)))
    return mesh(name, bm, paint or solid("#ffffff"))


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
    return mesh(name, bm, paint)


def shaded(main, dark):
    return lambda f: srgb(main) if f.normal.z > -0.2 else srgb(dark)


parts = {}
# body: shoulders and a dress, apron in front (the camera looks from -Y)
parts["body"] = lathe([(0.0, 0.0), (0.62, 0.0), (0.67, 0.2), (0.66, 0.42), (0.6, 0.7), (0.5, 0.86), (0.32, 0.97), (0.14, 1.02), (0.0, 1.02)], 20, lambda f: srgb(DRESS, 0.94 + max(0, f.normal.z) * 0.1), "body")
# apron: a curved panel hugging the front of the dress
def body_r(z):
    prof = [(0.0, 0.62), (0.2, 0.67), (0.42, 0.66), (0.7, 0.6), (0.86, 0.5)]
    for (z0, r0), (z1, r1) in zip(prof, prof[1:]):
        if z <= z1:
            return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return prof[-1][1]


bm = bmesh.new()
cols, rows = 7, 5
grid = []
for i in range(rows + 1):
    z = 0.06 + i / rows * 0.66
    half = math.radians(42 - 12 * (i / rows))
    row = []
    for k in range(cols + 1):
        a = -math.pi / 2 - half + 2 * half * k / cols
        r = body_r(z) + 0.035
        row.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
    grid.append(row)
for i in range(rows):
    for k in range(cols):
        bm.faces.new((grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1]))
bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.02)
parts["apron"] = mesh("apron", bm, solid("#f8c9d4"))
parts["pocket"] = mesh("pocket", box(0.24, 0.04, 0.14, (0, -0.69, 0.28), 0.02), solid("#fbf6ee"))
# head and face
parts["neck"] = lathe([(0.13, 0.95), (0.13, 1.1)], 8, solid(SKIN_D), "neck")
parts["head"] = ball(0.42, (0, 0, 1.45), (16, 12), (1.0, 0.95, 1.02), "head", shaded(SKIN, SKIN_D))
parts["nose"] = ball(0.075, (0, -0.42, 1.4), (8, 6), name="nose", paint=solid("#e9a989"))
for side in (-1, 1):
    parts[f"cheek{side}"] = ball(0.07, (side * 0.22, -0.35, 1.33), (6, 4), (1, 0.4, 0.75), "cheek", solid("#f19a9a"))
    parts[f"eye{side}"] = ball(0.045, (side * 0.15, -0.39, 1.52), (6, 4), (1, 0.5, 1.2), "eye", solid("#2b2118"))
    # round glasses: a thin ring around each eye
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=False, segments=12, radius=0.11, matrix=Matrix.Translation((side * 0.15, -0.42, 1.52)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    res = bmesh.ops.extrude_edge_only(bm, edges=bm.edges[:])
    vs = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    for v in vs:
        d = Vector((v.co.x - side * 0.15, 0, v.co.z - 1.52))
        v.co += d.normalized() * 0.025
    parts[f"glass{side}"] = mesh("glass", bm, solid("#6b4e3a"))
parts["bridge"] = mesh("bridge", box(0.08, 0.02, 0.02, (0, -0.43, 1.54)), solid("#6b4e3a"))
bm = bmesh.new()  # a smile: a short bent bar
pts = [(-0.11, -0.4, 1.27), (-0.05, -0.415, 1.235), (0.05, -0.415, 1.235), (0.11, -0.4, 1.27)]
for a, b in zip(pts, pts[1:]):
    seg = bmesh.ops.create_cube(bm, size=1)["verts"]
    mid = (Vector(a) + Vector(b)) / 2
    d = Vector(b) - Vector(a)
    bmesh.ops.scale(bm, vec=Vector((d.length, 0.02, 0.022)), verts=seg)
    bmesh.ops.rotate(bm, verts=seg, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(math.atan2(-d.z, d.x), 3, "Y"))
    bmesh.ops.translate(bm, vec=mid, verts=seg)
parts["smile"] = mesh("smile", bm, solid("#8a3b3b"))
# white hair: puffs at the sides and a bun behind
for side in (-1, 1):
    parts[f"hair{side}"] = ball(0.2, (side * 0.36, 0.05, 1.42), (7, 5), (0.8, 1, 1.1), "hair", solid(HAIR))
parts["bun"] = ball(0.21, (0, 0.38, 1.62), (10, 8), name="bun", paint=lambda f: srgb(HAIR, 0.92 + max(0, f.normal.z) * 0.08))
parts["fringe"] = ball(0.4, (0, -0.06, 1.66), (10, 6), (1.02, 0.9, 0.45), "fringe", solid(HAIR))
# straw hat with a red ribbon and a tiny lollipop pin
parts["brim"] = lathe([(0.0, 1.78), (0.7, 1.75), (0.8, 1.79), (0.78, 1.82), (0.0, 1.83)], 24, lambda f: srgb(HAT, 0.9 + max(0, f.normal.z) * 0.1) if f.normal.z > -0.2 else srgb(HAT_D), "brim")
parts["crown"] = lathe([(0.39, 1.8), (0.38, 1.98), (0.33, 2.07), (0.0, 2.1)], 20, shaded(HAT, HAT_D), "crown")
parts["ribbon"] = lathe([(0.395, 1.8), (0.388, 1.91)], 20, solid(RIBBON), "ribbon")
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=10, radius1=0.1, radius2=0.1, depth=0.03,
                      matrix=Matrix.Translation((0.22, -0.32, 1.86)) @ Matrix.Rotation(math.pi / 2, 4, "X"))


def pin(f):
    if abs(f.normal.y) < 0.5:
        return srgb("#ff5c8a", 0.85)
    c = f.center
    a = math.atan2(c.z - 1.86, c.x - 0.22) % (2 * math.pi)
    return srgb("#ff5c8a") if int(a / (2 * math.pi) * 10) % 2 == 0 else srgb("#fffaf2")


parts["pin"] = mesh("pin", bm, pin)

# ---- extra detail: shawl, collar, buttons, ears, earrings, brows, eye sparkle, curls, hat flower, left arm
SHAWL, SHAWL_D = "#f3a6b8", "#d9879b"
parts["shawl"] = lathe([(0.5, 0.86), (0.6, 0.76), (0.68, 0.62), (0.7, 0.66), (0.6, 0.84), (0.42, 0.97), (0.3, 0.99)], 20,
                       lambda f: srgb(SHAWL) if int((math.atan2(f.center.y, f.center.x) + math.pi) / (2 * math.pi) * 20) % 2 else srgb(SHAWL_D), "shawl")
parts["collar"] = lathe([(0.17, 0.98), (0.21, 1.03), (0.15, 1.08)], 16, solid("#fffaf2"), "collar")
for k, z in enumerate((0.84, 0.76)):
    parts[f"button{k}"] = ball(0.03, (0, -0.47 - 0.03 * k, z), (6, 4), name="button", paint=solid("#fbf6ee"))
for side in (-1, 1):
    parts[f"ear{side}"] = ball(0.08, (side * 0.41, 0.02, 1.43), (8, 6), (0.5, 0.8, 1.0), "ear", solid(SKIN_D))
    parts[f"earring{side}"] = ball(0.035, (side * 0.42, -0.01, 1.33), (6, 4), name="earring", paint=solid("#c8364f"))
    bm = box(0.11, 0.025, 0.025, (side * 0.15, -0.4, 1.66), 0.006)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector((side * 0.15, -0.4, 1.66)), matrix=Matrix.Rotation(math.radians(side * -8), 3, "Y"))
    parts[f"brow{side}"] = mesh("brow", bm, solid("#cfc6ba"))
    parts[f"spark{side}"] = ball(0.014, (side * 0.15 + 0.016, -0.43, 1.54), (5, 4), name="spark", paint=solid("#ffffff"))
for k in range(9):  # curls peeking out under the brim
    a = math.radians(-200 + k * 27)
    parts[f"curl{k}"] = ball(0.085, (math.cos(a) * 0.4, math.sin(a) * 0.4 + 0.04, 1.7), (7, 5), name="curl", paint=solid(HAIR))
for k in range(5):  # a little flower on the hat band
    a = k / 5 * 2 * math.pi
    parts[f"petal{k}"] = ball(0.05, (-0.3 + math.cos(a) * 0.055, -0.29, 1.86 + math.sin(a) * 0.055), (6, 4), (1, 0.4, 1), "petal", solid("#fff1f5"))
parts["flower"] = ball(0.035, (-0.3, -0.31, 1.86), (6, 4), (1, 0.5, 1), "flower", solid("#f2c24f"))
# the other arm rests on the apron
sh = Vector((-0.5, -0.05, 0.8))
hd = Vector((-0.3, -0.62, 0.42))
d = hd - sh
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.12, radius2=0.1, depth=d.length,
                      matrix=Matrix.Translation(sh + d / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4())
parts["armL"] = mesh("armL", bm, solid(DRESS))
parts["handL"] = ball(0.1, tuple(hd), (8, 6), name="handL", paint=solid(SKIN))

# Poses: a raised hand holding a lollipop (wave), or the lollipop held up high (cheer).
def arm(pose):
    objs = []
    if pose == "talk":
        hand = (0.62, -0.38, 0.95)
    elif pose == "point":
        hand = (0.86, -0.42, 1.0)
    else:
        hand = (0.64, -0.3, 1.55)
    shoulder = Vector((0.48, -0.05, 0.82))
    d = Vector(hand) - shoulder
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.12, radius2=0.1, depth=d.length,
                          matrix=Matrix.Translation(shoulder + d / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4())
    objs.append(mesh("arm", bm, solid(DRESS)))
    objs.append(ball(0.1, hand, (8, 6), name="hand", paint=solid(SKIN)))
    stick_top = Vector(hand) + Vector((0.02, 0, 0.42))
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.02, radius2=0.02, depth=0.5, matrix=Matrix.Translation(Vector(hand) + Vector((0.01, 0, 0.2))))
    objs.append(mesh("stick", bm, solid("#fbf6ee")))
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=12, radius1=0.2, radius2=0.2, depth=0.06,
                          matrix=Matrix.Translation(stick_top) @ Matrix.Rotation(math.pi / 2, 4, "X"))

    def pop(f, c0=stick_top):
        if abs(f.normal.y) < 0.5:
            return srgb("#c8364f", 0.85)
        c = f.center
        a = math.atan2(c.z - c0.z, c.x - c0.x) % (2 * math.pi)
        return srgb("#c8364f") if int(a / (2 * math.pi) * 12) % 2 == 0 else srgb("#fffaf2")

    objs.append(mesh("pop", bm, pop))
    return objs


world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.95, 0.93, 0.9, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.0
sun.rotation_euler = (math.radians(50), math.radians(-10), math.radians(-25))
scene.collection.objects.link(sun)
rim = bpy.data.objects.new("rim", bpy.data.lights.new("rim", "SUN"))  # a warm back light outlines her
rim.data.energy = 2.2
rim.data.color = (1.0, 0.92, 0.82)
rim.rotation_euler = (math.radians(-60), math.radians(30), math.radians(160))
scene.collection.objects.link(rim)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.data.type = "ORTHO"
cam.data.ortho_scale = 2.45
scene.collection.objects.link(cam)
scene.camera = cam
target = Vector((0.12, 0, 1.1))
yaw, pitch = math.radians(-78), math.radians(8)
d = Vector((math.cos(pitch) * math.cos(yaw), math.cos(pitch) * math.sin(yaw), math.sin(pitch)))
cam.location = target + d * 10
cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
scene.render.engine = "BLENDER_EEVEE"
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = -0.2
scene.render.resolution_x, scene.render.resolution_y = 480, 544
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 88

poses = {}
for pose in ("talk", "point", "cheer"):
    poses[pose] = arm(pose)
for pose, objs in poses.items():
    for p, o in poses.items():
        for x in o:
            x.hide_render = p != pose
    scene.render.filepath = os.path.join(OUT, f"granny-{pose}.webp")
    bpy.ops.render.render(write_still=True)

# review sheet: the three poses side by side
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
