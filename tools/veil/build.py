"""Builds public/art/linscker/aquendada.glb: an approximation, made by the museum
from photographs, of "Aquendada" by Linscker Marim: a round base under pink
tulle, tied with a bow and open at the top like a cup. It is not the artist's
file. What the veil covers is reduced to plain, smooth volumes.

Run from the project root, without opening Blender's window:

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    -P tools/veil/build.py
  node tools/compact.mjs public/art/linscker/aquendada.glb
  node tools/lighten.mjs public/art/linscker/aquendada.glb

Measures are in centimetres, taken from the photographs: x to the right of who
looks at it, y away from them, z up. Colours are in the vertices; the net and the
lace are small pictures drawn here, which repeat.
"""
import math
import os
import tempfile

import bpy
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "art", "linscker", "aquendada.glb")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
chance = np.random.default_rng(5)
TAU = math.tau

LACE, SEAM = (216, 10, 104), (255, 226, 218)
POMPOMS = [(212, 14, 72), (240, 112, 152)]
BEAD, FLOWER = (188, 18, 140), (226, 44, 150)
THREAD, PEARL = (250, 84, 168), (255, 225, 240)
# Cloth is never of one colour: each goes from its shade to its light. They are
# stronger than in the photographs because the light of the site washes them out.
NET = (226, 4, 124), (255, 80, 180), (255, 146, 210)
SATIN = (196, 40, 54), (252, 104, 102), (255, 172, 158)
DISCS = (196, 20, 140), (246, 84, 190), (255, 132, 212)
TRIM = (176, 0, 78), (224, 16, 116), (246, 84, 160)
LIGHT = np.array((-0.45, -0.7, 0.55))


