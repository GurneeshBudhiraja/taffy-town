# The market: your stall as a little farmers'-market tent, in the farm's low-poly face-colour style.
# Rendered in layers from one fixed front camera so the page can stack them and put live things
# (Granny, baskets, candy) between them:
#   market-bg.webp      grass, a sandy path for shoppers, trees and far-off tents (no sky: the page draws it)
#   stall-back.webp     tent: posts, back cloth, striped roof and scalloped valance
#   stall-front.webp    the wooden counter (in front of Granny)
#   basket.webp         one wicker basket, seen a little from above
#   shopper-<k>.webp    four villagers walking to the right (side view)
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/market.py
# Prints where the counter top and the four basket spots land on stall-*.webp (fractions), for market.css.
import json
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
random.seed(5)
OUT = os.path.join(HERE, "..", "..", "src", "client", "farm", "img", "market")
os.makedirs(OUT, exist_ok=True)

RED, RED_D = "#ef5a4c", "#c8402f"
CREAM, CREAM_D = "#fff6e4", "#f1dfbd"
WOOD, WOOD_D, WOOD_L = "#c98d4e", "#a8723f", "#ddb07a"


def poly(name, pts, paint):
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in pts]
    bm.faces.new(vs)
    return mesh(name, bm, paint)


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


def ball(r, at, paint, name="ball", subdiv=2, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=r, matrix=Matrix.Translation(at) @ Matrix.Diagonal((*scale, 1)))
    return mesh(name, bm, paint)


layers = {"back": [], "front": [], "basket": [], "bg": []}

# ---------------------------------------------------------------- the tent (camera looks from -Y)
W, D = 2.1, 1.0  # half width, half depth
EAVE, APEX = 2.55, 3.55
back = layers["back"]
for x in (-W, W):
    for y in (-D, D):
        back.append(mesh("post", box(0.12, 0.12, EAVE, (x, y, EAVE / 2), 0.02), two_tone("#f7efe2", "#e2d4bb")))
# back cloth with soft stripes
for k in range(12):
    x0 = -W + k * (2 * W / 12)
    back.append(mesh("cloth", box(2 * W / 12, 0.04, EAVE - 0.1, (x0 + W / 12, D, EAVE / 2 + 0.05)), solid(CREAM if k % 2 else "#ffe9c4")))
# pyramid roof in wedges, alternating red and cream
N = 10
apex = Vector((0, 0, APEX))
corners = [Vector((-W - 0.15, -D - 0.15, EAVE)), Vector((W + 0.15, -D - 0.15, EAVE)), Vector((W + 0.15, D + 0.15, EAVE)), Vector((-W - 0.15, D + 0.15, EAVE))]
for side in range(4):
    a, b = corners[side], corners[(side + 1) % 4]
    for k in range(N):
        p, q = a.lerp(b, k / N), a.lerp(b, (k + 1) / N)
        back.append(poly("roof", [p, q, apex], solid(RED if k % 2 == 0 else CREAM, 1.0 if side != 0 else 1.0)))
back.append(ball(0.13, (0, 0, APEX + 0.08), solid("#ffc83a"), "knob"))
back.append(mesh("mast", box(0.04, 0.04, 0.5, (0, 0, APEX + 0.35)), solid("#a8723f")))
back.append(poly("flag", [(0.02, 0, APEX + 0.58), (0.42, 0, APEX + 0.48), (0.02, 0, APEX + 0.38)], solid(RED)))
# scalloped valance along the front and the sides
for side, (a, b) in enumerate([(corners[0], corners[1]), (corners[1], corners[2]), (corners[3], corners[0])]):
    n = 10 if side == 0 else 5
    for k in range(n):
        p, q = a.lerp(b, k / n), a.lerp(b, (k + 1) / n)
        mid = (p + q) / 2
        half = (q - p) / 2
        pts = [p, q]
        drop = 0.26
        for s in range(9):
            t = s / 8 * math.pi
            pts.append(mid + half * math.cos(t) + Vector((0, 0, -drop - math.sin(t) * 0.18)))
        pts = [q, p] + pts[2:][::-1][::-1]
        ring = [p, q] + [mid + half * math.cos(s / 8 * math.pi) + Vector((0, 0, -drop - math.sin(s / 8 * math.pi) * 0.18)) for s in range(9)]
        # order: p -> down around the scallop -> q
        outline = [p] + ring[2:][::-1] + [q]
        outline = [p] + [mid - half * math.cos(s / 8 * math.pi) + Vector((0, 0, -drop - math.sin(s / 8 * math.pi) * 0.18)) for s in range(9)] + [q]
        back.append(poly("val", outline, solid(RED if k % 2 == 0 else CREAM)))
