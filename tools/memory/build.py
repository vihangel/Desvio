"""Builds public/models/memoria.glb, the memory space at the end of the museum.

Run from the project root, without opening Blender's window:

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    -P tools/memory/build.py -- [--quick] [--preview out.png [--preview-only]]

As in the reception, light is computed once here. The phrase, the map, the
works, the books and every text are drawn by the site. Measures match
src/domain/memoryLayout.ts; the origin is the middle of the floor.
"""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from scene3d import *

OUT = os.path.join(ROOT, "public", "models", "memoria.glb")
W, D, H = 10.1, 5.96, 4.8
DOOR_X, DOOR_HALF, DOOR_H = 5.1, 1.7, 3.1
D0, D1 = DOOR_X - DOOR_HALF, DOOR_X + DOOR_HALF
OAK = material("oak", (0.4, 0.215, 0.105), 0.6, noise=0.16)
CREAM = material("cream", (0.76, 0.71, 0.63), 1.0, noise=0.04)
CHALK = material("chalk", (0.84, 0.815, 0.77), noise=0.03)
PAPER = material("paper", (0.8, 0.77, 0.7), 0.8)
GLOSS = material("gloss", (0.03, 0.032, 0.036), 0.3)
TABLET = material("tablet", (0.2, 0.22, 0.24), 0.4)

# --- architecture ------------------------------------------------------------
quad("floor", [(-W, 0, D), (W, 0, D), (W, 0, -D), (-W, 0, -D)], FLOOR, "floor")
SKY = (-2.4, 6.2, -0.5, 2.9)  # opening above the way in front of the phrase
T = H + 0.75


def ceiling(x0, x1, z0, z1):
    quad("ceiling", [(x0, H, z0), (x1, H, z0), (x1, H, z1), (x0, H, z1)], PLASTER, "walls")


sx0, sx1, sz0, sz1 = SKY
ceiling(-W, sx0, -D, D)
ceiling(sx1, W, -D, D)
ceiling(sx0, sx1, -D, sz0)
ceiling(sx0, sx1, sz1, D)
quad("well", [(sx0, H, sz1), (sx0, H, sz0), (sx0, T, sz0), (sx0, T, sz1)], PLASTER, "walls")
quad("well", [(sx1, H, sz0), (sx1, H, sz1), (sx1, T, sz1), (sx1, T, sz0)], PLASTER, "walls")
quad("well", [(sx0, H, sz0), (sx1, H, sz0), (sx1, T, sz0), (sx0, T, sz0)], PLASTER, "walls")
quad("well", [(sx1, H, sz1), (sx0, H, sz1), (sx0, T, sz1), (sx1, T, sz1)], PLASTER, "walls")
for i in range(1, 4):
    x = sx0 + (sx1 - sx0) * i / 4
    box("glazing", x - 0.04, x + 0.04, T - 0.12, T, sz0, sz1, STEEL, "props")
box("glazing", sx0, sx1, T - 0.12, T, (sz0 + sz1) / 2 - 0.04, (sz0 + sz1) / 2 + 0.04, STEEL, "props")

quad("back", [(-W, 0, -D), (W, 0, -D), (W, H, -D), (-W, H, -D)], PLASTER, "walls")
quad("right", [(W, 0, -D), (W, 0, D), (W, H, D), (W, H, -D)], PLASTER, "walls")
quad("left", [(-W, 0, D), (-W, 0, -D), (-W, H, -D), (-W, H, D)], PLASTER, "walls")


def front(x0, x1, y0, y1):
    quad("front", [(x1, y0, D), (x0, y0, D), (x0, y1, D), (x1, y1, D)], PLASTER, "walls")


for a, b in ((-W, -D1), (-D0, D0), (D1, W)):
    front(a, b, 0, H)
    box("skirting", a, b, 0, 0.1, D - 0.02, D, STEEL, "props")
front(-D1, -D0, DOOR_H, H)
front(D0, D1, DOOR_H, H)
box("skirting", -W, W, 0, 0.1, -D, -D + 0.02, STEEL, "props")
for x in (-W, W - 0.02):
    box("skirting", x, x + 0.02, 0, 0.1, -D, D, STEEL, "props")