def linear(color):
    c = np.array(color, float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def between(colors, t):
    """From the shade (0) to the light (1), through the colour itself (0.5)."""
    t = np.clip(np.asarray(t, float), 0, 1)
    return np.stack([np.interp(t, (0, 0.5, 1), part) for part in zip(*colors)], -1)


# --- pieces ------------------------------------------------------------------
# Each is a list of points, faces, colours and, for cloth with a picture, where
# in the picture each point is.
solid, net, lace = [], [], []


def add(points, faces, color, shade=None, to=solid, uv=None, alpha=None):
    points = np.asarray(points, float).reshape(-1, 3)
    colors = np.ones((len(points), 4))
    colors[:, :3] = linear(np.asarray(color, float).reshape(-1, 3))
    if shade is not None:
        colors[:, :3] *= np.asarray(shade, float).reshape(-1, 1)
    if alpha is not None:
        colors[:, 3] = np.asarray(alpha, float).ravel()
    to.append((points, faces, colors, None if uv is None else np.asarray(uv, float).reshape(-1, 2)))


def quads(rows, columns, closed=False):
    """Faces of a grid of points, whose last column may meet the first."""
    faces = []
    for i in range(rows - 1):
        for j in range(columns if closed else columns - 1):
            k = (j + 1) % columns
            faces.append((i * columns + j, i * columns + k, (i + 1) * columns + k, (i + 1) * columns + j))
    return faces


def smooth(points, steps):
    """A curve through the points."""
    p = np.array(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = (np.arange(steps) / steps)[:, None]
    parts = [
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
        for a, b, c, d in zip(p, p[1:], p[2:], p[3:])
    ]
    return np.vstack([*parts, p[-2:-1]])


def tube(path, radius, color, sides=5):
    path = np.array(path, float)
    along = np.gradient(path, axis=0)
    along /= np.linalg.norm(along, axis=1)[:, None]
    up = np.where(np.abs(along[:, 2:]) > 0.9, [[1.0, 0, 0]], [[0, 0, 1.0]])
    a = np.cross(along, up)
    a /= np.linalg.norm(a, axis=1)[:, None]
    b = np.cross(along, a)
    turn = np.arange(sides) * TAU / sides
    rings = path[:, None] + radius * (a[:, None] * np.cos(turn)[:, None] + b[:, None] * np.sin(turn)[:, None])
    color = np.asarray(color, float)
    if color.ndim == 2:
        color = np.repeat(color, sides, 0)
    add(rings, quads(len(path), sides, True), color)


def ball(centre, radii, color, rows=8, columns=12, ruffle=0.0):
    down = np.linspace(0, math.pi, rows)[:, None]
    round_ = np.arange(columns)[None] * TAU / columns
    way = np.stack([np.sin(down) * np.cos(round_), np.sin(down) * np.sin(round_), np.cos(down) * np.ones_like(round_)], -1)
    size, shade = np.ones(way.shape[:2]), 0.86 + 0.24 * (way @ LIGHT)
    if ruffle:
        # Gathered cloth: deep wavy folds.
        q = way * 5.2 + chance.uniform(0, 9, 3)
        wave = np.sin(q[..., 0] + 1.6 * np.sin(q[..., 1] * 1.3)) + np.sin(q[..., 1] * 1.2 + 1.7 * np.sin(q[..., 2] * 1.1))
        wave += np.sin(q[..., 2] * 1.3 + 1.5 * np.sin(q[..., 0]))
        fold = 1 - np.clip(np.abs(wave) / 1.1, 0, 1)
        size, shade = 1 - ruffle * (1 - fold), shade * (0.42 + 0.78 * fold)
    add(centre + way * size[..., None] * radii, quads(rows, columns, True), color, shade)


# --- base --------------------------------------------------------------------
TOP = 2.0
turn = np.arange(72) * TAU / 72
rim = lambda r, z: np.stack([r * np.cos(turn), r * np.sin(turn), np.full(72, z)], 1)
add(np.stack([rim(0.01, 0.4), rim(8.9, 0.4), rim(9.1, 0.6), rim(9.1, TOP - 0.15), rim(8.9, TOP), rim(0.01, TOP)]), quads(6, 72, True), between(DISCS, np.repeat([0.5, 0.15, 0.1, 0.3, 0.45, 0.45], 72)))
# Felt, lighter where the light comes from and darker under the veil's edge.
radii = np.linspace(0.02, 8.9, 14)
felt = [[(r * math.cos(a), r * math.sin(a), TOP + 0.03) for a in turn] for r in radii]
lit = [[0.3 + 0.045 * r - 0.3 * (r / 8.9) ** 6 - 0.14 * math.sin(a) * r / 8.9 for a in turn] for r in radii]
add(felt, quads(14, 72, True), between(DISCS, np.ravel(lit)))
COUNT = 26
for i in range(COUNT):
    angle = (i + 0.5) * TAU / COUNT
    centre = np.array([9.75 * math.cos(angle), 9.75 * math.sin(angle), 1.28])
    ball(centre, (1.28, 1.28, 1.28), POMPOMS[i % 2], 20, 26, ruffle=0.3)
for ring, many in ((7.7, 17), (5.6, 11)):
    for i in range(many):
        angle = (i + chance.uniform(-0.2, 0.2)) * TAU / many + ring
        r = ring + chance.uniform(-0.4, 0.4)
        ball((r * math.cos(angle), r * math.sin(angle), TOP + 0.12), (0.24, 0.24, 0.22), BEAD, 6, 8)

# --- under the veil: two plain, smooth volumes, without details ---------------
turn48 = np.arange(48) * TAU / 48
CLOTH = (156, 62, 50), (236, 138, 98), (255, 194, 152)


def volume(x, y, outline):
    """A smooth round shape, darker near the base and away from the light."""
    points, tones = [], []
    for r, z in smooth(outline, 6):
        up = np.clip((z - outline[-1][1]) / (outline[0][1] - outline[-1][1]), 0, 1)
        points.append(np.stack([x + r * np.cos(turn48), y + r * np.sin(turn48), np.full(48, z)], 1))
        facing = np.cos(turn48) * LIGHT[0] + np.sin(turn48) * LIGHT[1]
        tones.append(0.24 + 0.34 * up**0.6 + 0.24 * facing * min(1, r / 1.5))
    add(np.stack(points), quads(len(points), 48, True), between(CLOTH, np.ravel(tones)))


volume(-2.2, 0.6, [(0.01, 10.6), (1.3, 10.55), (1.75, 10.2), (1.85, 9.4), (1.85, 6), (1.95, 3.4), (2.3, TOP)])
volume(1.5, -0.5, [(0.01, 4.4), (1.3, 4.25), (2.4, 3.7), (2.9, 2.9), (2.8, TOP)])

# --- tulle -------------------------------------------------------------------
AROUND = 220
theta = np.arange(AROUND + 1) * TAU / AROUND  # the last point is the first again
NECK = 21.5
CELL = 2.4  # size of the picture of the net


def pleats(seed, waves):
    """Folds around the cloth, from -1 to 1, sharper outwards."""
    own = np.random.default_rng(seed)
    total = sum(np.sin(k * theta + own.uniform(0, TAU)) * w for k, w in waves)
    return total / sum(w for _, w in waves)


wide, fine = pleats(1, [(3, 1), (5, 0.9), (8, 0.7)]), pleats(2, [(13, 1), (19, 0.8), (29, 0.5)])


def sheet(rows, width, glow):
    """Tulle through rows of points, as wide as the cloth really is. `glow` says
    how light each row is."""
    rows = np.array(rows)
    # Where the cloth bends it is seen edge on: closer, and of a deeper colour.
    ring = rows[:, :-1]
    bend = np.linalg.norm(np.roll(ring, 2, 1) + np.roll(ring, -2, 1) - 2 * ring, axis=2)
    span = np.linalg.norm(np.roll(ring, 2, 1) - np.roll(ring, -2, 1), axis=2)
    bend = np.clip(1.5 * bend / (span + 1e-6), 0, 1)
    bend = np.concatenate([bend, bend[:, :1]], 1)
    color = between(NET, np.asarray(glow)[:, None] + 0.1 * wide - 0.42 * bend)
    steps = np.linalg.norm(np.diff(rows, axis=0), axis=2).mean(1)
    v = np.concatenate([[0], np.cumsum(steps)])[:, None] * np.ones(AROUND + 1)
    u = np.ones((len(rows), 1)) * np.arange(AROUND + 1) / AROUND * round(width / CELL) * CELL
    # Gathered, the net is closer and lets less through.
    perimeter = np.linalg.norm(np.diff(rows, axis=1), axis=2).sum(1)
    alpha = np.clip(0.55 * (1 + 0.8 * (width / perimeter - 1)), 0.55, 1)[:, None] * (1 + 0.75 * bend)
    add(rows, quads(len(rows), AROUND + 1), color, to=net, uv=np.stack([u, v], -1) / CELL, alpha=np.clip(alpha, 0, 1))
    return rows


# Below the bow: a soft tent that falls past the base and is tucked under it.
lower = []
for z, r in smooth([(NECK, 1.0), (19.5, 2.9), (16.5, 5.4), (12.5, 8.4), (9, 10.6), (6, 12.0), (4.2, 12.1), (3, 10.9), (2.3, 9.7), (1.8, 8.9)], 5):
    free = np.clip((NECK - z) / 9, 0, 1) * np.clip((z - 1.7) / 4, 0, 1)
    gather = np.clip(1 - (NECK - z) / 8, 0, 1)
    # Stiff cloth does not curve: it breaks in flat sides with sharp corners, which
    # move as they go down.
    crease = 1 - np.abs(np.mod(7 * theta / TAU + 0.12 * np.sin(z / 3) + 0.3, 1) * 2 - 1)
    size = r * (0.93 + 0.2 * crease * free + 0.1 * wide * free + 0.03 * fine * free + 0.3 * fine * gather)
    # Two corners stand out, to the sides.
    size += free * 2.2 * (np.clip(np.cos(theta + 0.25), 0, 1) ** 14 + np.clip(-np.cos(theta - 0.1), 0, 1) ** 14)
    drop = (1.7 * wide - 1.2 * crease + 0.6) * free
    lower.append(np.stack([size * 1.04 * np.cos(theta), size * 0.9 * np.sin(theta), z + drop], 1))
sheet(lower, 84, [0.1 + 0.62 * np.clip((NECK - row[:, 2].mean()) / 13, 0, 1) for row in lower])

# Above it: a cup whose mouth is a long loop, wider to the left.
MOUTH = dict(z=52.3, half=13.6, deep=3.9, aside=-3.6)
lip = MOUTH["z"] + 1.5 * np.sin(theta * 1.0 + 0.5) * 0.5 + 1.6 * np.cos(theta) ** 2 * -1 + 0.5 * wide
upper = []
for t in np.linspace(0, 1, 34):
    open_ = 0.25 * t**0.6 + 0.75 * t**1.02
    z = NECK + (lip - NECK) * t
    half = 1.0 + (MOUTH["half"] - 1.0) * open_
    deep = 0.95 + (MOUTH["deep"] - 0.95) * open_
    fold = 1 + (0.3 * (1 - t) ** 2 + 0.03) * fine
    # The right side keeps some of its pleats up to the mouth.
    right = np.clip(np.cos(theta - 0.25), 0, 1)
    push = (1.9 * np.sin(9 * theta + 0.8) * right**0.7 + 0.7 * wide) * open_
    swing = 1.5 * np.sin(9 * theta - 0.6) * right * open_
    upper.append(
        np.stack(
            [half * np.cos(theta) * fold + MOUTH["aside"] * open_ + swing, deep * np.sin(theta) * fold + push * 0.9, z], 1
        )
    )
upper = sheet(upper, 74, 0.05 + 0.8 * np.linspace(0, 1, 34) ** 0.7)

# Two seams, each a line of blanket stitch.
for column in (int(AROUND * 0.535), int(AROUND * 0.955)):
    for rows, from_, to in ((upper, 7, 33), (np.array(lower), 14, 38)):
        path = rows[from_:to, column] + (0, -0.06, 0)
        tube(path, 0.085, LACE, 4)
        inward = rows[from_:to, column + 3] - rows[from_:to, column]
        for point, way in zip(path[::2], inward[::2]):
            way = way / (np.linalg.norm(way) + 1e-9)
            tube([point, point + way * 0.45, point + way * 0.9], 0.075, LACE, 4)

# Lace around the mouth, a little outside the tulle.
mouth = upper[-1]
middle = np.array([MOUTH["aside"], 0, 0])
out = (mouth - middle) * (1, 1, 0)
out /= np.linalg.norm(out, axis=1)[:, None]
length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(mouth, axis=0), axis=1))])
TILE = 3.4
u = length / length[-1] * round(length[-1] / TILE)
band = [mouth + out * 0.14 + (0, 0, -1.9 + 3.9 * s) for s in (0, 0.33, 0.66, 1)]
tone = [s * 0.45 + 0.2 + 0.25 * wide + 0.2 * np.sin(u * TAU) * s for s in (0, 0.33, 0.66, 1)]
add(band, quads(4, AROUND + 1), between(TRIM, tone), to=lace, uv=np.stack([np.stack([u, np.full_like(u, s)], -1) for s in (0, 0.33, 0.66, 1)]))

