# Taffy Town UI sprites: the delivery truck (in a few paint colours) and a crate, built as low-poly
# models with face colours like the farm, rendered from a fixed three-quarter view with a
# transparent background.
# Run:  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/models/sprites.py
# Writes src/client/farm/img/truck-<paint>.webp, crate.webp and tools/models/renders/sprites.png
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "src", "client", "farm", "img")
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

MAT = bpy.data.materials.new("flat")
try:
    MAT.use_nodes = True
except Exception:
    pass
nt = MAT.node_tree
bsdf = nt.nodes["Principled BSDF"]
ca = nt.nodes.new("ShaderNodeVertexColor")
ca.layer_name = "Col"
nt.links.new(ca.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 0.75


def srgb(h, k=1.0):
    h = h.lstrip("#")
    return tuple(min(1.0, int(h[i : i + 2], 16) / 255 * k) for i in (0, 2, 4))


def mesh(name, bm, paint, parent=None):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    col = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    for poly in me.polygons:
        c = paint(poly)
        for li in poly.loop_indices:
            col.data[li].color_srgb = (*c, 1.0)
    me.color_attributes.active_color = col
    me.polygons.foreach_set("use_smooth", [False] * len(me.polygons))
    me.materials.append(MAT)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o


def box(sx, sy, sz, at, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((sx, sy, sz)), verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES", profile=0.5)
    bmesh.ops.translate(bm, vec=Vector(at), verts=bm.verts)
    return bm


def solid(h, k=1.0):
    return lambda f: srgb(h, k)


def two_tone(main, edge):
    """Bevel faces (not facing straight along an axis) get the edge colour."""

    def paint(f):
        n = f.normal
        return srgb(main) if max(abs(n.x), abs(n.y), abs(n.z)) > 0.95 else srgb(edge)

    return paint


# ---------------------------------------------------------------- the truck (faces +X)
PAINTS = {
    "rose": ("#e8607a", "#c4475f"),
    "mint": ("#5cc39a", "#3f9e7b"),
    "butter": ("#f2c24f", "#d39f2b"),
    "sky": ("#5aa9e6", "#3d88c4"),
}


def build_truck(paint, edge):
    root = bpy.data.objects.new("truck", None)
    scene.collection.objects.link(root)
    parts = []
    # chassis and bumpers
    parts.append(mesh("chassis", box(2.5, 0.92, 0.16, (0.0, 0, 0.34)), solid("#3a3533"), root))
    parts.append(mesh("bumper_f", box(0.12, 1.0, 0.18, (1.28, 0, 0.36), 0.03), solid("#d9d3c7"), root))
    parts.append(mesh("bumper_b", box(0.1, 0.96, 0.16, (-1.26, 0, 0.36), 0.03), solid("#d9d3c7"), root))
    # cab: a box with the top-front edge pulled back for the windscreen
    bm = box(0.8, 1.0, 0.82, (0.82, 0, 0.83), 0.05)
    for v in bm.verts:
        if v.co.z > 1.1 and v.co.x > 0.9:
            v.co.x -= 0.26
    parts.append(mesh("cab", bm, two_tone("#f7f0e3", "#e2d7c3"), root))
    # windows
    bm = box(0.04, 0.82, 0.34, (1.1, 0, 1.06))
    bmesh.ops.rotate(bm, cent=Vector((1.1, 0, 1.06)), matrix=Matrix.Rotation(math.radians(-38), 3, "Y"), verts=bm.verts)
    parts.append(mesh("windscreen", bm, solid("#3d5266"), root))
    for side in (-1, 1):
        parts.append(mesh("window", box(0.42, 0.04, 0.3, (0.8, side * 0.505, 1.04)), solid("#3d5266"), root))
    # lights
    for side in (-1, 1):
        parts.append(mesh("lamp", box(0.05, 0.16, 0.1, (1.24, side * 0.34, 0.58)), solid("#fff1b8"), root))
    # cargo box in the paint colour, with a cream band and a lollipop badge on each side
    parts.append(mesh("cargo", box(1.62, 1.08, 1.08, (-0.42, 0, 0.98), 0.06), two_tone(paint, edge), root))
    parts.append(mesh("band", box(1.64, 1.1, 0.14, (-0.42, 0, 0.62)), solid("#fbf6ee"), root))
    parts.append(mesh("roof", box(1.5, 0.96, 0.06, (-0.42, 0, 1.55), 0.02), solid("#fbf6ee"), root))
    for side in (-1, 1):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=12, radius1=0.3, radius2=0.3, depth=0.04,
                              matrix=Matrix.Translation((-0.42, side * 0.56, 1.02)) @ Matrix.Rotation(math.pi / 2, 4, "X"))

        def badge(f):
            n = f.normal
            if abs(n.y) < 0.5:
                return srgb("#fbf6ee")
            c = f.center
            a = math.atan2(c.z - 1.02, c.x + 0.42) % (2 * math.pi)
            return srgb("#c8364f") if int(a / (2 * math.pi) * 12) % 2 == 0 else srgb("#fbf6ee")

        parts.append(mesh("badge", bm, badge, root))
    # a big lollipop on the roof
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.035, radius2=0.035, depth=0.4, matrix=Matrix.Translation((-0.3, 0, 1.78)))
    parts.append(mesh("stick", bm, solid("#fbf6ee"), root))
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=12, radius1=0.26, radius2=0.26, depth=0.1,
                          matrix=Matrix.Translation((-0.3, 0, 2.1)) @ Matrix.Rotation(math.pi / 2, 4, "X"))

    def pop(f):
        n = f.normal
        if abs(n.y) < 0.5:
            return srgb(paint, 0.85)
        c = f.center
        a = math.atan2(c.z - 2.1, c.x + 0.3) % (2 * math.pi)
        return srgb(paint) if int(a / (2 * math.pi) * 12) % 2 == 0 else srgb("#fffaf2")

    parts.append(mesh("pop", bm, pop, root))
    # wheels
    for x in (0.78, -0.86):
        for side in (-1, 1):
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.26, radius2=0.26, depth=0.2,
                                  matrix=Matrix.Translation((x, side * 0.46, 0.26)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
            parts.append(mesh("tyre", bm, solid("#2a2726"), root))
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.12, radius2=0.12, depth=0.04,
                                  matrix=Matrix.Translation((x, side * 0.57, 0.26)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
            parts.append(mesh("hub", bm, solid("#d9d3c7"), root))
    return root, parts


def build_crate():
    root = bpy.data.objects.new("crate", None)
    scene.collection.objects.link(root)
    parts = [mesh("crate", box(0.9, 0.9, 0.62, (0, 0, 0.31), 0.06), two_tone("#d39a5c", "#a8723f"), root)]
    for z in (0.12, 0.5):
        parts.append(mesh("slat", box(0.94, 0.94, 0.08, (0, 0, z)), solid("#b98048"), root))
    return root, parts


if __name__ == "__main__":
    # ---------------------------------------------------------------- light, camera, render
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.95, 0.93, 0.9, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.2
    sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(42), math.radians(-18), math.radians(-35))
    scene.collection.objects.link(sun)

    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 88


    def aim(target, yaw, pitch, dist=12):
        d = Vector((math.cos(pitch) * math.cos(yaw), math.cos(pitch) * math.sin(yaw), math.sin(pitch)))
        cam.location = Vector(target) + d * dist
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()


    def render(path, w, h, scale):
        scene.render.resolution_x, scene.render.resolution_y = w, h
        cam.data.ortho_scale = scale
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)


    def show(objs, on):
        for o in objs:
            o.hide_render = not on


    trucks = {}
    for name, (paint, edge) in PAINTS.items():
        trucks[name] = build_truck(paint, edge)
    crate = build_crate()
    everything = [p for _, parts in trucks.values() for p in parts] + crate[1]

    # The truck is seen from the front-right and a little above, nose toward the right of the screen.
    aim((0, 0, 0.95), math.radians(-62), math.radians(20))
    for name, (root, parts) in trucks.items():
        show(everything, False)
        show(parts, True)
        render(os.path.join(OUT, f"truck-{name}.webp"), 520, 340, 3.5)

    show(everything, False)
    show(crate[1], True)
    aim((0, 0, 0.3), math.radians(-62), math.radians(24))
    render(os.path.join(OUT, "crate.webp"), 120, 110, 1.45)

    # Contact sheet for review.
    show(everything, False)
    for i, (root, parts) in enumerate(trucks.values()):
        root.location.x = (i - 1.5) * 3.2
        show(parts, True)
    scene.render.image_settings.file_format = "PNG"
    aim((0, 0, 0.95), math.radians(-62), math.radians(20), 30)
    render(os.path.join(HERE, "renders", "sprites.png"), 1400, 420, 14)
