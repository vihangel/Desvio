"""Builds public/art/linscker/alem-das-amarras.glb: an approximation, made by the
museum from photographs, of "Além das Amarras" by Linscker Marim, as a figure
standing in the corset. It is not the artist's file. The mask and the velvet
cover the whole body, as in the photographs; the piece of fabric that hangs
under the corset there is not modelled.

Run from the project root, without opening Blender's window:

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    -P tools/figure/build.py -- [--preview folder]
  node tools/compact.mjs public/art/linscker/alem-das-amarras.glb

The body is a sum of soft shapes (a distance field) turned into a mesh; the
clothes are sheets, and the cords tubes. Colours and shade are kept in the
vertices, without textures. Coordinates are the site's, in metres: x to the
right of who looks at it, y up, z to the front.
"""
import math
import os
import sys

import bpy
import numpy as np
import openvdb

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
PREVIEW = os.path.abspath(ARGS[ARGS.index("--preview") + 1]) if "--preview" in ARGS else None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "art", "linscker", "alem-das-amarras.glb")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
chance = np.random.default_rng(7)
V = lambda *p: np.array(p, float)

VELVET, SATIN, LINING = (0.56, 0.2, 0.22), (0.68, 0.28, 0.25), (0.42, 0.08, 0.11)
RED, PLUM, ROSE = (0.8, 0.075, 0.02), (0.14, 0.006, 0.1), (0.5, 0.13, 0.18)
PEARL, MAGENTA, DARK = (0.95, 0.5, 0.66), (0.62, 0.03, 0.34), (0.06, 0.02, 0.025)
pieces = []


