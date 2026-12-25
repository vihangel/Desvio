"""Builds public/models/recepcao.glb, the museum's fixed reception.

Run from the project root, without opening Blender's window:

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    -P tools/reception/build.py -- [--quick] [--preview out.png]

Light is computed once here and stored in the textures ("baked"), so the site
shows soft shadows and sunlight without paying for them on phones. The texts,
the map and the rooms are drawn by the site itself: changing them does not need
this file. Measures match RECEPTION_SPACE in src/domain/floorPlan.ts.

Coordinates below are the site's (x right, y up, z towards the entrance).
"""
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
QUICK = "--quick" in ARGS
PREVIEW = ARGS[ARGS.index("--preview") + 1] if "--preview" in ARGS else None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "models", "recepcao.glb")
SAMPLES = 32 if QUICK else 128
SIZE = 1024 if QUICK else 2048
EXPOSURE = 0.8

LEFT, RIGHT, FRONT, BACK, CORNER, H = -7.4, 10.0, 20.5, 6.0, 6.95, 6.0
DOOR_X, DOOR_HALF, DOOR_H = 5.1, 1.7, 3.1
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
to_blender = lambda x, y, z: Vector((x, -z, y))


# --- materials ---------------------------------------------------------------
def material(name, color, rough=0.9, metal=0.0, noise=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*color, 1)
        bsdf.inputs["Emission Strength"].default_value = emit
    if noise:
        coord = nodes.new("ShaderNodeTexCoord")
        tex = nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = 1.6
        tex.inputs["Detail"].default_value = 8
        ramp = nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.3
        ramp.color_ramp.elements[1].position = 0.7
        ramp.color_ramp.elements[0].color = (*[c * (1 - noise) for c in color], 1)
        ramp.color_ramp.elements[1].color = (*[min(1, c * (1 + noise)) for c in color], 1)
        links.new(coord.outputs["Object"], tex.inputs["Vector"])
        links.new(tex.outputs["Fac"], ramp.inputs["Fac"])
        links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return m


def terrazzo():
    m = material("terrazzo", (0.62, 0.55, 0.47), 0.5)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = nodes["Principled BSDF"]
    coord = nodes.new("ShaderNodeTexCoord")
    previous = None
    for scale, threshold, tint in (
        (11, 0.2, (0.42, 0.34, 0.28)),
        (17, 0.2, (0.83, 0.78, 0.7)),
        (26, 0.22, (0.5, 0.36, 0.3)),
    ):
        cells = nodes.new("ShaderNodeTexVoronoi")
        cells.inputs["Scale"].default_value = scale
        chip = nodes.new("ShaderNodeMath")
        chip.operation = "LESS_THAN"
        chip.inputs[1].default_value = threshold
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.inputs["A"].default_value = (0.62, 0.55, 0.47, 1)
        mix.inputs["B"].default_value = (*tint, 1)
        links.new(coord.outputs["Object"], cells.inputs["Vector"])
        links.new(cells.outputs["Distance"], chip.inputs[0])
        links.new(chip.outputs[0], mix.inputs["Factor"])
        if previous:
            links.new(previous.outputs["Result"], mix.inputs["A"])
        previous = mix
    links.new(previous.outputs["Result"], bsdf.inputs["Base Color"])
    return m


PLASTER = material("plaster", (0.74, 0.69, 0.62), noise=0.05)
BOARD = material("board", (0.9, 0.885, 0.86), 0.6)
STEEL = material("steel", (0.025, 0.026, 0.028), 0.5)
FLOOR = terrazzo()
WOOD = material("wood", (0.38, 0.2, 0.1), 0.6, noise=0.2)
FABRIC = material("fabric", (0.74, 0.69, 0.61), 1.0, noise=0.05)
CONCRETE = material("concrete", (0.48, 0.45, 0.41), 0.9, noise=0.08)
SOIL = material("soil", (0.06, 0.04, 0.03))
LEAF = material("leaf", (0.055, 0.2, 0.05), 0.5, noise=0.35)
LEAF_LIGHT = material("leaf-light", (0.13, 0.3, 0.06), 0.55, noise=0.3)
INK = material("ink", (0.006, 0.006, 0.006), 0.5)
ACCENT = material("accent", (1.0, 0.045, 0.014), 0.5)
PINK = material("pink", (0.62, 0.27, 0.24))
WHITE = material("white", (0.82, 0.79, 0.74))
PRINT = material("print", (0.62, 0.36, 0.3), noise=0.5)