# a string of little lights under the valance
for k in range(9):
    x = -1.8 + k * 0.45
    back.append(ball(0.05, (x, -D - 0.1, EAVE - 0.55 - 0.06 * math.sin(k / 8 * math.pi)), solid(["#ffd23f", "#ff8fb1", "#8be05a", "#7fd0ff"][k % 4]), "bulb", 1))

# ---------------------------------------------------------------- the counter (in front)
front = layers["front"]
CW, CH, CY = 1.95, 1.05, -D - 0.05
for k in range(4):
    z = k * (CH / 4)
    front.append(mesh("plank", box(2 * CW, 0.5, CH / 4 - 0.02, (0, CY, z + CH / 8), 0.015), two_tone(WOOD if k % 2 else "#c3864a", WOOD_D)))
front.append(mesh("top", box(2 * CW + 0.16, 0.72, 0.1, (0, CY + 0.05, CH + 0.05), 0.02), two_tone(WOOD_L, WOOD)))
# a cream cloth with a red hem draped over the front
front.append(mesh("cloth", box(2 * CW - 0.4, 0.04, 0.42, (0, CY - 0.27, CH - 0.2)), solid(CREAM)))
for k in range(12):
    x = -CW + 0.2 + (k + 0.5) * ((2 * CW - 0.4) / 12)
    front.append(ball(0.09, (x, CY - 0.29, CH - 0.42), solid(RED), "hem", 1, (1, 0.4, 0.7)))
for x in (-CW + 0.08, CW - 0.08):
    front.append(mesh("leg", box(0.16, 0.56, CH, (x, CY, CH / 2), 0.02), two_tone(WOOD_D, "#8a5a2b")))

# ---------------------------------------------------------------- a basket (alone, centred at the origin)
bk = layers["basket"]
prof = [(0.0, 0.0), (0.32, 0.0), (0.4, 0.06), (0.47, 0.2), (0.5, 0.32), (0.5, 0.36), (0.46, 0.36), (0.44, 0.06), (0.0, 0.06)]
def weave(f):
    inner = (f.center - Vector((0, 40, f.center.z))).dot(f.normal) < 0
    return srgb("#9a6431" if inner else ("#d39a5a" if int((f.center.z + 0.01) * 22) % 2 else "#b97b3f"), 0.96 + random.uniform(0, 0.06))


bk.append(lathe(prof, 18, weave, "basket", at=(0, 40, 0)))
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=False, segments=18, radius1=0.53, radius2=0.53, depth=0.07, matrix=Matrix.Translation((0, 40, 0.36)))
bk.append(mesh("rim", bm, solid("#a8723f")))
bk.append(lathe([(0.0, 0.07), (0.43, 0.07), (0.43, 0.075), (0.0, 0.075)], 18, solid("#7a4f27"), "floor", at=(0, 40, 0)))

# ---------------------------------------------------------------- the background: grass, path, trees, far tents
bg = layers["bg"]
G = 30
bg.append(mesh("grass", box(80, 60, 0.2, (0, 22, -0.1)), solid("#7fcf52")))
bg.append(mesh("path", box(80, 3.2, 0.05, (0, 8.5, 0.02)), solid("#f1d49a")))
for k in range(40):
    x = -40 + k * 2 + random.uniform(-0.5, 0.5)
    bg.append(mesh("edge", box(1.6, 0.25, 0.06, (x, 6.85 + random.uniform(-0.05, 0.05), 0.03)), solid("#e4c07f")))
# tufts and flowers on the near grass
for k in range(70):
    x, y = random.uniform(-14, 14), random.uniform(-3, 6.2)
    if random.random() < 0.3:
        bg.append(ball(0.07, (x, y, 0.07), solid(random.choice(["#ffffff", "#ffd23f", "#ff8fb1"])), "flower", 1))
    else:
        bg.append(ball(0.16, (x, y, 0.06), solid("#69bb43"), "tuft", 1, (1, 1, 0.6)))
