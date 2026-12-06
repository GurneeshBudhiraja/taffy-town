# Shared Blender helpers and furniture for the Lunch Bunch art.
# Material names tell the game how to draw each part:
#   ink          plain paper, ink lines only
#   pen-<name>   coloured with that sketch pen
#   dark         filled with black pen
#   glass        window glass (not drawn; the view outside shows through)
#   sky          the view outside the window (no ink lines)
#   guest-body   recoloured per guest by the game
import math

import bmesh
import bpy

MATS = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()


def mat(name):
    if name not in MATS:
        m = bpy.data.materials.new(name)
        m.diffuse_color = (1, 1, 1, 1)
        MATS[name] = m
    return MATS[name]


def finish(obj, material, bevel=0.0, smooth=False, segments=1, parent=None):
    obj.data.materials.clear()
    obj.data.materials.append(mat(material))
    if bevel > 0:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = 'ANGLE'
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    if smooth:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    else:
        bpy.ops.object.shade_flat()
    obj.select_set(False)
    if parent is not None:
        obj.parent = parent
    return obj


def box(name, c, s, material='ink', bevel=0.006, rot=(0, 0, 0), parent=None, segments=1, smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, material, bevel, parent=parent, segments=segments, smooth=smooth)


def cyl(name, c, r1, r2, h, material='ink', verts=20, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h, location=c, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    return finish(o, material, smooth=True, parent=parent)


def ball(name, c, s, material, segs=16, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=max(6, segs // 2), radius=1, location=c, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, material, smooth=True, parent=parent)


def ring(name, c, R, r, material, rot=(0, 0, 0), half=None, parent=None, segs=24):
    """A torus; half='top'/'bottom'/'right' keeps only that half (smiles, frowns, cup handles)."""
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=segs, minor_segments=8, location=(0, 0, 0))
    o = bpy.context.active_object
    o.name = name
    if half:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        test = {'top': lambda v: v.co.y < -0.001, 'bottom': lambda v: v.co.y > 0.001, 'right': lambda v: v.co.x < -0.001}[half]
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if test(v)], context='VERTS')
        bm.to_mesh(o.data)
        bm.free()
    o.rotation_euler = rot
    o.location = c
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    return finish(o, material, smooth=True, parent=parent)


def anchor(name, c, facing):
    """An empty marking where a guest stands or sits. `facing` is the direction (radians, 0 = -Y, towards the camera)."""
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=c, rotation=(0, 0, facing))
    o = bpy.context.active_object
    o.name = name
    return o


def face_angle(fx, fy):
    """Rotation that turns a guest (who faces -Y) to face direction (fx, fy)."""
    return math.atan2(fx, -fy)


# ---------------------------------------------------------------------------------------------
# Furniture. `forward` is the direction the sitter faces, as an angle where 0 means +Y.

def _rotxy(x, y, a):
    c, s = math.cos(a), math.sin(a)
    return x * c - y * s, x * s + y * c


def chair(name, x, y, forward, cushion='pen-red'):
    def at(px, py, pz):
        dx, dy = _rotxy(px, py, forward)
        return (x + dx, y + dy, pz)

    box(f'{name}-seat', at(0, 0, 0.45), (0.42, 0.4, 0.035), 'ink', bevel=0.008, rot=(0, 0, forward))
    if cushion:
        box(f'{name}-cushion', at(0, 0, 0.48), (0.36, 0.34, 0.035), cushion, bevel=0.012, rot=(0, 0, forward))
    for i, (px, py) in enumerate([(-0.18, -0.17), (0.18, -0.17), (-0.18, 0.17), (0.18, 0.17)]):
        cyl(f'{name}-leg{i}', at(px, py, 0.22), 0.018, 0.015, 0.45, 'ink', verts=8)
    for i, px in enumerate([-0.18, 0.18]):
        cyl(f'{name}-post{i}', at(px, -0.18, 0.7), 0.017, 0.017, 0.52, 'ink', verts=8)
    for i, pz in enumerate([0.68, 0.8, 0.92]):
        box(f'{name}-slat{i}', at(0, -0.18, pz), (0.36, 0.02, 0.05), 'ink', bevel=0.005, rot=(0, 0, forward))
    box(f'{name}-stretch', at(0, 0.17, 0.16), (0.36, 0.015, 0.02), 'ink', bevel=0, rot=(0, 0, forward))
    fx, fy = _rotxy(0, 1, forward)
    return anchor(f'seat-{name}', at(0, 0.02, 0.5 if cushion else 0.47), face_angle(fx, fy))