# --- geometry helpers --------------------------------------------------------
def mesh(name, vertices, faces, mat, group):
    data = bpy.data.meshes.new(name)
    data.from_pydata([to_blender(*v) for v in vertices], [], faces)
    data.materials.append(mat)
    data.validate()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    if group:
        groups.setdefault(group, []).append(obj)
    return obj


groups = {}


def box(name, x0, x1, y0, y1, z0, z1, mat, group, matrix=None, bevel=0.0):
    corners = [
        (x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)
    ]
    if matrix:
        corners = [tuple(matrix @ Vector(c)) for c in corners]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    obj = mesh(name, corners, faces, mat, group)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments = bevel, 3
        bpy.ops.object.modifier_apply(modifier="bevel")
        bpy.ops.object.shade_smooth()
    obj.select_set(False)
    return obj


def quad(name, points, mat, group):
    """One face; points counter-clockwise seen from inside the reception."""
    return mesh(name, points, [tuple(range(len(points)))], mat, group)


# --- architecture ------------------------------------------------------------
quad(
    "floor",
    [(LEFT, 0, FRONT), (RIGHT, 0, FRONT), (RIGHT, 0, BACK + RIGHT - CORNER), (CORNER, 0, BACK), (LEFT, 0, BACK)],
    FLOOR,
    "floor",
)
# Ceiling with a long skylight above the back wall.
for a, b in ((BACK + 1.7, FRONT),):
    quad("ceiling", [(LEFT, H, a), (RIGHT, H, a), (RIGHT, H, b), (LEFT, H, b)], PLASTER, "walls")
quad("ceiling-r", [(3.4, H, BACK), (RIGHT, H, BACK), (RIGHT, H, BACK + 1.7), (3.4, H, BACK + 1.7)], PLASTER, "walls")
quad("ceiling-l", [(LEFT, H, BACK), (-3.4, H, BACK), (-3.4, H, BACK + 1.7), (LEFT, H, BACK + 1.7)], PLASTER, "walls")
# The well of the skylight.
for x, flip in ((-3.4, 1), (3.4, -1)):
    points = [(x, H, BACK), (x, H, BACK + 1.7), (x, H + 0.9, BACK + 1.7), (x, H + 0.9, BACK)]
    quad("well", points if flip < 0 else points[::-1], PLASTER, "walls")
quad("well-f", [(-3.4, H, BACK + 1.7), (3.4, H, BACK + 1.7), (3.4, H + 0.9, BACK + 1.7), (-3.4, H + 0.9, BACK + 1.7)][::-1], PLASTER, "walls")


def wall(x0, x1, y0, y1, z=BACK):
    quad("wall", [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], PLASTER, "walls")


# Back wall around the two openings. Above the right one, a recessed gallery.
D0, D1 = DOOR_X - DOOR_HALF, DOOR_X + DOOR_HALF
LEDGE, NICHE = 4.25, 3.2
wall(LEFT, -D1, 0, H)
wall(-D1, -D0, DOOR_H, H)
wall(-D0, D0, 0, H + 0.9)
wall(D0, D1, DOOR_H, LEDGE)
wall(D1, CORNER, 0, LEDGE)
quad("niche-floor", [(D0, LEDGE, BACK), (CORNER, LEDGE, BACK), (CORNER, LEDGE, NICHE), (D0, LEDGE, NICHE)], CONCRETE, "walls")
wall(D0, CORNER, LEDGE, H, NICHE)
quad("niche-l", [(D0, LEDGE, BACK), (D0, LEDGE, NICHE), (D0, H, NICHE), (D0, H, BACK)], PLASTER, "walls")
quad("niche-r", [(CORNER, LEDGE, NICHE), (CORNER, LEDGE, BACK), (CORNER, H, BACK), (CORNER, H, NICHE)], PLASTER, "walls")
quad("niche-top", [(D0, H, NICHE), (CORNER, H, NICHE), (CORNER, H, BACK), (D0, H, BACK)], PLASTER, "walls")
box("niche-art", 4.2, 5.4, 4.45, 5.75, NICHE + 0.02, NICHE + 0.07, PRINT, "props")
box("niche-art2", 5.65, 6.4, 4.45, 5.6, NICHE + 0.02, NICHE + 0.07, WHITE, "props")
# Jambs of both openings: the wall's thickness, up to the rooms' own wall.
for c in (-DOOR_X, DOOR_X):
    a, b = c - DOOR_HALF, c + DOOR_HALF
    n = BACK - 0.02
    quad("jamb", [(a, 0, BACK), (a, 0, n), (a, DOOR_H, n), (a, DOOR_H, BACK)], PLASTER, "walls")
    quad("jamb", [(b, 0, n), (b, 0, BACK), (b, DOOR_H, BACK), (b, DOOR_H, n)], PLASTER, "walls")