# far tents along the back of the path
for k, (x, col) in enumerate([(-11, "#5aa9e6"), (-6.5, "#8be05a"), (6.5, "#ffc83a"), (11, "#c78bf0"), (-15.5, "#ff8fb1"), (15.5, "#5cc39a")]):
    y = 12.2
    s = 0.75
    bg.append(mesh("ftent", box(2.6 * s, 1.6 * s, 1.5 * s, (x, y, 0.75 * s), 0.02), two_tone("#fff6e4", "#f1dfbd")))
    a = Vector((x, y, 2.6 * s))
    cs = [Vector((x - 1.5 * s, y - 1.0 * s, 1.5 * s)), Vector((x + 1.5 * s, y - 1.0 * s, 1.5 * s)), Vector((x + 1.5 * s, y + 1.0 * s, 1.5 * s)), Vector((x - 1.5 * s, y + 1.0 * s, 1.5 * s))]
    for side in range(4):
        p0, p1 = cs[side], cs[(side + 1) % 4]
        for j in range(6):
            bg.append(poly("froof", [p0.lerp(p1, j / 6), p0.lerp(p1, (j + 1) / 6), a], solid(col if j % 2 == 0 else "#fff6e4")))
# round trees and pines behind
for k in range(26):
    x = -20 + k * 1.6 + random.uniform(-0.4, 0.4)
    y = 15 + random.uniform(0, 3)
    if abs(x) < 3.5 or random.random() < 0.35:
        h = random.uniform(1.6, 2.4)
        bg.append(mesh("trunk", box(0.3, 0.3, h * 0.5, (x, y, h * 0.25)), solid("#8a5a2b")))
        bg.append(ball(random.uniform(1.0, 1.4), (x, y, h * 0.5 + 0.8), solid(random.choice(["#5fb23a", "#4fa32f", "#6cc244"])), "crown", 1))
    else:
        h = random.uniform(2.2, 3.2)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=0.9, radius2=0.0, depth=h, matrix=Matrix.Translation((x, y, h / 2 + 0.3)))
        bg.append(mesh("pine", bm, solid(random.choice(["#3f9e5a", "#358a4c"]))))
# bunting across the path on two poles
for x in (-8.5, 8.5):
    bg.append(mesh("pole", box(0.14, 0.14, 4.2, (x, 10.3, 2.1)), solid("#f7efe2")))
for k in range(30):
    t = k / 29
    x = -8.5 + 17 * t
    z = 4.0 - math.sin(t * math.pi) * 0.9
    c = ["#ef5a4c", "#ffd23f", "#5aa9e6", "#8be05a", "#ff8fb1"][k % 5]
    bg.append(poly("flag", [(x - 0.22, 10.3, z), (x + 0.22, 10.3, z), (x, 10.3, z - 0.45)], solid(c)))

# ---------------------------------------------------------------- shoppers (each alone, walking to +X)
SKIN = ["#f6c9a0", "#d9a074", "#a8704a", "#f2d2b6"]
OUTFIT = [("#5aa9e6", "#2f5f99", "#7a4a2a"), ("#ff8fb1", "#7a4fa0", "#2b2b2b"), ("#8be05a", "#3a6e2a", "#f2c24f"), ("#ffc83a", "#c8402f", "#5a3415")]
shoppers = []
for k in range(4):
    top, legs, hair = OUTFIT[k]
    ox = 100 + k * 10
    g = []
    for dy, lean in ((-0.1, 0.25), (0.1, -0.25)):
        leg = mesh("leg", box(0.16, 0.16, 0.55, (0, 0, 0.27), 0.03), solid(legs))
        leg.location = (ox, dy, 0.55)
        leg.rotation_euler = (0, lean, 0)
        leg.data.transform(Matrix.Translation((0, 0, -0.55)))
        g.append(leg)
    body = lathe([(0.0, 0.5), (0.28, 0.52), (0.33, 0.75), (0.3, 1.05), (0.2, 1.2), (0.0, 1.22)], 10, solid(top), "body", at=(ox, 0, 0))
    g.append(body)
    g.append(ball(0.32, (ox + 0.03, 0, 1.5), solid(SKIN[k]), "head", 2))
    g.append(ball(0.34, (ox - 0.06, 0, 1.6), solid(hair), "hair", 2, (1, 1, 0.72)))
    g.append(ball(0.06, (ox + 0.34, -0.0, 1.47), solid(SKIN[k]), "nose", 1))
    g.append(ball(0.04, (ox + 0.27, -0.16, 1.55), solid("#2b1a12"), "eye", 1))
    g.append(ball(0.06, (ox + 0.2, -0.22, 1.42), solid("#ff9a8a"), "cheek", 1, (1, 0.4, 0.7)))
    # a tote with a lollipop sticking out
    g.append(mesh("bag", box(0.26, 0.1, 0.24, (ox + 0.02, -0.36, 0.62), 0.03), solid(["#fff6e4", "#ffd23f", "#ef5a4c", "#fff6e4"][k])))
    g.append(mesh("stick", box(0.03, 0.03, 0.3, (ox + 0.06, -0.36, 0.86)), solid("#fff6e4")))
    g.append(ball(0.1, (ox + 0.06, -0.36, 1.03), solid(["#ef5a4c", "#5aa9e6", "#c78bf0", "#8be05a"][k]), "pop", 1, (1, 0.4, 1)))
    shoppers.append(g)