def stool(name, x, y, forward, top='pen-green'):
    cyl(f'{name}-top', (x, y, 0.7), 0.17, 0.17, 0.05, top, verts=20)
    for i in range(3):
        a = i * 2.094 + 0.3
        cyl(f'{name}-leg{i}', (x + math.cos(a) * 0.12, y + math.sin(a) * 0.12, 0.34), 0.016, 0.014, 0.68, 'ink', verts=8)
    ring(f'{name}-foot', (x, y, 0.26), 0.12, 0.01, 'ink')
    fx, fy = _rotxy(0, 1, forward)
    return anchor(f'seat-{name}', (x, y, 0.73), face_angle(fx, fy))


def table(name, x, y, w, d, top='pen-brown', round_top=False):
    if round_top:
        cyl(f'{name}-top', (x, y, 0.74), w / 2, w / 2, 0.04, top, verts=28)
        cyl(f'{name}-stem', (x, y, 0.38), 0.035, 0.035, 0.7, 'ink', verts=10)
        cyl(f'{name}-foot', (x, y, 0.02), 0.22, 0.24, 0.04, 'ink', verts=20)
        return
    box(f'{name}-top', (x, y, 0.74), (w, d, 0.04), top, bevel=0.008)
    for i, (sx, sy) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
        cyl(f'{name}-leg{i}', (x + sx * (w / 2 - 0.05), y + sy * (d / 2 - 0.05), 0.36), 0.025, 0.02, 0.72, 'ink', verts=10)
    box(f'{name}-apron-a', (x, y - d / 2 + 0.05, 0.68), (w - 0.12, 0.025, 0.07))
    box(f'{name}-apron-b', (x, y + d / 2 - 0.05, 0.68), (w - 0.12, 0.025, 0.07))


def cup(name, x, y, z, colour='pen-blue'):
    cyl(f'{name}-saucer', (x, y, z + 0.006), 0.07, 0.055, 0.012, 'ink', verts=20)
    cyl(f'{name}-cup', (x, y, z + 0.05), 0.042, 0.034, 0.075, colour, verts=20)
    cyl(f'{name}-drink', (x, y, z + 0.087), 0.038, 0.038, 0.004, 'pen-brown', verts=20)
    ring(f'{name}-handle', (x + 0.05, y, z + 0.055), 0.024, 0.007, colour, rot=(math.pi / 2, 0, 0), half='right')


def plate(name, x, y, z, food='sandwich', rot=0.3):
    cyl(f'{name}-plate', (x, y, z + 0.009), 0.12, 0.1, 0.018, 'ink', verts=24)
    if food == 'sandwich':
        box(f'{name}-bread-a', (x, y, z + 0.03), (0.14, 0.1, 0.024), 'pen-yellow', bevel=0.01, rot=(0, 0, rot))
        box(f'{name}-lettuce', (x, y, z + 0.047), (0.15, 0.11, 0.008), 'pen-green', bevel=0.003, rot=(0, 0, rot + 0.03))
        box(f'{name}-bread-b', (x, y, z + 0.066), (0.14, 0.1, 0.024), 'pen-yellow', bevel=0.01, rot=(0, 0, rot))
    elif food == 'noodles':
        cyl(f'{name}-bowl', (x, y, z + 0.05), 0.09, 0.06, 0.07, 'pen-red', verts=20)
        cyl(f'{name}-soup', (x, y, z + 0.082), 0.084, 0.084, 0.004, 'pen-orange', verts=20)
        cyl(f'{name}-chop-a', (x + 0.02, y, z + 0.1), 0.004, 0.004, 0.22, 'ink', verts=6, rot=(0.2, 1.2, 0.4))
    elif food == 'cake':
        cyl(f'{name}-cake', (x, y, z + 0.05), 0.05, 0.05, 0.06, 'pen-pink', verts=3, rot=(0, 0, rot))
        ball(f'{name}-cherry', (x, y, z + 0.095), (0.015, 0.015, 0.015), 'pen-red', segs=8)