# Where the threads that hold it are tied. The scene draws them to the ceiling.
ties = []
for column in (int(AROUND * 0.64), int(AROUND * 0.3), int(AROUND * 0.9)):
    x, y, z = mouth[column]
    ties.append((x, y, z + 0.9))
    tube(smooth([(x, y, z - 1.2), (x + 0.1, y, z + 0.5), (x - 0.1, y, z + 2.2)], 5), 0.08, THREAD, 5)
    tube(smooth([(x, y, z + 0.9), (x + 0.9, y - 0.2, z + 1.3), (x + 1.5, y - 0.3, z + 0.7)], 5), 0.06, THREAD, 4)

# --- bow ---------------------------------------------------------------------
def ribbon(path, widths, tilt, cut=0.0):
    """Ribbon along a path; `tilt` is the way its width goes at each point."""
    path, widths = smooth(path, 9), smooth(np.array(widths, float)[:, None], 9)
    tilt = smooth(tilt, 9)
    tilt /= np.linalg.norm(tilt, axis=1)[:, None]
    along = np.gradient(path, axis=0)
    along /= np.linalg.norm(along, axis=1)[:, None]
    face = np.cross(along, tilt)
    face /= np.linalg.norm(face, axis=1)[:, None]
    spots = np.linspace(-0.5, 0.5, 9)
    rows = path[:, None] + tilt[:, None] * (spots[None, :, None] * widths[:, None])
    if cut:
        # The end is cut at a slant.
        far = np.linspace(0, 1, len(path))[:, None] ** 6
        rows = rows + along[:, None] * ((spots[None] * cut * far)[..., None])
    n, m = rows.shape[:2]
    # Satin: it shines where it faces the light and is deep by the knot.
    near = np.clip(np.linalg.norm(path - K, axis=1) / 5, 0, 1)
    for side in (0.07, -0.07):
        shine = (face * math.copysign(1, side)) @ LIGHT
        tone = (0.1 + 0.3 * near + 0.3 * shine)[:, None] + 0.1 * np.cos(spots * math.pi)[None]
        add(rows + face[:, None] * side, quads(n, m), between(SATIN, tone))
    for edge in (0, -1):
        tube(rows[:, edge], 0.1, between(SATIN, 0.3 + 0.35 * near), 5)
    for spot in (1, -2):
        for side in (0.1, -0.1):
            line = rows[:, spot] * 0.6 + rows[:, 0 if spot == 1 else -1] * 0.4 + face * side
            for i in range(0, n - 1, 2):
                tube([line[i], (line[i] + line[i + 1]) / 2, line[i + 1]], 0.045, SEAM, 4)


