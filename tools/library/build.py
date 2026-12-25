"""Builds public/models/biblioteca.glb, the museum's library.

Run from the project root, without opening Blender's window:

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    -P tools/library/build.py -- [--quick] [--preview out.png [--preview-only]]

As in the reception, light is computed once here. The books that open a link,
the names of the shelves and the plaque are drawn by the site. Measures match
src/domain/libraryLayout.ts; the origin is the middle of the library's floor.
"""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from scene3d import *

OUT = os.path.join(ROOT, "public", "models", "biblioteca.glb")
W, D, H = 10.1, 5.96, 6.0
DOOR_X, DOOR_HALF, DOOR_H = 5.1, 1.7, 3.1
D0, D1 = DOOR_X - DOOR_HALF, DOOR_X + DOOR_HALF
OAK = material("oak", (0.4, 0.215, 0.105), 0.6, noise=0.16)
OAK_BACK = material("oak-back", (0.27, 0.135, 0.062), 0.7, noise=0.14)
CREAM = material("cream", (0.76, 0.71, 0.63), 1.0, noise=0.04)
RUG = material("rug", (0.5, 0.36, 0.28), 1.0, noise=0.12)
GRASS = material("grass", (0.13, 0.17, 0.06), 1.0, noise=0.3)
PAPER = material("paper", (0.8, 0.77, 0.7), 0.8)
SCREEN = material("screen", (0.2, 0.22, 0.24), 0.4)
BARK = material("bark", (0.16, 0.11, 0.07), 1.0, noise=0.3)

# --- architecture ------------------------------------------------------------
quad("floor", [(-W, 0, D), (W, 0, D), (W, 0, -D), (-W, 0, -D)], FLOOR, "floor")
box("rug", -9.3, -7.0, 0.0, 0.012, -3.9, 2.1, RUG, "floor")
SKY = (7.2, 9.3, -5.2, 3.4)  # opening above the right bookcase


def ceiling(x0, x1, z0, z1):
    quad("ceiling", [(x0, H, z0), (x1, H, z0), (x1, H, z1), (x0, H, z1)], PLASTER, "walls")


sx0, sx1, sz0, sz1 = SKY
ceiling(-W, sx0, -D, D)
ceiling(sx1, W, -D, D)
ceiling(sx0, sx1, -D, sz0)
ceiling(sx0, sx1, sz1, D)
T = H + 0.8
quad("well", [(sx0, H, sz1), (sx0, H, sz0), (sx0, T, sz0), (sx0, T, sz1)], PLASTER, "walls")
quad("well", [(sx1, H, sz0), (sx1, H, sz1), (sx1, T, sz1), (sx1, T, sz0)], PLASTER, "walls")
quad("well", [(sx0, H, sz0), (sx1, H, sz0), (sx1, T, sz0), (sx0, T, sz0)], PLASTER, "walls")
quad("well", [(sx1, H, sz1), (sx0, H, sz1), (sx0, T, sz1), (sx1, T, sz1)], PLASTER, "walls")


def back(x0, x1, y0, y1, z=-D):
    quad("back", [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], PLASTER, "walls")


def front(x0, x1, y0, y1):
    quad("front", [(x1, y0, D), (x0, y0, D), (x0, y1, D), (x1, y1, D)], PLASTER, "walls")


# Above the right opening of the back wall, a recessed gallery.
LEDGE, NICHE = 4.3, -8.6
back(-W, -D1, 0, H)
back(-D1, -D0, DOOR_H, H)
back(-D0, D0, 0, H)
back(D0, D1, DOOR_H, LEDGE)
back(D1, W, 0, H)
quad("niche-floor", [(D0, LEDGE, -D), (D1, LEDGE, -D), (D1, LEDGE, NICHE), (D0, LEDGE, NICHE)], CONCRETE, "walls")
back(D0, D1, LEDGE, H, NICHE)
quad("niche-l", [(D0, LEDGE, -D), (D0, LEDGE, NICHE), (D0, H, NICHE), (D0, H, -D)], PLASTER, "walls")
quad("niche-r", [(D1, LEDGE, NICHE), (D1, LEDGE, -D), (D1, H, -D), (D1, H, NICHE)], PLASTER, "walls")
quad("niche-top", [(D0, H, NICHE), (D1, H, NICHE), (D1, H, -D), (D0, H, -D)], PLASTER, "walls")
box("niche-art", 4.0, 5.5, 4.45, 5.75, NICHE + 0.02, NICHE + 0.08, PRINT, "props")
box("niche-art", 5.8, 6.5, 4.5, 5.55, NICHE + 0.02, NICHE + 0.08, WHITE, "props")
for a, b in ((-W, -D1), (-D0, D0), (D1, W)):
    front(a, b, 0, H)
