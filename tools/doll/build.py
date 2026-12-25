"""Builds public/art/linscker/a-neca-da-boneca.glb: an approximation, made by the
museum from photographs, of the cloth doll that floats in the middle of Linscker
Marim's room. It is not the artist's file. The original's fabric genitals, which
the work is named after, are a plain stuffed tube of the same cloth.

Run from the project root, without opening Blender's window:

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    -P tools/doll/build.py -- [--preview folder] [--quick]
  node tools/compact.mjs public/art/linscker/a-neca-da-boneca.glb

--preview saves pictures from the angles of the photographs; with --quick they
show the full model, before its details go into textures, and no file is made.

The doll is a sum of soft shapes (a distance field) turned into a mesh; folds and
seams push its surface in and out. Coordinates are the site's, in metres: x to
the feet, y up, z towards the entrance, whose side shows the doll's left arm.
"""
import math
import os
import sys
import tempfile

import bmesh
import bpy
import numpy as np
import openvdb
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
QUICK = "--quick" in ARGS
PREVIEW = os.path.abspath(ARGS[ARGS.index("--preview") + 1]) if "--preview" in ARGS else None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
NAME = "a-neca-da-boneca"
OUT = os.path.join(ROOT, "public", "art", "linscker", f"{NAME}.glb")
LENGTH = 1.82
VOXEL = 0.005 if QUICK else 0.004
TRIANGLES = 30000
SIZE = 1024

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# --- pose --------------------------------------------------------------------
# Traced over a photograph taken from the side: 1 = 3.05 mm, y down, and the
# middle of the body at x = 341.
STEP = LENGTH / 597


def spot(px, py, z=0.0):
    return np.array([(px - 341) * STEP, (410 - py) * STEP, z], np.float32)


class Limb:
    """A stuffed tube through points (x, y, z, radius, half of its flat width)."""

    def __init__(self, *points, smooth=8):
        rows = np.array([[*spot(x, y, z), r * STEP, w] for x, y, z, r, w in points])
        padded = np.vstack([2 * rows[0] - rows[1], rows, 2 * rows[-1] - rows[-2]])
        path = []
        for i in range(1, len(padded) - 2):
            a, b, c, d = padded[i - 1 : i + 3]
            for t in np.arange(smooth) / smooth:
                path.append(
                    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
                )
        path.append(padded[-2])
        self.path = np.array(path, np.float32)
        self.path[:, 3] = np.maximum(self.path[:, 3], 0.001)
        self.path[:, 4] = np.maximum(self.path[:, 4], 0)
        steps = np.linalg.norm(np.diff(self.path[:, :3], axis=0), axis=1)
        self.along = np.concatenate([[0], np.cumsum(steps)]).astype(np.float32)
        # How far along the tube each given point is.
        self.stops = self.along[::smooth]
        self.length = self.along[-1]
        self.reach = self.path[:, 3].max() + self.path[:, 4].max()

    def box(self, extra):
        far = (self.path[:, 3] + self.path[:, 4])[:, None] + extra
        return (self.path[:, :3] - far).min(0), (self.path[:, :3] + far).max(0)

    def measure(self, p, full=False):
        """Distance to the surface and, if `full`, how far along and which way
        (a unit vector from the middle) each point is."""
        best = np.full(len(p), np.inf, np.float32)
        if full:
            along, way = np.zeros(len(p), np.float32), np.zeros_like(p)
        for i in range(len(self.path) - 1):
            a, b = self.path[i], self.path[i + 1]
            d = b[:3] - a[:3]
            q = p - a[:3]
            flat = a[4] > 0 or b[4] > 0
            axis = d * (1, 1, 0) if flat else d
            t = np.clip((q @ axis) / max(1e-12, float(axis @ axis)), 0, 1).astype(np.float32)
            q = q - t[:, None] * d
            if flat:
                wide = a[4] + (b[4] - a[4]) * t
                q[:, 2] = np.sign(q[:, 2]) * np.maximum(np.abs(q[:, 2]) - wide, 0)
            size = np.sqrt((q * q).sum(1))
            distance = size - (a[3] + (b[3] - a[3]) * t)
            if not full:
                np.minimum(best, distance, out=best)
                continue
            near = distance < best
            best[near] = distance[near]
            along[near] = (self.along[i] + t * (self.along[i + 1] - self.along[i]))[near]
            way[near] = (q / np.maximum(size, 1e-6)[:, None])[near]
        return (best, along, way) if full else best


class Cushion:
    """The head: a flattened ball, a little fuller towards the forehead."""

    def __init__(self, centre, radii, lean):
        self.centre, self.radii = centre, np.array(radii, np.float32)
        c, s = math.cos(lean), math.sin(lean)
        self.turn = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]], np.float32)

    def box(self, extra):
        far = max(self.radii) + extra
        return self.centre - far, self.centre + far

    def measure(self, p):
        q = (p - self.centre) @ self.turn.T
        across = 1 - 0.1 * np.clip(q[:, 0], -1, 1) / self.radii[0]
        q = q / np.stack([np.ones_like(across), np.ones_like(across), across], 1)
        k0 = np.linalg.norm(q / self.radii, axis=1)
        k1 = np.linalg.norm(q / self.radii**2, axis=1)
        return (k0 * (k0 - 1) / np.maximum(k1, 1e-6)).astype(np.float32)