def plant(name, x, y, scale=1.0, pot='pen-orange'):
    s = scale
    cyl(f'{name}-pot', (x, y, 0.18 * s), 0.17 * s, 0.13 * s, 0.36 * s, pot, verts=18)
    cyl(f'{name}-soil', (x, y, 0.355 * s), 0.155 * s, 0.155 * s, 0.01, 'pen-brown', verts=18)
    for i in range(9):
        a = i * 0.7
        r = (0.12 + (i % 3) * 0.05) * s
        leaf = ball(f'{name}-leaf{i}', (x + math.cos(a) * r, y + math.sin(a) * r, (0.55 + (i % 4) * 0.12) * s), (0.06 * s, 0.03 * s, 0.17 * s), 'pen-green', segs=10)
        leaf.rotation_euler = (math.sin(a) * 0.6, -math.cos(a) * 0.6, a)


def window(name, x0, x1, z0, z1, wall_y, outside=True, fw=0.06, bar=0.035):
    """Frame, cross bars, sill, glass and a small view of the street behind it. The wall must already have the hole."""
    fy = wall_y + 0.02
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    box(f'{name}-frame-l', (x0 + fw / 2, fy, cz), (fw, 0.12, z1 - z0))
    box(f'{name}-frame-r', (x1 - fw / 2, fy, cz), (fw, 0.12, z1 - z0))
    box(f'{name}-frame-t', (cx, fy, z1 - fw / 2), (x1 - x0, 0.12, fw))
    box(f'{name}-frame-b', (cx, fy, z0 + fw / 2), (x1 - x0, 0.12, fw))
    box(f'{name}-bar-v', (cx, fy, cz), (bar, 0.05, z1 - z0))
    box(f'{name}-bar-h', (cx, fy, cz + 0.05), (x1 - x0, 0.05, bar))
    box(f'{name}-sill', (cx, wall_y - 0.11, z0 - 0.02), (x1 - x0 + 0.16, 0.2, 0.04))
    box(f'{name}-glass', (cx, fy + 0.01, cz), (x1 - x0 - 0.02, 0.005, z1 - z0 - 0.02), 'glass', bevel=0)
    if outside:
        box(f'{name}-sky', (cx, wall_y + 0.26, cz - 0.08), (x1 - x0 + 0.3, 0.02, z1 - z0 + 0.12), 'sky', bevel=0)


def wall_with_holes(name, c, s, holes):
    """A wall box with rectangular window holes: holes = [(cx, cz, w, h)] along the wall's long axis (X)."""
    w = box(name, c, s, bevel=0)
    for i, (hx, hz, hw, hh) in enumerate(holes):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(hx, c[1], hz))
        cutter = bpy.context.active_object
        cutter.scale = (hw, s[1] * 3, hh)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        mod = w.modifiers.new(f'hole{i}', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.object = cutter
        mod.solver = 'EXACT'
        bpy.context.view_layer.objects.active = w
        bpy.ops.object.modifier_apply(modifier=f'hole{i}')
        bpy.data.objects.remove(cutter, do_unlink=True)
    return w


def export(out):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
                              export_materials='EXPORT', export_normals=True, export_texcoords=False, export_cameras=False,
                              export_lights=False, export_extras=False)
    print('EXPORTED', out)