front(-D1, -D0, DOOR_H, H)
front(D0, D1, DOOR_H, H)
quad("right", [(W, 0, -D), (W, 0, D), (W, H, D), (W, H, -D)], PLASTER, "walls")

# Window over the garden.
W0, W1, SILL, TOP = -4.6, 5.3, 0.75, 5.6


def left(z0, z1, y0, y1):
    quad("left", [(-W, y0, z1), (-W, y0, z0), (-W, y1, z0), (-W, y1, z1)], PLASTER, "walls")


left(-D, W0, 0, H)
left(W1, D, 0, H)
left(W0, W1, 0, SILL)
left(W0, W1, TOP, H)
for i in range(5):
    z = W0 + (W1 - W0) * i / 4
    box("frame", -W - 0.14, -W + 0.06, SILL, TOP, z - 0.05, z + 0.05, STEEL, "props")
for y, half in ((SILL + 0.03, 0.05), (3.95, 0.15), (TOP, 0.06)):
    box("frame", -W - 0.14, -W + 0.1, y - half, y + half, W0, W1, STEEL, "props")
# Oak lining where the wall ends beside the window.
box("lining", -W, -W + 0.12, 0, 3.8, -D + 0.01, W0 - 0.05, OAK, "shelves")

# The garden.
GX = -13.6
quad("garden", [(GX, 0.3, 7), (-W - 0.14, 0.3, 7), (-W - 0.14, 0.3, -7), (GX, 0.3, -7)], GRASS, "garden")
quad("garden", [(GX, 0.3, 7), (GX, 0.3, -7), (GX, 3.1, -7), (GX, 3.1, 7)], PLASTER, "garden")

# Steel beams at the height where the shelves end.
box("beam", -D0, D0, 3.98, 4.24, -D, -D + 0.16, STEEL, "props")
box("beam", -W, -D0, 3.98, 4.24, -D, -D + 0.1, STEEL, "props")
box("beam", D0, W, 3.98, 4.24, -D, -D + 0.1, STEEL, "props")
box("beam", W - 0.12, W, 3.98, 4.24, -D, D, STEEL, "props")
box("handrail", D0, D1, 5.2, 5.24, -D + 0.02, -D + 0.07, STEEL, "props")
logo(2.95, -1.55, 5.13, -D)
lettering("BIBLIOTECA\n& ARQUIVO", 1.0, 5.22, -D, 0.37, INK, line=1.0, bold=True)
box("plaque", 7.25, 8.95, 1.25, 2.45, -D, -D + 0.04, BOARD, "props", bevel=0.006)

# --- shelves -----------------------------------------------------------------
BAY, DEPTH, ROWS, PITCH, FIRST = 1.68, 0.36, 3, 0.72, 0.78
SHELF_TOP = 3.9
SPINES = [
    material(f"spine-{i}", c, 0.8)
    for i, c in enumerate(
        [(0.62, 0.55, 0.45), (0.4, 0.05, 0.045), (0.035, 0.05, 0.07), (0.7, 0.66, 0.6), (0.06, 0.13, 0.16),
         (0.5, 0.22, 0.07), (0.09, 0.14, 0.08), (0.28, 0.24, 0.2), (0.55, 0.3, 0.3), (0.02, 0.02, 0.022)]
    )
]