# x, y, z, radius, half width. The left side is the one seen from the entrance.
HEAD = Cushion(spot(103, 90), (0.186, 0.103, 0.142), -0.07)
NECK = Limb((140, 90, 0, 17, 0.03), (165, 93, 0, 17, 0.04), (190, 105, 0, 20, 0.06))
CHEST = Limb(
    (178, 97, 0, 26, 0.09), (200, 108, 0, 32, 0.1), (226, 128, 0, 36, 0.085), (256, 153, 0, 35, 0.065), (283, 176, 0, 32, 0.06)
)
HIPS = Limb((283, 176, 0, 32, 0.06), (298, 187, 0, 42, 0.07), (316, 197, 0, 47, 0.075), (332, 203, 0, 44, 0.075))
LEFT_ARM = Limb(
    (178, 97, 0.15, 31, 0),
    (188, 122, 0.178, 28, 0),
    (203, 153, 0.186, 22, 0),
    (221, 190, 0.18, 17, 0),
    (228, 225, 0.176, 16.5, 0),
    (231, 270, 0.174, 15.5, 0),
    (234, 310, 0.172, 13.5, 0),
    (236, 331, 0.171, 11.5, 0),
)
RIGHT_ARM = Limb(
    (180, 98, -0.15, 31, 0),
    (194, 118, -0.2, 27, 0),
    (214, 146, -0.26, 21, 0),
    (234, 180, -0.295, 17, 0),
    (252, 212, -0.285, 16, 0),
    (270, 238, -0.24, 15, 0),
    (283, 250, -0.19, 13, 0),
    (289, 253, -0.165, 11.5, 0),
)
LEFT_LEG = Limb(
    (322, 200, 0.085, 44, 0),
    (346, 209, 0.092, 42, 0),
    (380, 222, 0.092, 33, 0),
    (424, 226, 0.09, 28.5, 0),
    (468, 216, 0.09, 26, 0),
    (512, 198, 0.088, 21, 0),
    (545, 204, 0.085, 20.5, 0),
    (576, 213, 0.082, 18, 0),
    (598, 221, 0.08, 16, 0),
)
RIGHT_LEG = Limb(
    (322, 199, -0.085, 44, 0),
    (346, 207, -0.092, 42, 0),
    (380, 218, -0.092, 33, 0),
    (424, 219, -0.085, 28.5, 0),
    (468, 205, -0.082, 26, 0),
    (512, 183, -0.075, 21, 0),
    (545, 184, -0.071, 20.5, 0),
    (577, 189, -0.068, 18, 0),
    (600, 195, -0.066, 16, 0),
)


# Where each leg ends, and to which side its big toe is.
FOOT_ENDS = [(598, 221, 0.08, -1), (600, 195, -0.066, 1)]
# The sole looks back, as the doll's toes hang down.
FEET = [
    Limb((x, y, z, 17, 0.004), (x + 9, y + 12, z, 17.5, 0.01), (x + 21, y + 31, z, 16, 0.019), (x + 29, y + 44, z, 12.5, 0.023))
    for x, y, z, _ in FOOT_ENDS
]
TOES = [
    [
        Limb((x + 26, y + 40, z + side, 9, 0), (x + 33 - 3 * drop, y + 52 - 5 * drop, z + side, r, 0), smooth=3)
        for side, r, drop in ((s * 0.034, 9, 0.2), (s * 0.0155, 8, 0), (-s * 0.001, 7.6, 0.2), (-s * 0.0175, 7.2, 0.6), (-s * 0.033, 6.8, 1.3))
    ]
    for x, y, z, s in FOOT_ENDS
]
# Each hand is a palm and its fingers.
LEFT_HAND = [
    Limb((236, 331, 0.171, 10, 0), (236, 344, 0.171, 10.5, 0), (237, 358, 0.171, 11, 0), (238, 372, 0.171, 10, 0)),
    Limb((228, 349, 0.171, 6, 0), (231, 366, 0.171, 6.5, 0), (231, 375, 0.171, 6, 0)),
    Limb((244, 349, 0.171, 6, 0), (245, 366, 0.171, 6.5, 0), (246, 374, 0.171, 5.5, 0)),
    Limb((230, 351, 0.171, 6, 0), (218, 358, 0.176, 4.6, 0), (207, 360, 0.18, 4, 0), (199, 362, 0.182, 3.7, 0)),
    Limb((229, 374, 0.171, 5.4, 0), (223, 385, 0.172, 4.6, 0), (216, 393, 0.174, 4.2, 0), (209, 400, 0.176, 3.8, 0)),
    Limb((235, 376, 0.171, 5.4, 0), (235, 388, 0.171, 4.6, 0), (234, 398, 0.172, 4.2, 0), (235, 407, 0.174, 3.8, 0)),
    Limb((243, 374, 0.171, 5.2, 0), (247, 386, 0.171, 4.4, 0), (249, 395, 0.171, 4.0, 0), (251, 403, 0.172, 3.6, 0)),
    Limb((247, 368, 0.171, 5.2, 0), (257, 379, 0.17, 4.2, 0), (264, 387, 0.17, 3.8, 0), (271, 395, 0.17, 3.4, 0)),
]
# The other one opens under the belly, on its own side.
RIGHT_HAND = [
    Limb((289, 253, -0.165, 10, 0), (293, 252, -0.13, 10, 0), (296, 250, -0.09, 10, 0)),
    Limb((289, 253, -0.14, 6, 0), (290, 251, -0.095, 6, 0)),
    Limb((299, 253, -0.14, 6, 0), (302, 251, -0.095, 6, 0)),
    Limb((288, 254, -0.13, 6, 0), (280, 256, -0.1, 4.6, 0), (275, 257, -0.075, 3.8, 0)),
    Limb((290, 251, -0.095, 5.4, 0), (287, 253, -0.055, 4.4, 0), (285, 256, -0.022, 3.8, 0)),
    Limb((295, 251, -0.09, 5.4, 0), (295, 254, -0.048, 4.5, 0), (295, 258, -0.01, 3.8, 0)),
    Limb((300, 251, -0.09, 5.4, 0), (303, 254, -0.052, 4.4, 0), (305, 257, -0.018, 3.7, 0)),
    Limb((304, 252, -0.1, 5, 0), (310, 254, -0.072, 4.1, 0), (314, 257, -0.046, 3.4, 0)),
]