def add(name, vertices, faces, color, finish, smooth=True):
    """A mesh of one colour. `finish` picks the material: how it shines."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in vertices], [], [tuple(map(int, f)) for f in faces])
    mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj["color"], obj["finish"] = color, finish
    if smooth:
        mesh.shade_smooth()
    pieces.append(obj)
    return obj


def modify(obj, kind, **options):
    bpy.context.view_layer.objects.active = obj
    modifier = obj.modifiers.new(kind, kind)
    for key, value in options.items():
        setattr(modifier, key, value)
    bpy.ops.object.modifier_apply(modifier=modifier.name)


# --- body --------------------------------------------------------------------
# Tubes through points (x, y, z, radius), flattened from front to back.
def soft(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


STEP = 0.007
LOW, HIGH = V(-0.5, -0.02, -0.24), V(0.5, 1.8, 0.28)
axes = [np.arange(LOW[i], HIGH[i], STEP) for i in range(3)]
P = np.stack(np.meshgrid(*axes, indexing="ij"), -1).astype(np.float32)


def tube(points, flat=1.0):
    best = np.full(P.shape[:3], 9, np.float32)
    for (*a, ra), (*b, rb) in zip(points, points[1:]):
        a, b = np.array(a, np.float32), np.array(b, np.float32)
        scale = np.array([1, 1, 1 / flat], np.float32)
        d, q = (b - a) * scale, (P - a) * scale
        t = np.clip((q @ d) / max(1e-9, d @ d), 0, 1)
        best = np.minimum(best, np.linalg.norm(q - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t))
    return best


TORSO = [(0, 1.4, -0.01, 0.075), (0, 1.36, 0, 0.12), (0, 1.27, 0, 0.142), (0, 1.17, 0, 0.125), (0, 1.07, 0, 0.108), (0, 0.98, 0, 0.13), (0, 0.9, 0, 0.152), (0, 0.85, 0, 0.14)]
body = tube(TORSO, 0.72)
body = soft(body, tube([(-0.15, 1.395, -0.01, 0.055), (0.15, 1.395, -0.01, 0.055)], 0.85), 0.07)
HEAD = V(0.012, 1.615, 0.012)
head = np.linalg.norm((P - HEAD.astype(np.float32)) / np.array([0.083, 0.112, 0.098], np.float32), axis=-1)
head = (head - 1) * 0.085
jaw = tube([(0.01, 1.57, 0.03, 0.058), (0.012, 1.535, 0.052, 0.036)])
nose = tube([(0.012, 1.63, 0.1, 0.011), (0.012, 1.595, 0.113, 0.0135)])
head = soft(soft(head, jaw, 0.05), nose, 0.025)
body = soft(body, soft(tube([(0, 1.4, -0.015, 0.062), (0.005, 1.52, -0.005, 0.054)]), head, 0.04), 0.05)
ARMS = []
for s in (-1, 1):
    up = 0.02 if s > 0 else 0
    shoulder, elbow, wrist = V(s * 0.185, 1.385, -0.01), V(s * 0.385, 1.13 + up, -0.03), V(s * 0.24, 0.99 + up, 0.18)
    ARMS.append((s, shoulder, elbow, wrist))
    arm = tube([(*shoulder, 0.058), (*(shoulder * 0.5 + elbow * 0.5), 0.049), (*elbow, 0.043), (*(elbow * 0.6 + wrist * 0.4), 0.041), (*wrist, 0.0265)])
    body = soft(body, arm, 0.045)
    palm = wrist + V(-s * 0.045, -0.04, 0.036)
    hand = tube([(*wrist, 0.025), (*palm, 0.03)], 0.7)
    for i in range(4):
        root = palm + V(-s * (0.006 + 0.004 * i), 0.02 - 0.0165 * i, 0.006)
        tip = root + V(-s * (0.05 - 0.007 * i), -0.05 - 0.005 * i, 0.022)
        hand = soft(hand, tube([(*root, 0.0115), (*tip, 0.008)]), 0.008)
    thumb = tube([(*(wrist + V(-s * 0.018, 0.0, 0.02)), 0.013), (*(wrist + V(-s * 0.055, 0.016, 0.034)), 0.009)])
    body = soft(body, soft(hand, thumb, 0.012), 0.015)
    # One leg takes the weight; the other steps out.
    out = 0.03 if s > 0 else 0
    leg = tube(
        [(s * 0.078, 0.87, 0, 0.088), (s * 0.09 + out * 0.4, 0.68, 0.008, 0.075), (s * 0.1 + out * 0.8, 0.47, 0.018, 0.052),
         (s * 0.108 + out, 0.33, -0.004, 0.053), (s * 0.115 + out * 1.3, 0.1, -0.012, 0.034), (s * 0.115 + out * 1.3, 0.06, -0.01, 0.036)]
    )
    x = s * 0.115 + out * 1.3
    foot = tube([(x, 0.045, -0.035, 0.034), (x + s * 0.012, 0.036, 0.055, 0.034), (x + s * 0.024, 0.026, 0.13, 0.024)])
    body = soft(soft(body, leg, 0.035), foot, 0.03)
# Folds of the velvet, across the joints.
wave = lambda q, f, p: np.sin(q * f + p)
folds = 0.0035 * wave(P[..., 1] + 0.35 * np.abs(P[..., 0]) + 0.2 * P[..., 2], 120, 3 * np.sin(P[..., 0] * 31))
where = sum(np.exp(-(((P[..., 1] - y) / w) ** 2)) for y, w in ((0.45, 0.06), (0.1, 0.05), (1.44, 0.04), (0.82, 0.035)))
body = body + folds * np.clip(where, 0, 1) + 0.0016 * wave(P[..., 0], 47, P[..., 1] * 29) * wave(P[..., 1], 39, P[..., 2] * 41)
grid = openvdb.FloatGrid(0.1)
grid.copyFromArray(body.astype(np.float32))
points, triangles, quads = grid.convertToPolygons(0.0, 0.0)
velvet = add("body", points * STEP + LOW, [*triangles, *quads], VELVET, "velvet")
modify(velvet, "SMOOTH", factor=0.5, iterations=4)
modify(velvet, "DECIMATE", ratio=0.2)
del body, grid
depsgraph = bpy.context.evaluated_depsgraph_get()


def touch(p, way):
    """Where a line from far outside, towards the body, meets it, and the way out."""
    way = np.array(way, float) / np.linalg.norm(way)
    start = np.array(p, float) + way * 0.6
    from mathutils import Vector

    to = lambda q: Vector((q[0], -q[2], q[1]))
    hit, where, normal, _ = velvet.ray_cast(to(start), to(-way), distance=1.2)
    if not hit:
        return np.array(p, float), way
    return V(where.x, where.z, -where.y), V(normal.x, normal.z, -normal.y)


# --- clothes -----------------------------------------------------------------
def sheet(name, rows, columns, at, color, thick=0.004, closed=False, lining=None, core=None):
    """`core` gives the point each part faces away from: the body or an arm."""
    vertices = [at(u / columns, v / rows) for v in range(rows + 1) for u in range(columns + (0 if closed else 1))]
    n = columns if closed else columns + 1
    faces = [(r * n + c, r * n + (c + 1) % n, (r + 1) * n + (c + 1) % n, (r + 1) * n + c) for r in range(rows) for c in range(columns)]
    facing = 0
    for f in faces:
        a, b, c = (np.array(vertices[i]) for i in f[:3])
        middle = (a + c) / 2
        facing += np.cross(b - a, c - a) @ (middle - (core(middle) if core else V(0, middle[1], 0)))
    if facing < 0:
        faces = [f[::-1] for f in faces]
    obj = add(name, vertices, faces, color, "satin")
    if lining:
        inside = add(name + "-lining", [np.array(p) for p in vertices], [f[::-1] for f in faces], lining, "satin")
        modify(inside, "DISPLACE", strength=thick, mid_level=0)
    return obj


def waist(y):
    """How wide the torso is at a height, for the corset to follow it."""
    ys, rs = zip(*[(p[1], p[3]) for p in reversed(TORSO)])
    return float(np.interp(y, ys, rs))


bell = lambda x, w: math.exp(-((x / w) ** 2))


def corset(u, v):
    a = u * 2 * math.pi  # 0 in front
    front = max(0.0, math.cos(a))
    side = abs(math.atan2(math.sin(a), math.cos(a)))
    top = 1.225 + 0.075 * bell(side - 0.55, 0.42) - 0.012 * bell(side, 0.16)
    low = 0.955 - 0.075 * bell(side, 0.3)
    y = top + (low - top) * v
    r = waist(y) + 0.011
    cup = 0.042 * bell(side - 0.52, 0.3) * bell(y - 1.225, 0.05)
    seam = 0.0024 * abs(math.sin(a * 5.25)) ** 0.4
    x, z = math.sin(a) * (r + cup * 0.35 + seam), math.cos(a) * (r * 0.74 + cup + seam + 0.004 * front)
    return x, y, z


sheet("corset", 24, 84, corset, SATIN, closed=True)


def on_corset(a, v, out=0.004):
    p = V(*corset((a / (2 * math.pi)) % 1, v))
    way = V(math.sin(a), 0, math.cos(a) * 1.3)
    return p + way / np.linalg.norm(way) * out


def tubes(name, path, radius, color, finish="cord", sides=6, twist=True):
    path = np.array(path, float)
    vertices, faces = [], []
    for i, p in enumerate(path):
        d = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
        d /= max(1e-9, np.linalg.norm(d))
        a = np.cross(d, (0, 0, 1) if abs(d[2]) < 0.9 else (1, 0, 0))
        a /= np.linalg.norm(a)
        b = np.cross(d, a)
        for k in range(sides):
            t = 2 * math.pi * k / sides + (i * 0.9 if twist else 0)
            r = radius * (1 + (0.28 * math.cos(2 * (2 * math.pi * k / sides)) if twist else 0))
            vertices.append(p + (a * math.cos(t) + b * math.sin(t)) * r)
        if i:
            m = (i - 1) * sides
            faces += [(m + k, m + (k + 1) % sides, m + sides + (k + 1) % sides, m + sides + k) for k in range(sides)]
    n = len(vertices)
    faces += [tuple(range(sides))[::-1], tuple(range(n - sides, n))]
    return add(name, vertices, faces, color, finish)


def beads(name, spots, radius, color):
    """Little balls: an icosahedron split once each."""
    import bmesh

    ball = bmesh.new()
    bmesh.ops.create_icosphere(ball, subdivisions=2 if radius > 0.0055 else 1, radius=1)
    unit = [np.array(v.co) for v in ball.verts]
    shape = [[v.index for v in f.verts] for f in ball.faces]
    ball.free()
    vertices, faces = [], []
    for p in spots:
        n = len(vertices)
        vertices += [np.array(p) + q * radius for q in unit]
        faces += [[n + i for i in f] for f in shape]
    add(name, vertices, faces, color, "pearl")


# Trims along the edges, and the laced middle.
for v in (0.0, 1.0):
    tubes("trim", [on_corset(a, v, 0.001) for a in np.linspace(0, 2 * math.pi, 97)], 0.0042, SATIN, "satin", twist=False)
for a in (-0.2, 0.0, 0.2):
    tubes("bone", [on_corset(a, v, 0.001) for v in np.linspace(0.02, 0.99, 22)], 0.0026, SATIN, "satin", twist=False)


# The skirt opens from the waist in stiff petals, turned up at the end.
def petal(a0, a1, length, lift, seed):
    def at(u, v):
        a = a0 + (a1 - a0) * u
        corner = (2 * u - 1) ** 2
        middle = 1 - corner**2
        reach = v * length * (0.8 + 0.2 * middle)
        r = waist(1.03) + 0.018 + 0.95 * reach * (0.55 + 0.75 * v) + 0.014 * math.sin(u * 8 + seed) * v + 0.045 * corner**2 * v * v
        y = 1.035 - reach * (1.02 - lift * v * v) + 0.05 * v * v * (2 * u - 1) ** 2
        return math.sin(a) * r, y, math.cos(a) * r * 0.86

    sheet("petal", 10, 20, at, SATIN, lining=LINING)
    tubes("hem", [at(u, 1) for u in np.linspace(0, 1, 26)], 0.0036, SATIN, "satin", sides=4, twist=False)
    for u in (0, 1):
        tubes("hem", [at(u, v) for v in np.linspace(0, 1, 12)], 0.003, SATIN, "satin", twist=False)


for a0, a1, length, lift, seed in (
    (0.2, 1.12, 0.215, 0.3, 0), (-1.12, -0.2, 0.225, 0.25, 2), (0.95, 2.05, 0.2, 0.5, 1), (-2.05, -0.95, 0.2, 0.45, 4), (1.95, 3.2, 0.23, 0.35, 3), (3.1, 4.35, 0.23, 0.35, 5),
):
    petal(a0, a1, length, lift, seed)


# On each arm, two stiff ruffles that open from the same lacing.
def frame(axis):
    a = np.cross(axis, (0, 0, 1))
    a /= np.linalg.norm(a)
    return a, np.cross(axis, a)


pins, CUFF = [], {}
for s, shoulder, elbow, _ in ARMS:
    axis = (elbow - shoulder) / np.linalg.norm(elbow - shoulder)
    a, b = frame(axis)
    middle = shoulder + axis * 0.165

    core = lambda p, o=shoulder, d=axis: o + d * ((p - o) @ d)

    def ruffle(way, length, wide, seed):
        def at(u, v, axis=axis, a=a, b=b, middle=middle):
            t = u * 2 * math.pi
            ripple = 1 + 0.34 * math.sin(2 * t + seed) + 0.14 * math.sin(5 * t + 2 * seed)
            r = 0.05 + wide * v**1.25 * ripple
            along = way * length * v * (1 - 0.18 * math.sin(2 * t + seed + 0.8) * v)
            return middle + axis * along + (a * math.cos(t) + b * math.sin(t)) * r

        sheet("ruffle", 9, 48, at, SATIN, closed=True, lining=LINING, core=core)
        tubes("ruffle-hem", [at(u, 1) for u in np.linspace(0, 1, 49)], 0.0034, SATIN, "satin", sides=4, twist=False)
        return at

    upper, lower = ruffle(-1, 0.135, 0.085, 0.6 if s > 0 else 2.4), ruffle(1, 0.15, 0.1, 2.0 if s > 0 else 0.2)
    CUFF[s] = (upper, lower)

# --- cords -------------------------------------------------------------------
rope = 0.0042


def hang(p, q, sag, color):
    """A cord loose between two pins, resting on what is under it."""
    p, q = np.array(p), np.array(q)
    path = []
    for t in np.linspace(0, 1, 22):
        spot = p + (q - p) * t
        spot[1] -= sag * 4 * t * (1 - t)
        r = waist(min(1.36, max(0.86, spot[1]))) + 0.02
        if abs(spot[0]) < r:
            surface = 0.74 * math.sqrt(max(0, r * r - spot[0] ** 2)) + 0.034 * bell(abs(spot[0]) - 0.075, 0.05) * bell(spot[1] - 1.225, 0.05)
            spot[2] = max(spot[2], surface + 0.004)
        path.append(spot)
    tubes("cord", path, rope, color)
    pins.extend([p, q])


def fall(p, length, color, swing=0.0, out=0.0):
    """A cord that comes straight down, with a knot and a loose end."""
    p = np.array(p)
    way = V(swing, 0, out)
    n = max(8, int(length / 0.03))
    path = [p + V(0, -length * t, 0) + way * math.sin(t * math.pi * 0.5) + V(0.004 * math.sin(t * 9 + p[0] * 40), 0, 0) for t in np.linspace(0, 1, n)]
    tubes("cord", path, rope, color)
    end = path[-1]
    beads("knot", [end], 0.0075, color)
    for k in range(4):
        spread = V(0.007 * math.cos(k * 1.6), -0.03, 0.007 * math.sin(k * 1.6))
        tubes("end", [end, end + spread * 0.5, end + spread], 0.0016, color, sides=3, twist=False)
    pins.append(p)


# Across the corset, from cup to cup and to the waist.
for a, va, b_, vb, sag, color in (
    (-0.95, 0.06, -0.12, 0.1, 0.075, RED), (0.95, 0.06, 0.12, 0.1, 0.085, RED), (-0.62, 0.04, 0.3, 0.62, 0.05, PLUM), (0.62, 0.02, -0.35, 0.6, 0.06, ROSE),
    (-0.2, 0.08, 0.75, 0.6, 0.05, RED), (0.2, 0.08, -0.75, 0.62, 0.045, PLUM), (-1.0, 0.3, 0.4, 0.75, 0.05, ROSE), (1.0, 0.28, -0.3, 0.8, 0.055, RED), (-0.5, 0.45, 0.55, 0.45, 0.07, PLUM), (-0.8, 0.02, -0.4, 0.05, 0.06, ROSE), (0.8, 0.02, 0.4, 0.05, 0.07, PLUM), (-0.9, 0.7, 0.9, 0.7, 0.06, RED), (-1.1, 0.5, 0.0, 0.7, 0.03, PLUM), (1.1, 0.5, 0.05, 0.85, 0.03, RED),
):
    hang(on_corset(a, va), on_corset(b_, vb), sag, color)
# Down from the waist and the skirt.
for a, v, length, color, swing, out in (
    (-0.75, 0.62, 0.62, RED, -0.05, 0.13), (-0.5, 0.75, 0.74, ROSE, -0.02, 0.15), (-0.15, 0.85, 0.56, PLUM, 0.0, 0.13), (0.06, 0.9, 0.66, ROSE, 0.0, 0.13), (0.24, 0.8, 0.5, RED, 0.01, 0.14),
    (0.6, 0.7, 0.78, PLUM, 0.05, 0.14), (0.85, 0.6, 0.6, RED, 0.06, 0.12), (1.2, 0.6, 0.7, ROSE, 0.13, 0.06), (-1.2, 0.6, 0.72, PLUM, -0.13, 0.06), (1.5, 0.62, 0.55, RED, 0.16, 0.02), (-1.5, 0.62, 0.58, RED, -0.16, 0.02),
):
    fall(on_corset(a, v), length, color, swing, out)
# Over the ruffles, and hanging from their edges.
for s, (upper, lower) in CUFF.items():
    for i, (u, w, color) in enumerate(((0.05, 0.4, RED), (0.3, 0.72, PLUM), (0.55, 0.95, ROSE), (0.8, 0.2, RED))):
        p, q = upper(u, 0.93), lower(w, 0.9)
        middle = lower((u + w) / 2 % 1, 0.25) if i % 2 else upper((u + w) / 2 % 1, 0.3)
        path = [(1 - t) ** 2 * p + 2 * t * (1 - t) * (middle * 1.0 + V(0, -0.02, 0.1)) + t * t * q for t in np.linspace(0, 1, 18)]
        tubes("cord", path, rope, color)
        pins.extend([p, q])
    for u, length, color in ((0.08, 0.3, ROSE), (0.27, 0.46, RED), (0.46, 0.34, PLUM), (0.66, 0.56, RED), (0.88, 0.42, PLUM)):
        fall(lower(u, 1.0), length, color, 0.01 * s)
beads("pins", pins, 0.0062, MAGENTA)

# --- mask --------------------------------------------------------------------
for s in (-1, 1):
    eye = HEAD + V(s * 0.037, 0.012, 0)
    ring, inside = [], []
    for k in range(18):
        t = 2 * math.pi * k / 18
        ring.append(eye + V(math.cos(t) * 0.0235, math.sin(t) * 0.0165 + s * math.cos(t) * 0.003, 0))
    ring = [touch(p, (0, 0, 1)) for p in ring]
    beads("eye", [p + n * 0.003 for p, n in ring], 0.0046, PEARL)
    centre, normal = touch(eye, (0, 0, 1))
    rim = [p + n * 0.0018 for p, n in ring]
    add("eye-hole", [centre + normal * 0.0022, *rim], [(0, 1 + k, 1 + (k + 1) % 18) for k in range(18)], DARK, "satin")
lips = []
for row, count in ((0, 5), (1, 8), (2, 9), (3, 7), (4, 4)):
    for k in range(count):
        x = (k - (count - 1) / 2) * 0.0068
        lips.append(V(HEAD[0] + x, 1.566 - (row - 2) * 0.0062 + (0.002 if row == 0 and abs(x) < 0.004 else 0), 0))
beads("mouth", [p + n * 0.0025 for p, n in (touch(q, (0, 0, 1)) for q in lips)], 0.0041, MAGENTA)

# --- colours, with the shade of what is around -------------------------------
bpy.ops.object.select_all(action="DESELECT")
groups = {}
for obj in pieces:
    mesh = obj.data
    paint = mesh.color_attributes.new("Shade", "FLOAT_COLOR", "POINT")
    co = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    colour = np.ones((len(co), 4), np.float32)
    colour[:, :3] = obj["color"]
    if obj["finish"] == "velvet":
        # Crushed pile: lighter where it is brushed the other way.
        patches = np.sin(co[:, 0] * 37 + 3 * np.sin(co[:, 2] * 19)) * np.sin(co[:, 2] * 23 + 2 * np.sin(co[:, 0] * 29)) + 0.4 * chance.normal(size=len(co)) * 0.3
        light = np.clip(0.35 + 0.65 * patches, 0, 1)[:, None]
        colour[:, :3] = colour[:, :3] * (1 - light * 0.5) + np.array((0.74, 0.42, 0.42)) * light * 0.5
    mesh.attributes.new("Base", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.clip(colour, 0, 1).ravel())
    groups.setdefault(obj["finish"], []).append(obj)
SHINE = {"velvet": (0.92, 0), "satin": (0.42, 0), "cord": (0.85, 0), "pearl": (0.22, 0.05)}
whole = []
for finish, objects in groups.items():
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = obj.data.name = finish
    material = bpy.data.materials.new(finish)
    material.use_nodes = True
    shader = material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value, shader.inputs["Metallic"].default_value = SHINE[finish]
    material.use_backface_culling = False
    attribute = material.node_tree.nodes.new("ShaderNodeVertexColor")
    attribute.layer_name = "Shade"
    material.node_tree.links.new(attribute.outputs["Color"], shader.inputs["Base Color"])
    obj.data.materials.clear()
    obj.data.materials.append(material)
    obj.data.color_attributes.active_color = obj.data.color_attributes["Shade"]
    whole.append(obj)
scene.render.engine = "CYCLES"
scene.cycles.samples = 48
scene.world = bpy.data.worlds.new("world")
scene.world.light_settings.distance = 0.22
scene.render.bake.target = "VERTEX_COLORS"
for obj in whole:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.bake(type="AO")
    n = len(obj.data.vertices)
    shade, base = np.empty(n * 4, np.float32), np.empty(n * 4, np.float32)
    obj.data.attributes["Shade"].data.foreach_get("color", shade)
    obj.data.attributes["Base"].data.foreach_get("color", base)
    shade, base = shade.reshape(-1, 4), base.reshape(-1, 4)
    # Small things touch what is under them: a light shade, or they go black.
    least = {"velvet": 0.3, "satin": 0.42}.get(obj.name, 0.68)
    base[:, :3] *= (least + (1 - least) * np.clip(shade[:, :1] * 1.12, 0, 1)) ** 1.15
    obj.data.attributes["Shade"].data.foreach_set("color", base.ravel())
    obj.data.attributes.remove(obj.data.attributes["Base"])
print("triangles", {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in whole}, flush=True)
bpy.ops.object.select_all(action="SELECT")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_texcoords=False, export_animations=False)
print("DONE", os.path.getsize(OUT), flush=True)

if PREVIEW:
    os.makedirs(PREVIEW, exist_ok=True)
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.72, 0.73, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    for at, energy, size in (((1.6, -2.4, 2.6), 90, 1.2), ((-2, -1.6, 1.6), 30, 1.5)):
        light = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA"))
        light.data.energy, light.data.size, light.location = energy, size, at
        scene.collection.objects.link(light)
        light.rotation_euler = (__import__("mathutils").Vector((0, 0, 1)) - light.location).to_track_quat("-Z", "Y").to_euler()
    camera = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.cycles.samples = 24
    scene.render.resolution_x, scene.render.resolution_y = 560, 900
    scene.view_settings.view_transform = "Standard"
    Vector = __import__("mathutils").Vector
    for name, at, to, lens in (("frente", (0, -3.4, 1.3), (0, 0, 0.9), 55), ("lado", (2.4, -2.4, 1.4), (0, 0, 0.9), 55), ("rosto", (0.25, -1.5, 1.55), (0, 0, 1.35), 65)):
        camera.location = at
        camera.data.lens = lens
        camera.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(PREVIEW, name + ".png")
        bpy.ops.render.render(write_still=True)