def spines(group, frame, x0, x1, y, room):
    """A row of closed books, some lying flat; only what can be seen."""
    points, faces, colors = [], [], []

    def add(a, b, c, d, color):
        n = len(points)
        points.extend(tuple(frame @ Vector(p)) for p in (a, b, c, d))
        faces.append((n, n + 1, n + 2, n + 3))
        colors.append(color)

    def book(a, b, y0, y1, z, color):
        add((a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z), color)
        add((a, y1, z), (b, y1, z), (b, y1, z - 0.2), (a, y1, z - 0.2), color)
        add((b, y0, z), (b, y0, z - 0.2), (b, y1, z - 0.2), (b, y1, z), color)
        add((a, y0, z - 0.2), (a, y0, z), (a, y1, z), (a, y1, z - 0.2), color)

    x = x0 + random.uniform(0, 0.1)
    while x < x1 - 0.06:
        chance = random.random()
        if chance < 0.1 and x < x1 - 0.42:
            top = y
            for _ in range(random.randint(2, 4)):
                thick = random.uniform(0.025, 0.05)
                shift = random.uniform(-0.02, 0.02)
                book(x + 0.02 + shift, x + 0.32 + shift, top, top + thick, 0.02, random.randrange(len(SPINES)))
                top += thick + 0.002
            x += 0.4
        elif chance < 0.16:
            x += random.uniform(0.06, 0.2)
        else:
            color = random.randrange(len(SPINES))
            for _ in range(random.randint(1, 4)):
                thick = random.uniform(0.026, 0.062)
                if x + thick > x1:
                    break
                tall = min(room - 0.04, random.uniform(0.36, 0.52))
                book(x, x + thick - 0.002, y, y + tall, random.uniform(0.02, 0.06), color)
                x += thick
                if random.random() < 0.6:
                    color = random.randrange(len(SPINES))
    obj = mesh("spines", points, faces, SPINES[0], group)
    for m in SPINES[1:]:
        obj.data.materials.append(m)
    for polygon, color in zip(obj.data.polygons, colors):
        polygon.material_index = color


def bookcase(frame, first):
    """Four bays centred on the origin of `frame`, facing its +z."""
    g = "shelves"
    half = BAY * 2
    box("back", -half, half, 0, SHELF_TOP, -DEPTH / 2, -DEPTH / 2 + 0.03, OAK_BACK, g, frame)
    box("top", -half, half, SHELF_TOP - 0.05, SHELF_TOP, -DEPTH / 2, DEPTH / 2, OAK, g, frame)
    box("plinth", -half, half, 0, 0.06, -DEPTH / 2, DEPTH / 2 - 0.03, STEEL, g, frame)
    box("cabinet", -half, half, 0.06, FIRST - 0.04, -DEPTH / 2, DEPTH / 2 - 0.02, OAK, g, frame)
    box("counter", -half, half, FIRST - 0.04, FIRST, -DEPTH / 2, DEPTH / 2, OAK, g, frame)
    label = FIRST + ROWS * PITCH
    for i in range(5):
        x = -half + i * BAY
        box("side", x - 0.035, x + 0.035, 0, SHELF_TOP, -DEPTH / 2, DEPTH / 2 - 0.01, OAK, g, frame)
        box("upright", x - 0.022, x + 0.022, 0, SHELF_TOP, DEPTH / 2 - 0.01, DEPTH / 2 + 0.03, STEEL, g, frame)
    for bay in range(4):
        x0, x1 = -half + bay * BAY + 0.035, -half + (bay + 1) * BAY - 0.035
        middle = (x0 + x1) / 2
        for a, b in ((x0 + 0.01, middle - 0.006), (middle + 0.006, x1 - 0.01)):
            box("door", a, b, 0.09, FIRST - 0.06, DEPTH / 2 - 0.02, DEPTH / 2, OAK, g, frame, bevel=0.004)
        for row in range(1, ROWS):
            y = FIRST + row * PITCH
            box("shelf", x0, x1, y - 0.03, y, -DEPTH / 2, DEPTH / 2 - 0.01, OAK, g, frame)
        box("label", x0, x1, label - 0.03, label + 0.19, DEPTH / 2 - 0.05, DEPTH / 2, OAK, g, frame)
        box("shelf", x0, x1, label + 0.16, label + 0.19, -DEPTH / 2, DEPTH / 2 - 0.01, OAK, g, frame)
        spines("spines", frame, x0 + 0.02, x1 - 0.02, label + 0.195, SHELF_TOP - label - 0.24)
        for row in range(ROWS):
            spines(f"fill-{first + bay}-{row}", frame, x0 + 0.02, x1 - 0.02, FIRST + row * PITCH + 0.004, PITCH - 0.03)