# What the work is named after ("neca"): a tube of cloth, sewn on and hanging.
NECA = Limb((337, 218, 0, 8.5, 0), (336, 240, 0, 8.5, 0), (333, 264, 0, 8.5, 0), (329, 287, 0, 8.5, 0))


# --- surface -----------------------------------------------------------------
def soft(a, b, k):
    """Joins two shapes as cloth would, with a fillet about `k` wide."""
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


low = spot(43, 410) - (0.05, 0.05, 0.42)
high = spot(640, 60) + (0.05, 0.05, 0.3)
shape = np.ceil((high - low) / VOXEL).astype(int)
axes = [low[i] + np.arange(shape[i]) * VOXEL for i in range(3)]
FAR = 0.08


def draw(parts, k=0.0):
    """The distance to some shapes everywhere in the box that holds the doll."""
    field = np.full(shape, FAR, np.float32)
    for part in parts:
        a, b = part.box(FAR)
        cut = tuple(
            slice(max(0, int((a[i] - low[i]) / VOXEL)), min(shape[i], int((b[i] - low[i]) / VOXEL) + 2)) for i in range(3)
        )
        grid = np.stack(np.meshgrid(*(axes[i][cut[i]] for i in range(3)), indexing="ij"), -1).astype(np.float32)
        distance = np.minimum(part.measure(grid.reshape(-1, 3)).reshape(grid.shape[:3]), FAR)
        field[cut] = soft(field[cut], distance, k) if k else np.minimum(field[cut], distance)
    return field


def hand(parts):
    # Fingers join the palm, not each other.
    palm = draw(parts[:3], 0.012)
    return soft(palm, draw(parts[3:]), 0.009)


def near(point, radius):
    """1 at a point, 0 beyond the radius."""
    q = [axes[i] - point[i] for i in range(3)]
    size = np.sqrt(q[0][:, None, None] ** 2 + q[1][None, :, None] ** 2 + q[2][None, None, :] ** 2)
    t = np.clip(1 - size / radius, 0, 1)
    return (t * t * (3 - 2 * t)).astype(np.float32)


body = soft(draw([CHEST]), draw([HIPS]), 0.03)
legs = soft(draw([LEFT_LEG]), draw([RIGHT_LEG]), 0.02)
body = soft(body, legs, 0.05)
for sole, toes in zip(FEET, TOES):
    whole = soft(draw([sole]), draw(toes, 0.004), 0.008)
    body = soft(body, whole, 0.02)
body = soft(body, soft(draw([HEAD]), draw([NECK]), 0.02), 0.025)
for arm, fingers in ((LEFT_ARM, LEFT_HAND), (RIGHT_ARM, RIGHT_HAND)):
    whole = soft(draw([arm]), hand(fingers), 0.006)
    # Sewn to the body at the shoulder; elsewhere they only touch.
    body = soft(body, whole, 0.004 + 0.05 * near(arm.path[0, :3], 0.2))
body = soft(body, draw([NECA]), 0.008)

grid = openvdb.FloatGrid(FAR)
grid.copyFromArray(body.astype(np.float32))
points, triangles, quads = grid.convertToPolygons(0.0, 0.0)
points = points * VOXEL + low
del body, grid
print("surface:", len(points), "points", flush=True)

site = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)  # site -> Blender
back = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)


def new_object(name, vertices, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.validate()
    result = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(result)
    return result


def only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def modify(obj, kind, **options):
    only(obj)
    modifier = obj.modifiers.new(kind, kind)
    for key, value in options.items():
        setattr(modifier, key, value)
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def read(items, field, width=3):
    values = np.empty(len(items) * width, np.float32)
    items.foreach_get(field, values)
    return values.reshape(-1, width)


full = new_object("full", site(points), [*map(tuple, triangles), *map(tuple, quads)])
only(full)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")
modify(full, "SMOOTH", factor=0.5, iterations=3)
modify(full, "SUBSURF", levels=1)
bpy.ops.object.shade_smooth()

# --- folds and seams ---------------------------------------------------------
p = back(read(full.data.vertices, "co"))
normal = back(read(full.data.vertices, "normal"))


def noise(q, size, seed=0):
    """Smooth random bumps about `size` metres wide, from -1 to 1."""
    q = q / size + seed * 17.13
    base = np.floor(q).astype(np.int64)
    f = (q - base).astype(np.float32)
    f = f * f * f * (f * (f * 6 - 15) + 10)
    total = np.zeros(len(q), np.float32)
    for corner in range(8):
        step = np.array([(corner >> i) & 1 for i in range(3)])
        cell = base + step
        h = (cell[:, 0] * 73856093) ^ (cell[:, 1] * 19349663) ^ (cell[:, 2] * 83492791)
        h = (h ^ (h >> 13)) * 1274126177 & 0x7FFFFFFF
        value = (h % 65536) / 32767.5 - 1
        total += value * np.prod(np.where(step, f, 1 - f), 1)
    return total


bell = lambda x, width: np.exp(-((x / width) ** 2))
fold = lambda x: 1 - 2 * np.abs(np.sin(x)) ** 0.8  # sharp valleys, round tops
rise = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))