# The wall with the museum's phrase.
PW, PZ, PD = 3.2, -1.6, 0.15
box("phrase-wall", -PW, PW, 0.1, H, PZ - PD, PZ + PD, CHALK, "phrase")
box("phrase-foot", -PW - 0.01, PW + 0.01, 0, 0.1, PZ - PD - 0.01, PZ + PD + 0.01, STEEL, "props")


# --- back wall ---------------------------------------------------------------
def heading(x, y, tall):
    box("accent", x, x + 0.045, y - tall, y, -D, -D + 0.02, ACCENT, "props")


heading(-9.6, 3.0, 0.24)
heading(3.62, 3.18, 0.42)
heading(7.18, 3.18, 0.42)
for x in (-9.1, -7.85, -6.6):
    w, h = 0.92 / 2, 1.16 / 2
    y = 1.72
    box("mat", x - w, x + w, y - h, y + h, -D, -D + 0.025, BOARD, "props")
    for a, b, c, d in ((-w - 0.03, -w, -h, h), (w, w + 0.03, -h, h), (-w - 0.03, w + 0.03, h, h + 0.03), (-w - 0.03, w + 0.03, -h - 0.03, -h)):
        box("frame", x + a, x + b, y + c, y + d, -D, -D + 0.05, STEEL, "props")
# Rack for books facing the room.
RX, RW = -4.75, 0.95
for x in (RX - RW, RX + RW):
    box("rack-upright", x - 0.018, x + 0.018, 0.4, 2.7, -D + 0.02, -D + 0.056, STEEL, "props")
for y in (0.62, 1.26, 1.9):
    box("rack-shelf", RX - RW, RX + RW, y - 0.03, y, -D, -D + 0.2, OAK, "furniture")
    box("rack-lip", RX - RW, RX + RW, y, y + 0.045, -D + 0.185, -D + 0.2, OAK, "furniture")
# Screen, and the desk with what one listens on.
SX, SY, SW, SH = 5.75, 1.85, 0.8, 0.46
box("screen", SX - SW - 0.04, SX + SW + 0.04, SY - SH - 0.04, SY + SH + 0.04, -D, -D + 0.05, GLOSS, "props")
box("desk", SX - 1.2, SX + 1.2, 0.72, 0.76, -D, -D + 0.46, OAK, "furniture", bevel=0.006)
for x in (SX - 1.1, SX + 1.1):
    box("bracket", x - 0.02, x + 0.02, 0.4, 0.72, -D, -D + 0.04, STEEL, "furniture")
    box("bracket", x - 0.02, x + 0.02, 0.68, 0.72, -D, -D + 0.4, STEEL, "furniture")


def tablet(x):
    lean = Matrix.Translation((x, 0.78, -D + 0.2)) @ Matrix.Rotation(-0.32, 4, "X")
    box("tablet", -0.17, 0.17, 0, 0.24, -0.008, 0.008, GLOSS, "furniture", lean)
    box("tablet-on", -0.155, 0.155, 0.015, 0.225, 0.008, 0.01, TABLET, "furniture", lean)


def headphones(x):
    """Resting on a small stand."""
    z = -D + 0.24
    box("stand", x - 0.06, x + 0.06, 0.76, 0.772, z - 0.05, z + 0.05, OAK, "furniture")
    box("stand", x - 0.01, x + 0.01, 0.77, 1.02, z - 0.01, z + 0.01, OAK, "furniture")
    n, r = 12, 0.088
    points, faces = [], []
    for i in range(n + 1):
        t = math.pi * i / n
        for k, dz in ((r, -0.014), (r + 0.014, -0.014), (r + 0.014, 0.014), (r, 0.014)):
            points.append((x + k * math.cos(t), 0.945 + k * math.sin(t), z + dz))
    for i in range(n):
        faces += [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for j in range(4)]
    faces += [(0, 1, 2, 3), tuple(n * 4 + j for j in range(4))]
    solid(mesh("band", points, faces, GLOSS, "furniture"))
    for s in (-1, 1):
        a, b = sorted((s * (r - 0.028), s * (r + 0.022)))
        box("cup", x + a, x + b, 0.865, 0.965, z - 0.045, z + 0.045, GLOSS, "furniture", bevel=0.016)