# A row's frame has its depth's middle at z = 0.
bookcase(Matrix.Translation((0, 0, -D + DEPTH / 2)), 0)
bookcase(Matrix.Translation((W - DEPTH / 2, 0, -2.3)) @ Matrix.Rotation(-math.pi / 2, 4, "Y"), 4)
# Ledges that show books facing the room.
for y in (1.3, 1.92, 2.54):
    box("ledge", W - 0.14, W, y - 0.04, y, 1.65, 5.35, OAK, "shelves")
    box("ledge", W - 0.14, W - 0.125, y, y + 0.05, 1.65, 5.35, OAK, "shelves")


# --- furniture ---------------------------------------------------------------
def place(x, z, angle=0.0):
    """Turned by `angle` from facing +z, towards +x."""
    return Matrix.Translation((x, 0, z)) @ Matrix.Rotation(angle, 4, "Y")


def leg(frame, x, z, top, lean_x=0.0, lean_z=0.0, r=0.019, mat=OAK, group="chairs"):
    base = Matrix.Translation((x, 0, z)) @ Matrix.Shear("XZ", 4, (0, 0))
    corners = []
    for y, k, s in ((0, 0.65, 1.0), (top, 1.0, 0.0)):
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            corners.append(tuple(frame @ base @ Vector((a * r * k + lean_x * s, y, b * r * k + lean_z * s))))
    mesh("leg", corners, [(0, 3, 7, 4)[::-1], (0, 1, 5, 4)[::-1], (1, 2, 6, 5)[::-1], (2, 3, 7, 6)[::-1]], mat, group)


def chair(x, z, angle):
    f = place(x, z, angle)
    for sx in (-1, 1):
        leg(f, sx * 0.2, 0.2, 0.44, sx * 0.03, 0.03)
        leg(f, sx * 0.19, -0.19, 0.66, sx * 0.03, -0.05)
        box("arm", sx * 0.27 - 0.02, sx * 0.27 + 0.02, 0.64, 0.665, -0.2, 0.12, OAK, "chairs", f)
        leg(f @ Matrix.Translation((0, 0.0, 0)), sx * 0.27, 0.1, 0.645, sx * -0.03, 0.09, 0.015)
    box("seat", -0.24, 0.24, 0.4, 0.43, -0.22, 0.24, OAK, "chairs", f)
    box("cushion", -0.235, 0.235, 0.43, 0.485, -0.215, 0.235, CREAM, "chairs", f, bevel=0.022)
    # A back that wraps around.
    n = 12
    points = []
    for i in range(n + 1):
        t = i / n * 2 - 1
        a = t * 0.92
        high = 0.84 - 0.05 * t**4
        for r, y in ((0.335, 0.59), (0.375, 0.6), (0.4, high - 0.02), (0.38, high), (0.355, high - 0.02)):
            points.append(tuple(f @ Vector((r * math.sin(a), y, 0.12 - r * math.cos(a)))))
    faces = [(i * 5 + j, i * 5 + (j + 1) % 5, i * 5 + 5 + (j + 1) % 5, i * 5 + 5 + j) for i in range(n) for j in range(5)]
    faces += [(0, 1, 2, 3, 4), tuple(n * 5 + j for j in range(5))]
    solid(mesh("back", points, faces, CREAM, "chairs"))


def armchair(x, z, angle):
    f = place(x, z, angle)
    for sx in (-1, 1):
        leg(f, sx * 0.33, 0.33, 0.56, 0, 0.03, 0.024)
        leg(f, sx * 0.33, -0.3, 0.56, 0, -0.07, 0.024)
        box("arm", sx * 0.33 - 0.035, sx * 0.33 + 0.035, 0.55, 0.58, -0.36, 0.38, OAK, "chairs", f, bevel=0.008)
        box("rail", sx * 0.33 - 0.015, sx * 0.33 + 0.015, 0.27, 0.32, -0.32, 0.34, OAK, "chairs", f)
    box("seat", -0.3, 0.3, 0.3, 0.44, -0.28, 0.36, CREAM, "chairs", f, bevel=0.04)
    recline = f @ Matrix.Translation((0, 0.38, -0.28)) @ Matrix.Rotation(-0.24, 4, "X")
    box("back", -0.29, 0.29, 0.02, 0.52, -0.06, 0.07, CREAM, "chairs", recline, bevel=0.04)
    for i in range(5):
        c = -0.24 + i * 0.12
        box("slat", c - 0.012, c + 0.012, -0.08, 0.54, -0.085, -0.065, OAK, "chairs", recline)