parts = {
    "head": HEAD.measure(p),
    "neck": NECK.measure(p),
    "feet": np.minimum(FEET[0].measure(p), FEET[1].measure(p)),
    "toes": np.min([t.measure(p) for foot_toes in TOES for t in foot_toes], 0),
    "neca": NECA.measure(p),
    "hands": np.min([f.measure(p) for f in LEFT_HAND + RIGHT_HAND], 0),
}
around = {}
edges = np.empty(len(full.data.edges) * 2, np.int32)
full.data.edges.foreach_get("vertices", edges)
edges = np.concatenate([edges.reshape(-1, 2), edges.reshape(-1, 2)[:, ::-1]])
neighbours = np.bincount(edges[:, 0], minlength=len(p))


def even(values, times=24):
    """Averages with the neighbours: a limb is made of straight pieces, and its
    folds would show the steps between them."""
    for _ in range(times):
        values = 0.5 * values + 0.5 * np.bincount(edges[:, 0], values[edges[:, 1]], len(p)) / neighbours
    return values.astype(np.float32)


for name, limb in (("chest", CHEST), ("hips", HIPS), ("larm", LEFT_ARM), ("rarm", RIGHT_ARM), ("lleg", LEFT_LEG), ("rleg", RIGHT_LEG)):
    parts[name], along, way = limb.measure(p, full=True)
    if name in ("chest", "hips"):
        continue
    way = np.stack([even(way[:, i]) for i in range(3)], 1)
    around[name] = even(along), way / np.maximum(np.linalg.norm(way, axis=1), 1e-3)[:, None]
names = list(parts)
which = np.argmin([parts[n] for n in names], 0)
of = lambda *some: np.isin(which, [names.index(n) for n in some])

push = 0.0032 * noise(p, 0.09, 1) + 0.0012 * noise(p, 0.035, 2)
push[of("hands", "neca")] *= 0.3
crease = np.zeros(len(p), np.float32)  # how deep in a fold: darker


def groove(distance, depth, width):
    """A seam: the cloth goes in along a line, and puffs up beside it."""
    global push, crease
    line = bell(distance, width)
    push += -depth * line + depth * 0.45 * bell(np.abs(distance) - 2.4 * width, 1.5 * width)
    crease = np.maximum(crease, line)


# The waist: gathered cloth, tight at the seam and fanning out on both sides.
top, bottom = spot(297, 147), spot(271, 211)
line = (bottom - top)[:2] / np.linalg.norm((bottom - top)[:2])
to_feet = np.array([-line[1], line[0]]) * (1 if -line[1] > 0 else -1)
middle = (top + bottom)[:2] / 2
from_waist = (p[:, :2] - middle) @ to_feet
from_waist = from_waist + 0.006 * noise(p, 0.07, 3)
turn = np.arctan2(p[:, 2], (p[:, :2] - middle) @ line)
trunk = of("chest", "hips", "lleg", "rleg")
pleats = fold(turn * 13 + 1.6 * noise(p, 0.05, 4) + 5 * noise(p, 0.16, 5))
fade = np.where(from_waist > 0, np.exp(-from_waist / 0.05), np.exp(from_waist / 0.034)) * (0.65 + 0.5 * noise(p, 0.06, 6))
push += trunk * (0.0062 * pleats * fade - 0.009 * bell(from_waist, 0.011) + 0.006 * bell(np.abs(from_waist) - 0.034, 0.02))
crease = np.maximum(crease, trunk * np.maximum(fade * (0.5 - 0.5 * pleats), 0.7 * bell(from_waist, 0.006)))


def folds(name, at, towards, deep, spacing, spread, everywhere=0.15, slant=0.0, seed=0):
    """Wrinkles across a limb, `at` metres along it, deepest where it bends."""
    global push, crease
    along, way = around[name]
    towards = np.array(towards, np.float32) / np.linalg.norm(towards)
    inside = way @ towards
    aside = way @ np.cross(towards, (0.0, 1.0, 0.0) if abs(towards[1]) < 0.8 else (1.0, 0.0, 0.0))
    # They run out towards the other side, spreading as they go.
    strength = of(name) * (everywhere + (1 - everywhere) * rise(inside, -0.35, 0.8)) * bell(along - at, spread)
    path = (along - at) / (1 + 0.5 * (1 - inside)) + slant * aside + 0.013 * noise(p, 0.055, seed + 20)
    wave = fold(path * math.pi / spacing)
    # Each fold begins and ends somewhere.
    strength = strength * rise(noise(p, 0.05, seed + 21) + 0.55 * noise(p, 0.025, seed + 22), -0.75, 0.35)
    push += deep * strength * wave
    crease = np.maximum(crease, np.clip(strength * (0.4 - 0.6 * wave), 0, 1))