# Slanted wall of the map, right wall, front wall.
CZ = BACK + RIGHT - CORNER
quad("slant", [(CORNER, 0, BACK), (RIGHT, 0, CZ), (RIGHT, H, CZ), (CORNER, H, BACK)], PLASTER, "walls")
quad("right", [(RIGHT, 0, CZ), (RIGHT, 0, FRONT), (RIGHT, H, FRONT), (RIGHT, H, CZ)], PLASTER, "walls")


def front(x0, x1, y0, y1):
    quad("front", [(x1, y0, FRONT), (x0, y0, FRONT), (x0, y1, FRONT), (x1, y1, FRONT)], PLASTER, "walls")


# Entrance: glass doors in the middle of the front wall.
E = 2.6
front(LEFT, -E, 0, H)
front(E, RIGHT, 0, H)
front(-E, E, 3.2, H)
for x in (-E, -E / 2, 0, E / 2, E):
    box("mullion", x - 0.05, x + 0.05, 0, 3.2, FRONT - 0.1, FRONT + 0.02, STEEL, "props")
for y in (0.06, 2.4, 3.2):
    box("rail", -E, E, y - 0.06, y + 0.06, FRONT - 0.1, FRONT + 0.02, STEEL, "props")
# Window wall on the left: piers and black steel frames.
W0, W1, SILL, TOP = 7.6, 18.8, 0.25, 5.6


def leftwall(z0, z1, y0, y1):
    quad("left", [(LEFT, y0, z1), (LEFT, y0, z0), (LEFT, y1, z0), (LEFT, y1, z1)], PLASTER, "walls")


leftwall(BACK, W0, 0, H)
leftwall(W1, FRONT, 0, H)
leftwall(W0, W1, 0, SILL)
leftwall(W0, W1, TOP, H)
for i in range(6):
    z = W0 + (W1 - W0) * i / 5
    box("frame", LEFT - 0.12, LEFT + 0.08, SILL, TOP, z - 0.06, z + 0.06, STEEL, "props")
for y, half in ((SILL, 0.06), (3.55, 0.16), (TOP, 0.06)):
    box("frame", LEFT - 0.12, LEFT + 0.1, y - half, y + half, W0, W1, STEEL, "props")
# Steel beams above the openings and at the mezzanine's edge.
for x0, x1 in ((-D1 - 0.35, -D0), (D0, CORNER - 0.02)):
    box("beam", x0, x1, 3.12, 3.18, BACK - 0.01, BACK + 0.2, STEEL, "props")
    box("beam", x0, x1, 3.52, 3.58, BACK - 0.01, BACK + 0.2, STEEL, "props")
    box("beam", x0, x1, 3.12, 3.58, BACK - 0.01, BACK + 0.08, STEEL, "props")
box("handrail", D0, CORNER - 0.02, 5.2, 5.25, BACK + 0.02, BACK + 0.08, STEEL, "props")
# The panel that carries the name of the museum, slightly off the wall.
box("panel", -D0 + 0.02, D0 - 0.02, 0.05, H + 0.6, BACK + 0.001, BACK + 0.16, PLASTER, "boards")
PANEL = BACK + 0.16
box("plaque", -2.35, 2.35, 0.72, 2.55, PANEL, PANEL + 0.05, BOARD, "boards", bevel=0.008)
# Skirting shadow line and the map's board on the slanted wall.
slant = Matrix.Translation(((CORNER + RIGHT) / 2, 0, (BACK + CZ) / 2)) @ Matrix.Rotation(-math.pi / 4, 4, "Y")
box("map-board", -1.95, 1.95, 0.75, 3.35, 0.0, 0.07, BOARD, "boards", slant, bevel=0.008)
tilt = slant @ Matrix.Translation((0, 0.62, 0.36)) @ Matrix.Rotation(-math.pi / 3.2, 4, "X")