def lamp(x, z, y, turn):
    f = place(x, z, turn) @ Matrix.Translation((0, y, 0))
    box("base", -0.07, 0.07, 0, 0.018, -0.07, 0.07, CREAM, "furniture", f, bevel=0.008)
    box("stem", -0.008, 0.008, 0.018, 0.34, -0.008, 0.008, STEEL, "furniture", f)
    arm = f @ Matrix.Translation((0, 0.34, 0)) @ Matrix.Rotation(1.15, 4, "X")
    box("arm", -0.008, 0.008, 0, 0.26, -0.008, 0.008, STEEL, "furniture", arm)
    head = f @ Matrix.Translation((0, 0.44, 0.25)) @ Matrix.Rotation(0.35, 4, "X")
    n = 14
    ring = lambda r, h: [tuple(head @ Vector((r * math.cos(2 * math.pi * i / n), h, r * math.sin(2 * math.pi * i / n)))) for i in range(n)]
    mesh("shade", ring(0.085, -0.07) + ring(0.045, 0.07), [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)] + [tuple(range(n, 2 * n))[::-1]], CREAM, "furniture")


TABLE = 0.745
box("table", -0.7, 0.7, TABLE - 0.045, TABLE, -1.9, 1.9, OAK, "furniture", bevel=0.008)
box("apron", -0.6, 0.6, TABLE - 0.12, TABLE - 0.045, -1.8, 1.8, OAK, "furniture")
for x in (-0.6, 0.6):
    for z in (-1.8, 1.8):
        box("table-leg", x - 0.045, x + 0.045, 0, TABLE - 0.04, z - 0.045, z + 0.045, OAK, "furniture")
for z in (-1.25, 0, 1.25):
    chair(-1.0, z, math.pi / 2)
    chair(1.0, z, -math.pi / 2)
lamp(0.02, -0.75, TABLE, 0.9)
lamp(-0.04, 0.75, TABLE, -2.0)


def laptop(x, z, angle):
    f = place(x, z, angle) @ Matrix.Translation((0, TABLE, 0))
    box("keys", -0.16, 0.16, 0.002, 0.016, -0.11, 0.11, SCREEN, "furniture", f)
    lid = f @ Matrix.Translation((0, 0.016, -0.11)) @ Matrix.Rotation(-0.35, 4, "X")
    box("lid", -0.16, 0.16, 0, 0.21, -0.006, 0.006, SCREEN, "furniture", lid)


laptop(0.4, -1.25, math.pi / 2)


def open_book(x, z, angle, y=TABLE):
    f = place(x, z, angle) @ Matrix.Translation((0, y, 0))
    for s in (-1, 1):
        page = f @ Matrix.Rotation(s * 0.09, 4, "Z")
        a, b = (0.003, 0.17) if s > 0 else (-0.17, -0.003)
        box("page", a, b, 0.008, 0.02, -0.12, 0.12, PAPER, "furniture", page)
        box("print", a + 0.02, b - 0.02, 0.02, 0.0215, -0.1, -0.01 if s > 0 else 0.1, PRINT if s > 0 else SCREEN, "furniture", page)


open_book(-0.4, 0.05, -math.pi / 2 + 0.15)
open_book(0.38, 1.2, math.pi / 2 - 0.2)
for i, (m, a) in enumerate(((SPINES[1], 0.1), (SPINES[3], -0.12), (SPINES[4], 0.05))):
    box("pile", -0.11, 0.11, 0.03 * i, 0.03 * i + 0.028, -0.15, 0.15, m, "furniture", place(-0.42, -1.45, a) @ Matrix.Translation((0, TABLE, 0)))