K = np.array([0.0, -2.0, NECK])
up, lean = (0.08, -0.1, 1), (0.3, -0.25, 1)
ribbon([K + (0, 0, 0), K + (-3, -1.5, 0.7), K + (-6.3, -1.7, 0.6), K + (-7.9, -0.3, -0.4), K + (-6.2, 1.2, -0.9), K + (-3, 0.8, -0.2), K], [2.4, 3.3, 3.8, 3.8, 3.6, 3, 2.4], [lean, lean, up, up, up, up, lean])
ribbon([K + (0, 0, 0), K + (3.5, -1.4, 1.0), K + (7.5, -1.6, 1.9), K + (9.7, -0.2, 2.1), K + (7.6, 1.2, 1.5), K + (3.4, 0.9, 0.6), K], [2.4, 3.2, 3.8, 3.8, 3.6, 3, 2.4], [up] * 7)
ribbon([K + (-0.3, -0.3, -0.6), K + (-1.9, -2.9, -3.2), K + (-3.7, -5.6, -6.2), K + (-5.2, -7.8, -9.4)], [2.4, 3.3, 3.7, 3.8], [(1, -0.1, 0.5), (1, -0.1, 0.45), (1, -0.1, 0.4), (1, -0.1, 0.35)], 1.8)
ribbon([K + (0.5, -0.2, -0.6), K + (3.4, -2.6, -1.1), K + (6.4, -5.0, -3.0), K + (8.2, -6.8, -7.0)], [2.2, 3, 3.4, 3.4], [(0.3, -0.8, 0.9), (0.2, -0.8, 0.8), (0.5, -0.9, 0.5), (0.8, -0.8, 0.2)], -1.8)
# The knot is a loop of the same ribbon, standing, with a flower in front.
ring = [K + (1.9 * math.sin(a), -0.5 - 1.5 * math.cos(a), 0) for a in np.linspace(-math.pi, math.pi, 13)]
ribbon(ring, [4.1] * 13, [(0.06, 0, 1)] * 13)
front = K + (0.1, -2.25, -0.3)
for i in range(8):
    angle = i * TAU / 8
    ball(front + (0.68 * math.cos(angle), 0, 0.68 * math.sin(angle)), np.array((0.26 + 0.2 * abs(math.cos(angle)), 0.16, 0.26 + 0.2 * abs(math.sin(angle)))), FLOWER, 7, 10)