for k, g in enumerate(shoppers):
    layers[f"shopper-{k}"] = g

# ---------------------------------------------------------------- lights and render
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.95, 0.93, 0.9, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.0
sun.rotation_euler = (math.radians(38), math.radians(-12), math.radians(-30))
scene.collection.objects.link(sun)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.engine = "BLENDER_EEVEE"
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = -0.3
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 88
everything = [o for g in layers.values() for o in g]


def show(names):
    keep = {id(o) for n in names for o in layers[n]}
    for o in everything:
        o.hide_render = id(o) not in keep


def aim(pitch_deg, target):
    p = math.radians(pitch_deg)
    d = Vector((0, -math.cos(p), math.sin(p)))  # from target towards the camera
    rot = (-d).to_track_quat("-Z", "Y")
    return d, rot, rot @ Vector((1, 0, 0)), rot @ Vector((0, 1, 0))


def ortho(names, pitch, res, path, pad=1.04, report=None):
    show(names)
    bpy.context.view_layer.update()
    d, rot, right, up = aim(pitch, Vector())
    pts = [o.matrix_world @ Vector(c) for n in names for o in layers[n] for c in o.bound_box]
    xs, ys = [p.dot(right) for p in pts], [p.dot(up) for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    aspect = res[0] / res[1]
    size = (max(w, h * aspect) if aspect >= 1 else max(w / aspect, h)) * pad
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = size
    depth = (sum(pts, Vector()) / len(pts)).dot(d)
    cam.location = right * cx + up * cy + d * (depth + 30)
    cam.rotation_euler = rot.to_euler()
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    if report is not None:
        hgt = size / aspect if aspect >= 1 else size
        size = size if aspect >= 1 else size * aspect

        def frac(p):
            return round((p.dot(right) - cx) / size + 0.5, 4), round(0.5 - (p.dot(up) - cy) / hgt, 4)

        return {k: frac(Vector(v)) for k, v in report.items()}
    return None


PITCH = 9
spots = {f"slot{k}": (-CW + (k + 0.5) * (2 * CW / 4), CY + 0.05, CH + 0.1) for k in range(4)}
spots.update({"topL": (-CW - 0.08, CY - 0.31, CH + 0.1), "topR": (CW + 0.08, CY - 0.31, CH + 0.1), "granny": (0, D - 0.4, CH + 0.1)})
where = ortho(["back", "front"], PITCH, (1000, 940), os.path.join(HERE, "renders", "stall-full.webp"), report=spots)
ortho(["back", "front"], PITCH, (1000, 940), os.path.join(OUT, "stall-back.webp")) if False else None
# Same framing for the separate layers: render with the frame of back+front, hiding the other part.
show(["back"])
scene.render.filepath = os.path.join(OUT, "stall-back.webp")
bpy.ops.render.render(write_still=True)
show(["front"])
scene.render.filepath = os.path.join(OUT, "stall-front.webp")
bpy.ops.render.render(write_still=True)
print("MARKET_SPOTS " + json.dumps(where))

ortho(["basket"], 30, (240, 170), os.path.join(OUT, "basket.webp"), pad=1.02)
for k in range(4):
    p = math.radians(2)
    d, rot, right, up = aim(2, Vector())
    ortho([f"shopper-{k}"], 2, (120, 220), os.path.join(OUT, f"shopper-{k}.webp"), pad=1.05)

# background: a perspective view over the grass to the path and the far tents
show(["bg"])
cam.data.type = "PERSP"
cam.data.lens = 30
cam.location = (0, -9, 4.2)
cam.rotation_euler = (math.radians(74), 0, 0)
scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
scene.render.filepath = os.path.join(OUT, "market-bg.webp")
bpy.ops.render.render(write_still=True)

# review sheet
scene.render.film_transparent = False
scene.render.image_settings.file_format = "PNG"
show(["bg"])
scene.render.resolution_x, scene.render.resolution_y = 800, 500
scene.render.filepath = os.path.join(HERE, "renders", "market-bg.png")
bpy.ops.render.render(write_still=True)