armchair(-7.9, -2.9, 0.35)
armchair(-7.9, 1.1, math.pi - 0.35)
n = 28
ring = lambda r, y: [(-7.95 + r * math.cos(2 * math.pi * i / n), y, -0.9 + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
mesh("coffee", ring(0.38, 0.38) + ring(0.38, 0.41), [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], OAK, "furniture")
for i in range(3):
    a = i * 2 * math.pi / 3
    leg(place(-7.95, -0.9), 0.24 * math.cos(a), 0.24 * math.sin(a), 0.38, 0.05 * math.cos(a), 0.05 * math.sin(a), 0.018, group="furniture")
open_book(-7.9, -0.95, 0.7, 0.41)
# Seat along the window.
box("window-seat", -W, -9.45, 0, 0.36, -3.6, 2.4, OAK, "furniture")
for i in range(3):
    z0 = -3.6 + i * 2
    box("pad", -W + 0.02, -9.44, 0.36, 0.47, z0 + 0.01, z0 + 1.99, CREAM, "furniture", bevel=0.035)
for z, m, a in ((-3.3, FABRIC, 0.15), (-1.65, PINK, -0.1), (2.05, OAK_BACK, 0.12)):
    box("pillow", -0.2, 0.2, 0, 0.38, -0.055, 0.055, m, "furniture",
        Matrix.Translation((-9.93, 0.47, z)) @ Matrix.Rotation(math.pi / 2 + a, 4, "Y") @ Matrix.Rotation(-0.2, 4, "X"), bevel=0.045)
# Display case under the ledges; the glass is drawn by the site.
for x in (9.2, 9.92):
    for z in (1.95, 4.65):
        box("case-leg", x - 0.02, x + 0.02, 0, 1.08, z - 0.02, z + 0.02, STEEL, "furniture")
for y0, y1 in ((0.74, 0.8), (0.1, 0.13)):
    for x in (9.2, 9.92):
        box("case-rail", x - 0.02, x + 0.02, y0, y1, 1.95, 4.65, STEEL, "furniture")
    for z in (1.95, 4.65):
        box("case-rail", 9.2, 9.92, y0, y1, z - 0.02, z + 0.02, STEEL, "furniture")
box("case-base", 9.2, 9.92, 0.76, 0.8, 1.95, 4.65, BOARD, "furniture")
for x, z, w, d, m, a in ((9.5, 2.35, 0.2, 0.28, PAPER, 0.2), (9.62, 2.8, 0.17, 0.24, PRINT, -0.15), (9.45, 3.2, 0.24, 0.17, PAPER, 0.1),
                         (9.6, 3.65, 0.18, 0.26, PINK, 0.25), (9.48, 4.05, 0.17, 0.24, SPINES[4], -0.2), (9.62, 4.4, 0.24, 0.16, PAPER, 0.05)):
    box("document", -w / 2, w / 2, 0.802, 0.81, -d / 2, d / 2, m, "furniture", place(x, z, a))


# --- plants ------------------------------------------------------------------
def pot(x0, x1, z0, z1, h):
    box("planter", x0, x1, 0, h, z0, z1, CONCRETE, "furniture", bevel=0.015)
    box("soil", x0 + 0.05, x1 - 0.05, h - 0.03, h + 0.012, z0 + 0.05, z1 - 0.05, SOIL, "furniture")


pot(-W + 0.05, -9.25, 2.75, 5.55, 0.55)
swiss(-9.65, 3.35, 0.55, 1.35)
fern(-9.55, 4.1, 0.55, 0.8)
palm(-9.7, 4.7, 0.55, 1.5)
fern(-9.55, 5.2, 0.55, 0.6)
pot(-9.95, -9.35, -5.75, -5.15, 0.5)
palm(-9.65, -5.45, 0.5, 1.5)
pot(9.35, 9.95, 5.2, 5.8, 0.45)
fern(9.65, 5.5, 0.45, 0.7)
# Outside.
for z, size in ((-5.4, 1.6), (-3.2, 1.2), (0.4, 1.4), (2.6, 1.7), (5.2, 1.4)):
    fern(-12.2 + random.uniform(-0.5, 0.5), z, 0.3, size)
swiss(-11.6, 1.6, 0.3, 1.9)
palm(-12.4, -4.4, 0.3, 2.6)
palm(-12.6, 4.2, 0.3, 2.4)


def tree(x, z, height):
    tips = []

    def branch(a, b, r0, r1):
        axis = (b - a).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        k = 7
        points = [tuple(p + (u * math.cos(t) + v * math.sin(t)) * r) for p, r in ((a, r0), (b, r1)) for t in [2 * math.pi * i / k for i in range(k)]]
        mesh("branch", points, [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], BARK, "plants")

    fork = Vector((x, height * 0.45, z))
    branch(Vector((x, 0.3, z)), fork, 0.09, 0.06)
    for i in range(7):
        a = i * 2.4
        end = fork + Vector((math.cos(a) * height * 0.24, height * random.uniform(0.2, 0.5), math.sin(a) * height * 0.3))
        branch(fork, end, 0.045, 0.012)
        tips += [end, (fork + end) / 2]
    points, faces = [], []
    for tip in tips:
        for _ in range(70):
            c = tip + Vector((random.gauss(0, 0.3), random.gauss(0, 0.26), random.gauss(0, 0.3)))
            a = Vector((random.gauss(0, 1), random.gauss(0, 0.6), random.gauss(0, 1))).normalized() * 0.1
            b = a.orthogonal().normalized() * 0.045
            k = len(points)
            points += [tuple(c - a), tuple(c + b), tuple(c + a), tuple(c - b)]
            faces.append((k, k + 1, k + 2, k + 3))
    leaf_mesh("leaves", points, faces, LEAF_LIGHT)


tree(-12.1, -1.6, 5.2)
tree(-12.5, 3.4, 4.6)

# --- light -------------------------------------------------------------------
world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.86, 0.93, 1, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.6
sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.angle, sun.color = 5.2, math.radians(0.9), (1, 0.9, 0.76)
sun_obj = bpy.data.objects.new("sun", sun)
scene.collection.objects.link(sun_obj)
sun_obj.rotation_euler = (to_blender(8.6, -6.6, -3.4)).to_track_quat("-Z", "Y").to_euler()
area("window", (-W - 0.3, 3.2, 0.3), (0, 1.6, 0.3), 9.6, 4.8, 380, (0.93, 0.97, 1))
area("skylight", ((sx0 + sx1) / 2, T - 0.05, (sz0 + sz1) / 2), ((sx0 + sx1) / 2, 0, (sz0 + sz1) / 2), 2.0, 8.4, 190, (1, 0.98, 0.94))
area("fill", (-0.5, H - 0.05, 0.6), (-0.5, 0, 0.6), 13, 9, 220, (1, 0.96, 0.9))
area("shelf-light", (0, 5.6, -2.6), (0, 1.8, -D), 6.4, 0.4, 120, (1, 0.93, 0.84))
area("shelf-light", (6.6, 5.6, -2.3), (W, 1.8, -2.3), 0.4, 6.4, 120, (1, 0.93, 0.84))
for z, turn in ((9, 1), (-9, -1)):
    for c in (-DOOR_X, DOOR_X):
        # What lies behind the openings, only for the light it sends back.
        edge = D * turn
        far = edge + turn * 3.2
        mesh("neighbour", [(c - 4, 0, edge), (c + 4, 0, edge), (c + 4, 0, far), (c - 4, 0, far)], [(0, 1, 2, 3)], WHITE, None)
        mesh("neighbour", [(c - 4, 0, far), (c + 4, 0, far), (c + 4, 4, far), (c - 4, 4, far)], [(0, 1, 2, 3)], WHITE, None)
        area("room-light", (c, 3.9, edge + turn * 1.6), (c, 0, edge + turn * 1.6), 5, 2.4, 60, (1, 0.95, 0.88))
for turn in (1, -1):
    near, far = sorted((D * turn + turn * 0.02, (D + 3.3) * turn))
    box("cap", -W - 0.4, W + 0.4, 4.05, 4.1, near, far, WHITE, None)
    for x in (-W - 0.1, W + 0.1):
        box("cap", x - 0.03, x + 0.03, 0, 4.1, near, far, WHITE, None)
# Keeps daylight out of the recessed gallery and off the roof's edges.
box("cap", D0 - 0.3, D1 + 0.3, H + 0.02, H + 0.05, NICHE - 0.3, -D, WHITE, None)

finish(
    OUT,
    large=("floor", "shelves", "furniture", "chairs"),
    eye=(0, 1.7, 5.2),
    target=(0, 1.95, -6),
    vertex=("plants", "spines", "fill-"),
    soft=("chairs", "furniture"),
    optional="fill-",
)