ball(front + (0, -0.12, 0), (0.24, 0.2, 0.24), PEARL, 7, 10)
# The cloth ribbon that ties the neck, behind the knot.
tube([(1.75 * math.cos(a), 1.6 * math.sin(a), NECK) for a in np.linspace(0, TAU, 25)], 0.5, SATIN[0], 8)

# --- pictures ----------------------------------------------------------------
def picture(name, color, alpha):
    size = alpha.shape
    pixels = np.ones((*size, 4), np.float32)
    pixels[..., :3] = np.array(color, np.float32) / 255
    pixels[..., 3] = alpha
    image = bpy.data.images.new(name, size[1], size[0], alpha=True)
    image.alpha_mode = "CHANNEL_PACKED"
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw = os.path.join(tempfile.mkdtemp(), f"{name}.png")
    image.file_format = "PNG"
    image.save()
    return image


def honeycomb(size, across):
    """How close each point is to the thread of a net with six-sided holes, from
    0 to 1, in a picture that repeats."""
    y, x = np.mgrid[0:size, 0:size] / size
    down = round(across / math.sqrt(3))
    x, y = x * across, y * down * 2
    centres = [(np.mod(x + dx, 1) - 0.5, (np.mod(y + dy, 2) - 1) * math.sqrt(3) / 2) for dx, dy in ((0, 0), (0.5, 1))]
    reach = [np.maximum(np.abs(a), np.abs(a) * 0.5 + np.abs(b) * math.sqrt(3) / 2) for a, b in centres]
    return np.minimum(*reach) * 2