for name, limb, side in (("larm", LEFT_ARM, 1), ("rarm", RIGHT_ARM, -1)):
    folds(name, limb.stops[3], (1, 0.4, side * 0.2), 0.006, 0.024, 0.06, slant=0.01, seed=side)
    folds(name, limb.stops[1] + 0.03, (0.8, -0.4, -side), 0.005, 0.032, 0.07, slant=-0.015, seed=side + 3)
    folds(name, limb.length - 0.045, (0.3, 0.2, side), 0.0038, 0.019, 0.05, 0.5, slant=0.012, seed=side + 6)
    # The cuff.
    along = around[name][0]
    groove(np.where(of(name, "hands") & (parts[name] < 0.014), along - limb.length + 0.012, 1), 0.004, 0.0045)
for name, limb, side in (("lleg", LEFT_LEG, 1), ("rleg", RIGHT_LEG, -1)):
    folds(name, limb.stops[5] + 0.012, (-0.1, -1, 0), 0.007, 0.024, 0.055, 0.08, slant=0.008, seed=side + 9)
    folds(name, limb.stops[2] + 0.03, (0, 1, side * 0.4), 0.0045, 0.036, 0.075, 0.05, slant=0.02, seed=side + 12)
    folds(name, limb.length - 0.025, (0.3, -1, 0), 0.004, 0.02, 0.045, 0.3, slant=0.01, seed=side + 15)
    # The long seam, on the outside.
    along, way = around[name]
    beside = np.arctan2(way[:, 1] + 0.25, way[:, 2] * side) * 0.08
    outer = of(name) * (way[:, 2] * side > 0) * rise(along, 0.1, 0.2) * rise(limb.length - along, 0, 0.03)
    line = outer * bell(beside + 0.003 * noise(p, 0.06, 30), 0.0028)
    push -= 0.0013 * line
    crease = np.maximum(crease, 0.3 * line)
# Toes marked by stitches, that pucker the end of the sole.
for x, y, z, s in FOOT_ENDS:
    start, end = spot(x + 12, y + 16), spot(x + 36, y + 54)
    along = (p - start) @ ((end - start) / np.linalg.norm(end - start) ** 2)
    mine = of("feet", "toes") & ((p[:, 2] - 0.007) * z > 0)
    for i, gap in enumerate((s * 0.0265, s * 0.0085, -s * 0.0095, -s * 0.027)):
        lines = np.where(mine, p[:, 2] - z - gap * (0.65 + 0.35 * np.clip(along, 0, 1.2)), 1)
        depth = rise(along, 0.5 - 0.1 * (i % 2), 0.82) * (1 - 0.8 * rise(along, 0.95, 1.2))
        width = 0.003 + 0.003 * rise(along, 1, 0.5)
        push += depth * (0.0035 * bell(np.abs(lines) - 0.008, 0.005) - 0.006 * bell(lines, width))
        crease = np.maximum(crease, 0.9 * depth * bell(lines, width))
# The seam between hood and blouse, and small pinches at the top of the head.
collar = spot(161, 92)
neckline = (p - collar) @ np.array([0.98, -0.2, 0], np.float32)
groove(np.where(of("neck", "head", "chest") & (np.abs(neckline) < 0.03), neckline, 1), 0.005, 0.005)
turn = np.arctan2(p[:, 2], p[:, 1] - collar[1])
gathers = of("neck", "head", "chest") * bell(neckline, 0.03)
wave = fold(turn * 9 + 2 * noise(p, 0.05, 33))
push += 0.0026 * gathers * wave
crease = np.maximum(crease, 0.7 * gathers * (0.5 - 0.5 * wave))
crown = of("head") * rise(p[:, 0], spot(80, 0)[0], spot(47, 0)[0])
turn = np.arctan2(p[:, 2], (p[:, 1] - HEAD.centre[1]) * 1.4)
crown = crown * rise(np.hypot(p[:, 2], p[:, 1] - HEAD.centre[1]), 0, 0.04)
wave = fold(turn * 5 + 1.5 * noise(p, 0.07, 34))
push += 0.0025 * crown * wave
crease = np.maximum(crease, 0.45 * crown * (0.5 - 0.5 * wave))
# The arms are sewn on.
for side in (1, -1):
    past = np.linalg.norm((p - spot(186, 100)) * (1, 1, 0), axis=1)
    armhole = of("chest", "larm", "rarm", "neck") * (p[:, 2] * side > 0) * rise(-past, -0.16, -0.1)
    line = armhole * bell(p[:, 2] * side - 0.122 - 0.25 * np.maximum(past - 0.08, 0) + 0.006 * noise(p, 0.05, 35), 0.004)
    push -= 0.003 * line
    crease = np.maximum(crease, 0.6 * line)

# The tube is sewn on around its base.
groove(np.where(of("neca", "lleg", "rleg", "hips") & (parts["neca"] < 0.012), p[:, 1] - spot(0, 243)[1], 1), 0.0035, 0.004)