tablet(SX - 0.55)
headphones(SX + 0.1)
tablet(SX + 0.62)
for i in range(4):
    x, y = 7.72 + (i % 2) * 1.22, 2.2 - (i // 2) * 0.96
    box("panel", x - 0.56, x + 0.56, y - 0.43, y + 0.43, -D, -D + 0.03, BOARD, "props", bevel=0.004)


# --- furniture ---------------------------------------------------------------
def showcase(x, z, w, d, top):
    x0, x1, z0, z1 = x - w / 2, x + w / 2, z - d / 2, z + d / 2
    box("case-top", x0, x1, top - 0.14, top - 0.02, z0, z1, OAK, "furniture", bevel=0.004)
    box("case-felt", x0 + 0.03, x1 - 0.03, top - 0.02, top, z0 + 0.03, z1 - 0.03, BOARD, "furniture")
    for a, b in ((x0, x0 + 0.62), (x1 - 0.62, x1)):
        box("case-leg", a, b, 0, top - 0.14, z0, z1, OAK, "furniture", bevel=0.004)
    for a in (x0 + 0.75, x - 0.1, x + 0.68, x1 - 0.16):
        for dz, w2, d2, m, turn in ((-0.16, 0.2, 0.26, PAPER, 0.12), (0.18, 0.24, 0.17, PRINT if a < x else PINK, -0.1)):
            box("document", -w2 / 2, w2 / 2, top, top + 0.008, -d2 / 2, d2 / 2, m, "furniture", place(a, z + dz, turn))


showcase(2, 0.15, 3.4, 0.76, 0.86)


def seat(x, z, length, angle):
    """A bench as the reception's, along its own x."""
    f, h = place(x, z, angle), length / 2
    box("bench-seat", -h, h, 0.36, 0.42, -0.3, 0.3, OAK, "furniture", f, bevel=0.006)
    n = 2
    for i in range(n):
        a = -h + i * length / n
        box("bench-cushion", a + 0.015, a + length / n - 0.015, 0.42, 0.54, -0.285, 0.285, FABRIC, "furniture", f, bevel=0.035)
    for s in (-1, 1):
        box("bench-leg", s * (h - 0.3) - 0.1, s * (h - 0.3) + 0.1, 0, 0.36, -0.22, 0.22, GLOSS, "furniture", f)


seat(0, 5.45, 2.4, 0)
seat(8.75, 2.35, 2, math.pi / 2)
seat(8.75, -0.05, 2, math.pi / 2)
TX, TZ = -6.9, -3.3
box("table", TX - 1.1, TX + 1.1, 0.7, 0.745, TZ - 0.4, TZ + 0.4, OAK, "furniture", bevel=0.008)
for s in (-1, 1):
    x = TX + s * 0.9
    for z in (TZ - 0.32, TZ + 0.32):
        box("table-leg", x - 0.03, x + 0.03, 0, 0.7, z - 0.03, z + 0.03, GLOSS, "furniture")
    box("table-foot", x - 0.03, x + 0.03, 0, 0.04, TZ - 0.32, TZ + 0.32, GLOSS, "furniture")
    z = TZ + s * 0.78
    box("bench-seat", TX - 1.1, TX + 1.1, 0.38, 0.43, z - 0.2, z + 0.2, OAK, "furniture", bevel=0.006)
    box("bench-cushion", TX - 1.08, TX + 1.08, 0.43, 0.49, z - 0.19, z + 0.19, FABRIC, "furniture", bevel=0.025)
    for a in (-0.8, 0.8):
        box("bench-leg", TX + a - 0.05, TX + a + 0.05, 0, 0.38, z - 0.17, z + 0.17, GLOSS, "furniture")
for x, z, w, d, h, m, a in (
    (TX - 0.6, TZ + 0.05, 0.22, 0.3, 0.03, PRINT, 0.2),
    (TX - 0.58, TZ + 0.04, 0.2, 0.27, 0.055, PAPER, 0.05),
    (TX + 0.1, TZ - 0.08, 0.3, 0.21, 0.012, PAPER, -0.15),
    (TX + 0.62, TZ + 0.08, 0.2, 0.28, 0.03, PINK, -0.3),
):
    box("reading", -w / 2, w / 2, 0.745 + max(0, h - 0.025), 0.745 + h, -d / 2, d / 2, m, "furniture", place(x, z, a))


# --- lamps on tracks ---------------------------------------------------------
def track(x0, x1, z, aim):
    box("track", x0, x1, H - 0.05, H - 0.01, z - 0.02, z + 0.02, CREAM, "props")
    n = 4
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        head = Matrix.Translation((x, H - 0.16, z)) @ Matrix.Rotation(aim, 4, "X")
        box("lamp", -0.045, 0.045, -0.13, 0.08, -0.045, 0.045, CREAM, "props", head, bevel=0.012)


track(-9.5, -3.8, -3.9, 0.6)
track(3.8, 9.6, -3.9, 0.6)
track(-3.0, -2.6, 2.2, 0.6)


# --- plants ------------------------------------------------------------------
def pot(x0, x1, z0, z1, h):
    box("planter", x0, x1, 0, h, z0, z1, CONCRETE, "furniture", bevel=0.015)
    box("soil", x0 + 0.05, x1 - 0.05, h - 0.03, h + 0.012, z0 + 0.05, z1 - 0.05, SOIL, "furniture")


pot(-W + 0.1, -9.25, 0.35, 2.85, 0.55)
palm(-9.6, 0.95, 0.55, 1.3)
fern(-9.5, 1.65, 0.55, 0.75)
swiss(-9.6, 2.35, 0.55, 1.2)
pot(9.25, W - 0.1, -1.1, 3.4, 0.55)
swiss(9.6, -0.6, 0.55, 1.15)
fern(9.6, 0.25, 0.55, 0.75)
palm(9.6, 1.15, 0.55, 1.3)
fern(9.6, 2.0, 0.55, 0.75)
swiss(9.6, 2.8, 0.55, 1.15)
for x in (-2.1, 2.1):
    pot(x - 0.36, x + 0.36, 5.24, 5.78, 0.45)
    fern(x, 5.5, 0.45, 0.6)

# --- light -------------------------------------------------------------------
world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.86, 0.93, 1, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.6
sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.angle, sun.color = 1.7, math.radians(1.2), (1, 0.93, 0.82)
sun_obj = bpy.data.objects.new("sun", sun)
scene.collection.objects.link(sun_obj)
sun_obj.rotation_euler = (to_blender(-2.6, -6.4, -3.4)).to_track_quat("-Z", "Y").to_euler()
area("skylight", ((sx0 + sx1) / 2, T - 0.14, (sz0 + sz1) / 2), ((sx0 + sx1) / 2, 0, (sz0 + sz1) / 2), 8.2, 2.8, 150, (1, 0.98, 0.94))
area("fill", (0, H - 0.05, 1.3), (0, 0, 1.3), 17, 8, 220, (1, 0.96, 0.9))
area("fill-back", (0, H - 0.05, -3.8), (0, 0, -3.8), 17, 3, 120, (1, 0.96, 0.9))
area("wash", (-6.8, H - 0.2, -3.9), (-6.8, 1.7, -D), 6, 0.3, 90, (1, 0.93, 0.84))
area("wash", (6.8, H - 0.2, -3.9), (6.8, 1.7, -D), 6, 0.3, 90, (1, 0.93, 0.84))
for c in (-DOOR_X, DOOR_X):
    # The library behind the openings, only for the light it sends back.
    far = D + 3.2
    mesh("neighbour", [(c - 4, 0, D), (c + 4, 0, D), (c + 4, 0, far), (c - 4, 0, far)], [(0, 1, 2, 3)], WHITE, None)
    mesh("neighbour", [(c - 4, 0, far), (c + 4, 0, far), (c + 4, 4, far), (c - 4, 4, far)], [(0, 1, 2, 3)], WHITE, None)
    area("room-light", (c, 3.9, D + 1.6), (c, 0, D + 1.6), 5, 2.4, 60, (1, 0.95, 0.88))
box("cap", -W - 0.4, W + 0.4, 4.05, 4.1, D + 0.02, D + 3.3, WHITE, None)
for x in (-W - 0.1, W + 0.1):
    box("cap", x - 0.03, x + 0.03, 0, 4.1, D + 0.02, D + 3.3, WHITE, None)

finish(OUT, large=("floor", "walls", "phrase", "furniture"), eye=(-5.1, 1.65, 5.6), target=(0.4, 1.7, -3), soft=("furniture",))