clip = lambda a: np.clip(a, 0, 1)
threads = clip((honeycomb(512, 10) - 0.76) * 9)
tulle = picture("tule", (255, 255, 255), 0.12 + 0.88 * threads)
# Lace: a dense net below and, at the edge, flowers that stick out.
SIZE = 512
y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE
grid = clip((honeycomb(SIZE, 14) - 0.45) * 8) * (y < 0.62)
for cx, cy, r, turned in ((0.25, 0.66, 0.2, 0.3), (0.75, 0.7, 0.2, 0.8), (0.0, 0.34, 0.13, 0), (0.5, 0.36, 0.13, 0.5)):
    dx, dy = np.mod(x - cx + 0.5, 1) - 0.5, y - cy
    far, angle = np.hypot(dx, dy), np.arctan2(dy, dx)
    petals = r * (0.74 + 0.26 * np.cos(6 * (angle + turned)))
    grid = np.maximum(grid, clip((petals - far) * 90) * (far > r * 0.13))
for edge in (0.03, 0.55):
    grid = np.maximum(grid, clip((0.025 - np.abs(y - edge)) * 120))
trim = picture("renda", (255, 255, 255), grid)

# --- file --------------------------------------------------------------------
def material(name, roughness, image=None, blend=False):
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    made.use_backface_culling = False
    nodes, links = made.node_tree.nodes, made.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = roughness
    if image:
        node = nodes.new("ShaderNodeTexImage")
        node.image = image
        links.new(node.outputs["Color"], shader.inputs["Base Color"])
        alpha = node.outputs["Alpha"]
        if not blend:
            # Cut out, so that it needs no order of drawing.
            cut = nodes.new("ShaderNodeMath")
            cut.operation = "GREATER_THAN"
            cut.inputs[1].default_value = 0.5
            links.new(alpha, cut.inputs[0])
            alpha = cut.outputs[0]
        links.new(alpha, shader.inputs["Alpha"])
    made.surface_render_method = "BLENDED" if blend else "DITHERED"
    return made


def build(name, parts, look):
    points, faces, colors, uvs, start = [], [], [], [], 0
    for p, f, c, uv in parts:
        points.append(p)
        colors.append(c)
        uvs.append(uv)
        faces += [tuple(i + start for i in face) for face in f]
        start += len(p)
    mesh = bpy.data.meshes.new(name)
    site = np.vstack(points) / 100
    mesh.from_pydata(site.tolist(), [], faces)
    layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    layer.data.foreach_set("color", np.vstack(colors).astype(np.float32).ravel())
    if uvs[0] is not None:
        corners = np.empty(len(mesh.loops), np.int32)
        mesh.loops.foreach_get("vertex_index", corners)
        mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", np.vstack(uvs)[corners].astype(np.float32).ravel())
    mesh.materials.append(look)
    mesh.shade_smooth()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return site


everything = [
    build("aquendada", solid, material("pano", 0.75)),
    build("tule", net, material("tule", 0.9, tulle, True)),
    build("renda", lace, material("renda", 0.85, trim)),
]
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_image_format="WEBP",
    export_image_quality=85,
    export_vertex_color="ACTIVE",
    export_all_vertex_colors=False,
    export_animations=False,
)
low, high = np.vstack(everything).min(0), np.vstack(everything).max(0)
centre = (low + high) / 2
print("size:", np.round(high - low, 3), "triangles:", sum(len(f) * 2 for part in (solid, net, lace) for _, f, _, _ in part))
# In the site's axes, from the middle of its base.
for x, y, z in np.array(ties) / 100:
    print("tie:", [round(float(n), 3) for n in (x - centre[0], z - low[2], -(y - centre[1]))])