p = p + normal * even(push, 3)[:, None]
crease = even(crease, 2)
full.data.vertices.foreach_set("co", site(p).astype(np.float32).ravel())
full.data.update()

# --- colour ------------------------------------------------------------------
FACE = spot(103, 0)[0]
EYES = [(FACE - 0.036, side * 0.058) for side in (-1, 1)]
# Rose velvet: the blouse is lighter than the trousers, and the pile shines or
# darkens in patches, as if stroked by hand.
hexa = lambda code: np.array([int(code[i : i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)
linear = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
colour = np.empty((len(p), 3), np.float32)
colour[:] = hexa("e68f8a")  # blouse
colour[of("head", "neck") & (neckline < 0)] = hexa("e48b88")
trousers = rise(from_waist, -0.002, 0.004) * trunk
colour += (hexa("d97371") - colour) * trousers[:, None]
colour[of("feet", "toes")] = hexa("dd7f7d")
colour[of("hands")] = hexa("e38480")
colour[of("neca")] = hexa("e08480")
for x, z in EYES:
    inside = of("head") * (p[:, 1] < HEAD.centre[1]) * rise(-np.hypot((p[:, 0] - x) / 0.024, (p[:, 2] - z) / 0.031), -1.05, -0.6)
    colour += (hexa("b5747e") - colour) * (0.55 * inside)[:, None]
nap = 0.6 * noise(p * (1, 1.2, 1.2), 0.11, 40) + 0.4 * noise(p, 0.04, 41) + 0.22 * noise(p, 0.012, 42)
patch = rise(noise(p, 0.14, 43) + 0.45 * noise(p, 0.05, 44) + 0.2 * noise(p, 0.02, 45), 0.0, 1.2)
shade = 1 + 0.09 * nap + 0.06 * patch - 0.34 * np.clip(crease, 0, 1)
colour *= shade[:, None]
# Folds and dark patches are redder, light ones paler.
colour[:, 1:] *= (1 - 0.13 * np.clip(crease, 0, 1))[:, None]
colour += (1 - colour) * (0.12 * patch)[:, None]
layer = full.data.color_attributes.new("Cloth", "FLOAT_COLOR", "POINT")
rgba = np.ones((len(p), 4), np.float32)
rgba[:, :3] = linear(np.clip(colour, 0, 1))
layer.data.foreach_set("color", rgba.ravel())

# --- pearls and beads --------------------------------------------------------
tree = BVHTree.FromObject(full, bpy.context.evaluated_depsgraph_get())


def on_face(x, z):
    """The point of the face, which looks down, at (x, z), and its normal."""
    hit, way, *_ = tree.ray_cast(Vector((x, -z, 0.6)), Vector((0, 0, 1)))
    return hit, way


beads = []  # position, radius, colour
for x, z in EYES:
    count = 18
    for i in range(count):
        a = i / count * 2 * math.pi
        out = 0.0245 * math.sin(a)
        beads.append((x + out, z + 0.0325 * math.cos(a) + math.copysign(0.4 * out, z), 0.0054, "f3c6dd" if i % 4 else "fbe6f0"))
# The mouth is filled with rows of beads, in the shape of closed lips.
STEP_X, STEP_Z = 0.0085, 0.01
for row in range(7):
    for column in range(-5, 6):
        x, z = row * STEP_X, (column + row % 2 / 2) * STEP_Z
        across = abs(z) / 0.05
        if across < 1 and 0.007 * bell(z, 0.01) - 0.001 + 0.014 * across**2 <= x <= 0.053 * (1 - across**1.7):
            beads.append((FACE + 0.046 + x, z, 0.0052, "c0188c" if (column + row) % 3 else "d63fa6"))
verts, faces, tints = [], [], []
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1 if QUICK else 2, radius=1)
ball = bpy.context.object
ball_points, ball_faces = read(ball.data.vertices, "co"), [tuple(f.vertices) for f in ball.data.polygons]
bpy.data.objects.remove(ball)
if not QUICK:
    # What is sewn against the cloth is never seen.
    kept = [f for f in ball_faces if ball_points[list(f)][:, 2].min() > -0.5]
    used = sorted({i for f in kept for i in f})
    ball_faces = [tuple(used.index(i) for i in f) for f in kept]
    ball_points = ball_points[used]
for x, z, radius, code in beads:
    hit, way = on_face(x, z)
    turned = np.array(way.to_track_quat("Z", "Y").to_matrix(), np.float32)
    start = len(verts)
    verts += [tuple(v) for v in (ball_points * radius) @ turned.T + np.array(hit + way * radius * 0.55)]
    faces += [tuple(start + i for i in f) for f in ball_faces]
    tints += [(*linear(hexa(code)), 1)] * len(ball_points)
pearls = new_object("contas", verts, faces)
layer = pearls.data.color_attributes.new("Cor", "BYTE_COLOR", "POINT")
layer.data.foreach_set("color", np.array(tints, np.float32).ravel())
only(pearls)
bpy.ops.object.shade_smooth()


# --- materials ---------------------------------------------------------------
def material(name, roughness, attribute=None, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness
    if sheen:
        bsdf.inputs["Sheen Weight"].default_value = sheen
        bsdf.inputs["Sheen Roughness"].default_value = 0.45
        # The file takes how strong it is from the tint alone.
        bsdf.inputs["Sheen Tint"].default_value = (0.35, 0.25, 0.26, 1)
    if attribute:
        source = m.node_tree.nodes.new("ShaderNodeVertexColor")
        source.layer_name = attribute
        m.node_tree.links.new(source.outputs["Color"], bsdf.inputs["Base Color"])
    return m, bsdf


pearls.data.materials.append(material("contas", 0.28, "Cor")[0])
velvet, bsdf = material("veludo", 0.92, "Cloth", 1)
full.data.materials.append(velvet)


# --- pictures to compare with the photographs --------------------------------
def pictures(folder):
    os.makedirs(folder, exist_ok=True)
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.9, 0.8, 0.82, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
    for position, power in (((-1, 3, 2.5), 90), ((2.2, 2.4, 2), 60), ((0, 3, -2), 60)):
        light = bpy.data.lights.new("l", "AREA")
        light.energy, light.size = power, 1.2
        lamp = bpy.data.objects.new("l", light)
        scene.collection.objects.link(lamp)
        lamp.location = site(np.array([position]))[0]
        lamp.rotation_euler = (Vector((0, 0, 0.6)) - lamp.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.engine = "CYCLES"
    preferences = bpy.context.preferences.addons["cycles"].preferences
    try:
        preferences.compute_device_type = "METAL"
        preferences.get_devices()
        scene.cycles.device = "GPU"
    except TypeError:
        pass
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    views = {
        "side": ((0, 0.2, 5), (0, 0.57, 0), 26, (1360, 880)),
        "feet": ((2.5, 0.75, 0.25), (0.6, 0.55, 0.0), 32, (900, 1000)),
        "face": ((-0.75, -0.35, 0.55), (-0.7, 0.95, 0), 24, (900, 900)),
        "front": ((-2.6, 0.5, 1.5), (0, 0.6, 0), 34, (1200, 900)),
        "above": ((-0.9, 2.6, 2.2), (0, 0.6, 0), 34, (1200, 900)),
        "waist": ((0.1, 0.35, 1.7), (-0.1, 0.62, 0), 32, (1200, 900)),
        "hand": ((-0.33, 0.2, 1.4), (-0.33, 0.17, 0.17), 18, (900, 900)),
        "toes": ((2.2, 0.75, 0.1), (0.85, 0.54, 0.0), 12, (900, 900)),
        "behind": ((2.0, -0.5, 0.3), (0.2, 0.6, 0.0), 34, (1000, 900)),
        "below": ((-0.1, -0.7, -1.4), (-0.05, 0.6, 0), 40, (1200, 900)),
    }
    for name, (eye, target, angle, (width, height)) in views.items():
        eye, target = (Vector(site(np.array([v], np.float32))[0]) for v in (eye, target))
        camera.location = eye
        camera.rotation_euler = (target - eye).to_track_quat("-Z", "Y").to_euler()
        camera.data.angle = math.radians(angle)
        scene.render.resolution_x, scene.render.resolution_y = width, height
        scene.render.filepath = os.path.join(folder, f"{name}.png")
        bpy.ops.render.render(write_still=True)


if QUICK:
    pictures(PREVIEW or tempfile.mkdtemp())
    sys.exit()

# --- what the site shows: fewer triangles, with the details in textures ------
doll = new_object(NAME, [], [])
doll.data = full.data.copy()
doll.data.name = NAME
doll.data.materials.clear()
modify(doll, "TRIANGULATE")
modify(doll, "DECIMATE", ratio=TRIANGLES / len(doll.data.polygons))
only(doll)
bpy.ops.object.shade_smooth()
for attribute in [a.name for a in doll.data.color_attributes]:
    doll.data.color_attributes.remove(doll.data.color_attributes[attribute])

# The texture is cut like a sewing pattern: each part in two halves.
PATTERN = [
    ([NECK], (0, 1, 0)),
    ([NECA], (0, 0, 1)),
    ([CHEST], (0.67, 0.74, 0)),
    ([HIPS], (0, 1, 0)),
    ([LEFT_ARM], (0, 0, 1)),
    ([RIGHT_ARM], (0, 0, 1)),
    ([LEFT_LEG], (0, 1, 0)),
    ([RIGHT_LEG], (0, 1, 0)),
    ([FEET[0], *TOES[0]], (0.83, 0.55, 0)),
    ([FEET[1], *TOES[1]], (0.83, 0.55, 0)),
    (LEFT_HAND, (0, 0, 1)),
    (RIGHT_HAND, (0, 1, 0)),
]
middles = back(read(doll.data.polygons, "center"))
nearest = HEAD.measure(middles)
piece = np.where(middles[:, 1] > HEAD.centre[1], 0, 1)
for i, (limbs, axis) in enumerate(PATTERN, 1):
    for limb in limbs:
        distance, _, way = limb.measure(middles, full=True)
        closer = distance < nearest
        nearest[closer] = distance[closer]
        piece[closer] = (i * 2 + (way @ np.array(axis, np.float32) > 0))[closer]
cutting = bmesh.new()
cutting.from_mesh(doll.data)
cutting.faces.ensure_lookup_table()
# Crumbs along the cuts join the piece around them.
for _ in range(4):
    touching = [[e.link_faces[0].index + e.link_faces[1].index - face.index for e in face.edges if len(e.link_faces) == 2] for face in cutting.faces]
    for i, others in enumerate(touching):
        a = [piece[j] for j in others]
        if a and a.count(piece[i]) == 0 or (len(a) == 3 and a.count(piece[i]) == 1 and max(a.count(v) for v in a) == 2):
            piece[i] = max(a, key=a.count)
for edge in cutting.edges:
    edge.seam = len({piece[face.index] for face in edge.link_faces}) > 1
cutting.to_mesh(doll.data)
cutting.free()
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.unwrap(method="MINIMUM_STRETCH", margin=0.004, iterations=60)
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=True, margin=0.006, shape_method="CONCAVE")
bpy.ops.object.mode_set(mode="OBJECT")

# Colours are baked with some of the shadow that folds and limbs cast on the
# cloth around them, as the site does not work it out.
source_tree = velvet.node_tree
source = next(n for n in source_tree.nodes if n.type == "VERTEX_COLOR")
shadow = source_tree.nodes.new("ShaderNodeAmbientOcclusion")
shadow.inputs["Distance"].default_value = 0.16
shadow.samples = 16
soften = source_tree.nodes.new("ShaderNodeMapRange")
soften.inputs["To Min"].default_value = 0.45
times = source_tree.nodes.new("ShaderNodeMix")
times.data_type, times.blend_type = "RGBA", "MULTIPLY"
times.inputs["Factor"].default_value = 1
glow = source_tree.nodes.new("ShaderNodeEmission")
output = next(n for n in source_tree.nodes if n.type == "OUTPUT_MATERIAL")
source_tree.links.new(shadow.outputs["AO"], soften.inputs["Value"])
source_tree.links.new(source.outputs["Color"], times.inputs["A"])
source_tree.links.new(soften.outputs["Result"], times.inputs["B"])
source_tree.links.new(times.outputs["Result"], glow.inputs["Color"])

cloth, bsdf = material(NAME, 0.92, sheen=1)
doll.data.materials.append(cloth)
nodes, links = cloth.node_tree.nodes, cloth.node_tree.links
scene.render.engine = "CYCLES"
scene.cycles.samples = 32
scene.render.bake.use_selected_to_active = True
scene.render.bake.cage_extrusion = 0.006
scene.render.bake.max_ray_distance = 0.014
scene.render.bake.margin = 12
folder = tempfile.mkdtemp()


def bake(kind, name):
    image = bpy.data.images.new(name, SIZE * 2, SIZE * 2, float_buffer=True)
    image.colorspace_settings.name = "Non-Color" if kind == "NORMAL" else "Linear Rec.709"
    node = nodes.new("ShaderNodeTexImage")
    node.image = image
    nodes.active = node
    only(doll)
    full.select_set(True)
    bpy.ops.object.bake(type=kind)
    pixels = np.empty(SIZE * SIZE * 16, np.float32)
    image.pixels.foreach_get(pixels)
    # Baked twice as large, then averaged: finer lines, no jagged edges.
    pixels = pixels.reshape(SIZE, 2, SIZE, 2, 4).mean((1, 3))
    small = bpy.data.images.new(name + "-small", SIZE, SIZE)
    if kind != "NORMAL":
        c = np.clip(pixels[..., :3], 0, 1)
        pixels[..., :3] = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    else:
        small.colorspace_settings.name = "Non-Color"
    pixels[..., 3] = 1
    small.pixels.foreach_set(pixels.ravel())
    small.filepath_raw = os.path.join(folder, f"{name}.png")
    small.file_format = "PNG"
    small.save()
    node.image = small
    return node


pearls.hide_render = True
detail = bake("NORMAL", "relevo")
source_tree.links.new(glow.outputs[0], output.inputs["Surface"])
colours = bake("EMIT", "cor")
pearls.hide_render = False
links.new(colours.outputs["Color"], bsdf.inputs["Base Color"])
bump = nodes.new("ShaderNodeNormalMap")
links.new(detail.outputs["Color"], bump.inputs["Color"])
links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

# Where the threads of the room can hold it: the top of its back, from the
# middle of its box, as the site places it (Suspended in EntreFios.tsx).
corners = back(read(doll.data.vertices, "co"))
least, most = corners.min(0), corners.max(0)
centre = (least + most) / 2
print("size:", (most - least).round(3), "triangles:", len(doll.data.polygons) + len(pearls.data.polygons))
for name, x, y, z in (
    ("head", 95, 0, 0), ("left shoulder", 186, 0, 0.14), ("right shoulder", 186, 0, -0.14), ("hips left", 322, 0, 0.09),
    ("hips right", 322, 0, -0.09), ("left knee", 516, 0, 0.087), ("right knee", 516, 0, -0.075),
):
    hit, *_ = tree.ray_cast(Vector((spot(x, 0)[0], -z, 3)), Vector((0, 0, -1)))
    print(name, [round(float(v), 3) for v in (hit.x - centre[0], hit.z - least[1], -hit.y - centre[2])])

bpy.data.objects.remove(full)
bpy.ops.object.select_all(action="SELECT")
if PREVIEW:
    pictures(PREVIEW)
    bpy.ops.object.select_all(action="DESELECT")
    doll.select_set(True)
    pearls.select_set(True)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    use_selection=True,
    export_format="GLB",
    export_image_format="WEBP",
    export_image_quality=82,
    export_animations=False,
    export_extras=False,
)
print(OUT, os.path.getsize(OUT), "bytes")