# --- logo --------------------------------------------------------------------
def logo():
    before = set(bpy.data.objects)
    path = os.path.join(ROOT, "public", "brand", "desvio-logo.svg")
    try:
        bpy.ops.import_curve.svg(filepath=path)
    except (AttributeError, RuntimeError):
        bpy.ops.preferences.addon_enable(module="io_curve_svg")
        bpy.ops.import_curve.svg(filepath=path)
    curves = [o for o in bpy.data.objects if o not in before and o.type == "CURVE"]
    for curve in curves:
        for coll in list(curve.users_collection):
            coll.objects.unlink(curve)
        scene.collection.objects.link(curve)
    bpy.context.view_layer.update()
    box_ = [o.matrix_world @ Vector(c) for o in curves for c in o.bound_box]
    lo = Vector([min(p[i] for p in box_) for i in range(3)])
    hi = Vector([max(p[i] for p in box_) for i in range(3)])
    scale = 4.3 / (hi.x - lo.x)
    middle = (lo + hi) / 2
    # Flat on the ground → standing on the panel, facing the entrance.
    stand = (
        Matrix.Translation(to_blender(0, 3.78, PANEL))
        @ Matrix.Rotation(math.pi / 2, 4, "X")
        @ Matrix.Scale(scale, 4)
        @ Matrix.Translation((-middle.x, -middle.y, 0))
    )
    order = 0
    for curve in curves:
        color = curve.data.materials[0].diffuse_color if curve.data.materials else (0, 0, 0, 1)
        red = color[0] > 0.5 and color[1] < 0.3
        deep = 0.075 if red else 0.045
        curve.data.dimensions = "2D"
        curve.data.fill_mode = "BOTH"
        curve.data.resolution_u = 6
        curve.data.extrude = deep / 2 / scale
        curve.matrix_world = stand @ Matrix.Translation((0, 0, deep / 2 / scale)) @ curve.matrix_world
        data = bpy.data.meshes.new_from_object(curve.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        data.transform(curve.matrix_world)
        data.materials.clear()
        data.materials.append(ACCENT if red else INK)
        obj = bpy.data.objects.new(f"logo-{order}", data)
        order += 1
        scene.collection.objects.link(obj)
        groups.setdefault("props", []).append(obj)
        bpy.data.objects.remove(curve)
    text = bpy.data.curves.new("subtitle", "FONT")
    text.body = "MUSEU VIRTUAL"
    font = "/System/Library/Fonts/Supplemental/Arial.ttf"
    if os.path.exists(font):
        text.font = bpy.data.fonts.load(font)
    text.size, text.space_character, text.extrude = 0.27, 1.16, 0.012
    text.align_x = "LEFT"
    obj = bpy.data.objects.new("subtitle", text)
    scene.collection.objects.link(obj)
    obj.matrix_world = Matrix.Translation(to_blender(-0.36, 2.86, PANEL + 0.012)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    bpy.context.view_layer.update()
    data = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    data.transform(obj.matrix_world)
    data.materials.clear()
    data.materials.append(INK)
    letters = bpy.data.objects.new("subtitle-mesh", data)
    scene.collection.objects.link(letters)
    groups["props"].append(letters)
    bpy.data.objects.remove(obj)


logo()


# --- furniture and plants ----------------------------------------------------
def bench(x, z, length):
    """Runs along z, facing the room."""
    box("bench-seat", x - 0.3, x + 0.3, 0.36, 0.42, z - length / 2, z + length / 2, WOOD, "bench", bevel=0.006)
    box("bench-cushion", x - 0.28, x + 0.28, 0.42, 0.55, z - length / 2 + 0.02, z + length / 2 - 0.02, FABRIC, "bench", bevel=0.035)
    for side in (-1, 1):
        c = z + side * (length / 2 - 0.35)
        box("bench-leg", x - 0.24, x + 0.24, 0, 0.36, c - 0.05, c + 0.05, STEEL, "bench")


def leaf_mesh(name, points, faces, mat):
    obj = mesh(name, points, faces, mat, "plants")
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def frond(origin, heading, length, lift, droop, mat, leaflets, width):
    """Fern or palm: an arched stem with pairs of narrow leaflets."""
    direction = Vector((math.cos(heading), 0, math.sin(heading)))
    side = Vector((-direction.z, 0, direction.x))
    at = lambda t: Vector(origin) + direction * length * t * (0.55 + 0.35 * (1 - lift)) + Vector((0, length * (lift * t - droop * t * t), 0))
    points, faces = [], []
    for i in range(1, leaflets):
        t = i / leaflets
        p = at(t)
        ahead = (at(min(1, t + 0.06)) - p).normalized()
        reach = width * math.sin(math.pi * min(1, t * 0.92 + 0.1)) * random.uniform(0.85, 1.1)
        thick = length / leaflets * 0.42
        for s in (-1, 1):
            tip = p + side * s * reach + ahead * reach * 0.45 + Vector((0, -reach * 0.28, 0))
            mid = (p + tip) / 2 + Vector((0, reach * 0.07, 0))
            n = len(points)
            points += [tuple(p), tuple(mid + ahead * thick), tuple(tip), tuple(mid - ahead * thick)]
            faces.append((n, n + 1, n + 2, n + 3))
    # Stem
    for i in range(6):
        a, b = at(i / 6), at((i + 1) / 6)
        n = len(points)
        w = side * 0.006
        points += [tuple(a - w), tuple(a + w), tuple(b + w), tuple(b - w)]
        faces.append((n, n + 1, n + 2, n + 3))
    leaf_mesh("frond", points, faces, mat)


def monstera(origin, heading, reach, height, size):
    """A stem and one wide leaf with deep cuts, as in Swiss cheese plants."""
    direction = Vector((math.cos(heading), 0, math.sin(heading)))
    side = Vector((-direction.z, 0, direction.x))
    base = Vector(origin) + direction * reach + Vector((0, height, 0))
    points, faces = [], []
    for i in range(6):
        f = lambda t: Vector(origin) + direction * reach * t**1.6 + Vector((0, height * t, 0))
        a, b, w = f(i / 6), f((i + 1) / 6), side * 0.011
        n = len(points)
        points += [tuple(a - w), tuple(a + w), tuple(b + w), tuple(b - w)]
        faces.append((n, n + 1, n + 2, n + 3))
    down = -0.75
    def on_leaf(along, across):
        bend = -0.35 * (across / size) ** 2 * size - 0.4 * along * along / size
        return base + direction * along + side * across + Vector((0, along * down * 0.55 + bend, 0))
    lobes = 6
    outline = lambda t: size * 0.62 * math.sin(math.pi * min(1, 0.16 + t * 0.84)) ** 0.75
    for s in (-1, 1):
        for i in range(lobes):
            t0, t1 = i / lobes, (i + 0.8) / lobes
            a0, a1 = size * (t0 - 0.12), size * (t1 - 0.12)
            r0, r1 = outline(t0), outline(t1)
            n = len(points)
            sweep = size * 0.13
            points += [
                tuple(on_leaf(size * (i / lobes - 0.12) if i else -size * 0.02, 0)),
                tuple(on_leaf(size * ((i + 1) / lobes - 0.12), 0)),
                tuple(on_leaf(a1 + sweep * 0.5, s * r1 * 0.55)),
                tuple(on_leaf(a1 + sweep, s * r1)),
                tuple(on_leaf((a0 + a1) / 2 + sweep * 0.8, s * (r0 + r1) / 2 * 1.08)),
                tuple(on_leaf(a0 + sweep, s * r0 * 0.96)),
                tuple(on_leaf(a0 + sweep * 0.5, s * r0 * 0.55)),
            ]
            faces += [(n, n + 1, n + 2, n + 6), (n + 6, n + 2, n + 3, n + 5), (n + 5, n + 3, n + 4)]
    leaf_mesh("monstera", points, faces, LEAF)


def fern(x, z, y, size):
    for i in range(16):
        frond((x, y, z), i * 2.4 + random.random(), size * random.uniform(0.75, 1.1), random.uniform(0.75, 1.15), random.uniform(0.75, 1.0), LEAF_LIGHT if i % 3 else LEAF, 15, size * 0.13)


def palm(x, z, y, size):
    for i in range(11):
        frond((x, y, z), i * 2.4 + random.random() * 0.4, size * random.uniform(0.85, 1.1), random.uniform(1.15, 1.5), random.uniform(0.55, 0.8), LEAF, 19, size * 0.2)


def swiss(x, z, y, size):
    for i in range(12):
        monstera((x, y, z), i * 2.4 + random.random() * 0.5, size * random.uniform(0.2, 0.6), size * random.uniform(0.5, 1.15), size * random.uniform(0.32, 0.46))


def planter(z0, z1):
    x0, x1 = LEFT + 0.15, LEFT + 1.0
    box("planter", x0, x1, 0, 0.55, z0, z1, CONCRETE, "planter", bevel=0.015)
    box("soil", x0 + 0.06, x1 - 0.06, 0.52, 0.565, z0 + 0.06, z1 - 0.06, SOIL, "planter")


planter(9.5, 16.3)
px = LEFT + 0.55
palm(px, 15.4, 0.55, 1.75)
fern(px + 0.1, 14.3, 0.55, 0.85)
swiss(px, 13.3, 0.55, 1.35)
fern(px + 0.1, 12.3, 0.55, 0.85)
palm(px, 11.5, 0.55, 1.35)
swiss(px + 0.05, 10.5, 0.55, 1.15)
fern(px + 0.1, 9.9, 0.55, 0.7)
bench(LEFT + 1.95, 14.7, 2.3)
bench(LEFT + 1.95, 11.9, 2.3)


# --- light -------------------------------------------------------------------
def area(name, position, target, width, height, power, color=(1, 1, 1)):
    light = bpy.data.lights.new(name, "AREA")
    light.shape, light.size, light.size_y = "RECTANGLE", width, height
    light.energy, light.color = power, color
    obj = bpy.data.objects.new(name, light)
    scene.collection.objects.link(obj)
    obj.location = to_blender(*position)
    obj.rotation_euler = (to_blender(*target) - obj.location).to_track_quat("-Z", "Y").to_euler()
    return obj


world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.86, 0.93, 1, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.6
sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.angle, sun.color = 5.2, math.radians(0.9), (1, 0.9, 0.76)
sun_obj = bpy.data.objects.new("sun", sun)
scene.collection.objects.link(sun_obj)
sun_obj.rotation_euler = (to_blender(8.6, -5.2, -4.4)).to_track_quat("-Z", "Y").to_euler()
area("window", (LEFT - 0.3, 3, 13.2), (0, 2, 13.2), 11, 5.2, 400, (0.93, 0.97, 1))
area("skylight", (0, H + 0.85, BACK + 0.9), (0, 0, BACK + 1.2), 6.6, 1.5, 80, (1, 0.98, 0.94))
area("fill", (1.3, H - 0.05, 14.5), (1.3, 0, 14.5), 11, 9, 260, (1, 0.96, 0.9))
area("map-light", (7.0, H - 0.1, 9.2), (8.4, 2, 7.6), 1.6, 0.4, 70, (1, 0.93, 0.84))


def neighbour(c, mat):
    """The rooms behind the openings, only for the light they send back."""
    x0, x1, z0, z1 = c - 4.9, c + 4.9, -5.9, 5.9
    for points in (
        [(x0, 0, z1), (x1, 0, z1), (x1, 0, z0), (x0, 0, z0)],
        [(x0, 4, z0), (x1, 4, z0), (x1, 4, z1), (x0, 4, z1)],
        [(x0, 0, z0), (x1, 0, z0), (x1, 4, z0), (x0, 4, z0)],
        [(x0, 0, z1), (x0, 0, z0), (x0, 4, z0), (x0, 4, z1)],
        [(x1, 0, z0), (x1, 0, z1), (x1, 4, z1), (x1, 4, z0)],
    ):
        mesh("neighbour", points, [(0, 1, 2, 3)], mat, None)
    area("room-light", (c, 3.9, 0), (c, 0, 0), 6, 8, 240, (1, 0.95, 0.88))


neighbour(-DOOR_X, PINK)
neighbour(DOOR_X, WHITE)
# Blocks daylight above the rooms and behind the mezzanine.
box("cap", -10.2, 10.2, 4.1, 4.15, -6, BACK - 2.9, WHITE, None)
box("cap", -10.2, D0 - 0.05, 4.1, H + 0.9, BACK - 0.35, BACK - 0.3, WHITE, None)


# --- bake --------------------------------------------------------------------
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
    scene.cycles.device = "GPU"
except TypeError:
    pass
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 8
scene.cycles.sample_clamp_indirect = 4
scene.view_settings.view_transform = "Standard"


def tone(linear):
    """Linear light → screen colours, with highlights that roll off softly."""
    x = np.maximum(linear * EXPOSURE, 0)
    knee = 0.62
    x = np.where(x < knee, x, knee + (1 - knee) * (1 - np.exp(-(x - knee) / (1 - knee))))
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def join(name, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = obj.data.name = name
    return obj


def only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def unlit(name, image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    background = nodes.new("ShaderNodeBackground")
    if image:
        source = nodes.new("ShaderNodeTexImage")
        source.image = image
    else:
        source = nodes.new("ShaderNodeVertexColor")
        source.layer_name = "Light"
    links.new(source.outputs["Color"], background.inputs["Color"])
    links.new(background.outputs[0], out.inputs["Surface"])
    m.use_backface_culling = image is not None
    return m


def bake_texture(obj, size, margin=0.004):
    only(obj)
    while obj.data.uv_layers:
        obj.data.uv_layers.remove(obj.data.uv_layers[0])
    obj.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin)
    bpy.ops.object.mode_set(mode="OBJECT")
    image = bpy.data.images.new(f"{obj.name}-light", size, size, float_buffer=True)
    image.colorspace_settings.name = "Linear Rec.709"
    for slot in obj.material_slots:
        nodes = slot.material.node_tree.nodes
        target = nodes.new("ShaderNodeTexImage")
        target.image = image
        nodes.active = target
    scene.render.bake.margin = 8
    # Seen from the front only, so nothing reflects the camera's position.
    bpy.ops.object.bake(type="COMBINED", use_clear=True)
    pixels = np.empty(size * size * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(-1, 4)
    result = bpy.data.images.new(f"{obj.name}-baked", size, size)
    pixels[:, :3] = tone(pixels[:, :3])
    pixels[:, 3] = 1
    result.pixels.foreach_set(pixels.ravel())
    result.file_format = "PNG"
    result.pack()
    return result


def bake_vertices(obj):
    only(obj)
    layer = obj.data.color_attributes.new("Light", "FLOAT_COLOR", "CORNER")
    obj.data.color_attributes.active_color = layer
    bpy.ops.object.bake(type="COMBINED", target="VERTEX_COLORS")
    colors = np.empty(len(layer.data) * 4, dtype=np.float32)
    layer.data.foreach_get("color", colors)
    colors = colors.reshape(-1, 4)
    # Vertex colours stay linear in glTF: undo the screen curve after rolling off.
    s = tone(colors[:, :3])
    colors[:, :3] = np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
    colors[:, 3] = 1
    layer.data.foreach_set("color", colors.ravel())


objects = {name: join(name, items) for name, items in groups.items()}
if PREVIEW:
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    scene.collection.objects.link(camera)
    camera.location = to_blender(0, 1.7, 19.4)
    camera.rotation_euler = (math.pi / 2, 0, 0)
    camera.data.lens_unit = "FOV"
    camera.data.sensor_fit = "VERTICAL"
    camera.data.angle = math.radians(50)
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.render.filepath = os.path.abspath(PREVIEW)
    bpy.ops.render.render(write_still=True)
    if "--preview-only" in ARGS:
        sys.exit()
baked = {}
for name, obj in objects.items():
    print("BAKING", name, flush=True)
    if name == "plants":
        bake_vertices(obj)
    else:
        baked[name] = bake_texture(obj, SIZE if name in ("floor", "walls") else SIZE // 2)
for name, obj in objects.items():
    obj.data.materials.clear()
    obj.data.materials.append(unlit(name, baked.get(name)))
    for p in obj.data.polygons:
        p.material_index = 0
bpy.ops.object.select_all(action="DESELECT")
for obj in objects.values():
    obj.select_set(True)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    use_selection=True,
    export_format="GLB",
    export_image_format="WEBP",
    export_image_quality=82,
    export_normals=False,
    export_yup=True,
    export_vertex_color="ACTIVE" if "export_vertex_color" in bpy.ops.export_scene.gltf.get_rna_type().properties else None,
)
print("DONE", os.path.getsize(OUT), {n: len(o.data.polygons) for n, o in objects.items()})
