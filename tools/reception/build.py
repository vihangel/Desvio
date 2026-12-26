"""Builds src/assets/recepcao.glb, the museum's fixed reception.

Run from the project root, without opening Blender's window:

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    -P tools/reception/build.py -- --designs folder [--quick] [--preview out.png]

The posters, prints and cards of the shop come from tools/shop/designs.mjs,
which writes them to that folder first.

Light is computed once here and stored in the textures ("baked"), so the site
shows soft shadows and sunlight without paying for them on phones. The texts,
the map and the rooms are drawn by the site itself: changing them does not need
this file. Measures match RECEPTION_SPACE and SHOP_ROOM in
src/domain/floorPlan.ts.

Coordinates below are the site's (x right, y up, z towards the entrance).
"""
import math
import os
import sys

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from scene3d import *

OUT = os.path.join(ROOT, "src", "assets", "recepcao.glb")
LEFT, RIGHT, FRONT, BACK, CORNER, H = -7.4, 10.0, 20.5, 6.0, 6.95, 6.0
DOOR_X, DOOR_HALF, DOOR_H = 5.1, 1.7, 3.1
# The shop: a small room behind the front wall, beside the entrance.
SHOP0, SHOP1, SHOP_END, SHOP_H = 3.1, 9.7, 23.1, 3.2
DESIGNS = ARGS[ARGS.index("--designs") + 1]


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
front(E, SHOP0, 0, H)
front(SHOP0, SHOP1, SHOP_H, H)
front(SHOP1, RIGHT, 0, H)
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


logo(4.3, 0, 3.78, PANEL)


# --- furniture and plants ----------------------------------------------------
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


# --- shop --------------------------------------------------------------------
# A room of its own, open to the reception and framed in the red of the logo. Below, x runs to the right of
# who faces its back wall and z comes out of it: the same measures as in
# src/domain/shop.ts, where the site finds what can be clicked.
FRAME = Matrix.Translation(((SHOP0 + SHOP1) / 2, 0, SHOP_END)) @ Matrix.Rotation(math.pi, 4, "Y")
RED_FRAME = material("red-frame", (0.72, 0.055, 0.025), 0.75)
RED = material("red", (0.6, 0.05, 0.03), 0.6)
CREAM = material("cream", (0.86, 0.8, 0.68), 0.8)
BLACK = material("black", (0.03, 0.03, 0.034), 0.85)
OCHRE = material("ochre", (0.75, 0.42, 0.1), 0.7)
TEAL = material("teal", (0.05, 0.22, 0.24), 0.7)
MAGENTA = material("magenta", (0.6, 0.07, 0.24), 0.7)


def shop(name, x0, x1, y0, y1, z0, z1, mat, group="shop", bevel=0.0, matrix=None):
    return box(name, x0, x1, y0, y1, z0, z1, mat, group, FRAME @ matrix if matrix else FRAME, bevel)


def tube(points, radius, mat, group="shop-goods", closed=False, sides=10, matrix=None):
    points = [Vector(p) for p in points]
    count = len(points)
    vertices, faces = [], []
    up = Vector((0.13, 0.2, 0.97)).normalized()
    for i, p in enumerate(points):
        after = points[(i + 1) % count] if closed or i < count - 1 else p
        before = points[i - 1] if closed or i else p
        ahead = (after - before).normalized()
        across = ahead.cross(up).normalized()
        above = across.cross(ahead)
        for s in range(sides):
            a = s / sides * math.tau
            v = p + (across * math.cos(a) + above * math.sin(a)) * radius
            vertices.append(tuple((FRAME @ matrix if matrix else FRAME) @ v))
    for i in range(count if closed else count - 1):
        for s in range(sides):
            a, b = i * sides + s, i * sides + (s + 1) % sides
            c, d = (i + 1) % count * sides + s, (i + 1) % count * sides + (s + 1) % sides
            faces.append((a, b, d, c))
    if not closed:
        faces += [tuple(range(sides)), tuple(range((count - 1) * sides, count * sides))]
    return solid(mesh("tube", vertices, faces, mat, group))


def turned(profile, x, y, z, mat, sides=28):
    """A shape turned on a lathe: pairs of radius and height."""
    vertices = [
        tuple(FRAME @ Vector((x + r * math.cos(s / sides * math.tau), y + h, z + r * math.sin(s / sides * math.tau))))
        for r, h in profile
        for s in range(sides)
    ]
    faces = [
        (i * sides + s, i * sides + (s + 1) % sides, (i + 1) * sides + (s + 1) % sides, (i + 1) * sides + s)
        for i in range(len(profile) - 1)
        for s in range(sides)
    ]
    faces += [tuple(range(sides)), tuple(range((len(profile) - 1) * sides, len(profile) * sides))]
    return solid(mesh("turned", vertices, faces, mat, "shop-goods"))


def cloth(outline, matrix, thick, mat):
    """A flat piece of clothing, hanging: its outline, a little puffed up."""
    n = len(outline)
    vertices = [tuple(FRAME @ matrix @ Vector((x, y, z))) for z in (0, thick) for x, y in outline]
    faces = [tuple(range(n)), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    obj = mesh("cloth", vertices, faces, mat, "shop-goods")
    mod = obj.modifiers.new("bevel", "BEVEL")
    mod.width, mod.segments, mod.limit_method = thick * 0.42, 3, "NONE"
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier="bevel")
    return solid(obj)


quad("shop-floor", [(SHOP0, 0, SHOP_END), (SHOP1, 0, SHOP_END), (SHOP1, 0, FRONT), (SHOP0, 0, FRONT)], FLOOR, "floor")
for points in (
    [(SHOP1, 0, SHOP_END), (SHOP0, 0, SHOP_END), (SHOP0, SHOP_H, SHOP_END), (SHOP1, SHOP_H, SHOP_END)],
    [(SHOP1, 0, FRONT), (SHOP1, 0, SHOP_END), (SHOP1, SHOP_H, SHOP_END), (SHOP1, SHOP_H, FRONT)],
    [(SHOP0, 0, SHOP_END), (SHOP0, 0, FRONT), (SHOP0, SHOP_H, FRONT), (SHOP0, SHOP_H, SHOP_END)],
    [(SHOP0, SHOP_H, FRONT), (SHOP1, SHOP_H, FRONT), (SHOP1, SHOP_H, SHOP_END), (SHOP0, SHOP_H, SHOP_END)],
):
    quad("shop-wall", points, PLASTER, "shop-walls")
# The colour comes out a little, around the way in.
for x0, x1, y0, y1 in (
    (SHOP0 - 0.12, SHOP0, 0, SHOP_H + 0.12), (SHOP1, SHOP1 + 0.12, 0, SHOP_H + 0.12), (SHOP0, SHOP1, SHOP_H, SHOP_H + 0.12),
):
    box("shop-trim", x0, x1, y0, y1, FRONT - 0.03, FRONT + 0.02, RED_FRAME, "shop-walls")
WALL = Matrix.Translation(((SHOP0 + SHOP1) / 2, 0, FRONT)) @ Matrix.Rotation(math.pi, 4, "Y")
lettering("lojinha", -3.3, 3.48, 0.002, 0.44, INK, bold=True, matrix=WALL)
# A line of light along the ceiling, and a round rug under it.
shop("light-line", -2.9, 2.9, SHOP_H - 0.02, SHOP_H - 0.004, 1.42, 1.47, material("glow", (1, 0.9, 0.78), emit=5))
turned([(0.004, 0.014), (0.92, 0.014), (0.95, 0.007), (0.95, 0.001)], -0.1, 0, 1.55, CREAM, 48)
turned([(0.8, 0.012), (0.8, 0.0165), (0.004, 0.0165)], -0.1, 0, 1.55, RED, 48)
turned([(0.7, 0.012), (0.7, 0.0185), (0.004, 0.0185)], -0.1, 0, 1.55, CREAM, 48)
design = lambda name, **k: printed(os.path.join(DESIGNS, name + ".png"), **k)

# Posters on the side wall that is seen from the entrance.
SIDE = Matrix.Translation((-3.3, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
for i, name in enumerate(("poster-olhar", "poster-fios", "poster-museu", "poster-todafeita")):
    x, y = -1.99 + 0.68 * (i % 2), 1.87 - 0.93 * (i // 2)
    shop("poster-frame", x - 0.3, x + 0.3, y - 0.416, y + 0.416, 0.002, 0.025, BLACK, matrix=SIDE)
    picture("poster", x - 0.28, x + 0.28, y - 0.396, y + 0.396, 0.026, design(name), "shop-prints", FRAME @ SIDE)

# Clothes rail.
for x in (-3.15, -1.6):
    tube([(x, 0, 0.42), (x, 1.93, 0.42)], 0.016, STEEL, "shop")
    tube([(x, 0.015, 0.14), (x, 0.015, 0.7)], 0.016, STEEL, "shop")
tube([(-3.2, 1.93, 0.42), (-1.55, 1.93, 0.42)], 0.016, STEEL, "shop")
HALF_SHIRT = [(0.1, 0.0), (0.2, -0.035), (0.34, -0.2), (0.26, -0.28), (0.2, -0.22), (0.215, -0.72)]
SHIRT = [(0, -0.055), *HALF_SHIRT, *[(-x, y) for x, y in reversed(HALF_SHIRT)]]
for x, mat, turn in ((-2.86, CREAM, 0.12), (-2.36, BLACK, -0.06), (-1.9, CREAM, -0.2)):
    at = Matrix.Translation((x, 1.78, 0.39)) @ Matrix.Rotation(turn, 4, "Y")
    cloth(SHIRT, at, 0.07, mat)
    tube([(-0.17, -0.03, 0.035), (0, 0.045, 0.035), (0.17, -0.03, 0.035)], 0.008, WOOD, matrix=at)
    hook = [(0.022 * math.sin(a), 0.125 - 0.022 * math.cos(a) + 0.0, 0.035) for a in (2.4, 3.1, 3.9, 4.7)]
    tube([(0, 0.045, 0.035), (0, 0.1, 0.035), *hook], 0.004, STEEL, matrix=at)
    name, base = {-2.86: ("estampa-logo", (0.86, 0.8, 0.68)), -2.36: ("estampa-simbolo-branco", (0.03, 0.03, 0.034)), -1.9: ("estampa-olhar", (0.86, 0.8, 0.68))}[x]
    w, h = (0.13, 0.03) if "logo" in name else (0.11, 0.11) if "simbolo" in name else (0.12, 0.132)
    picture("print", -w, w, -0.28 - h, -0.28 + h, 0.0704, design(name, base=base, rough=0.85), "shop-ink", FRAME @ at)
# Bags on pegs, on the other side wall.
OTHER = Matrix.Translation((3.3, 0, 0)) @ Matrix.Rotation(-math.pi / 2, 4, "Y")
for x, name, base in ((1.0, "estampa-simbolo", (0.86, 0.8, 0.68)), (1.55, "estampa-olhar", (0.86, 0.8, 0.68)), (2.1, "estampa-simbolo-branco", (0.05, 0.22, 0.24))):
    bag = OTHER @ Matrix.Translation((x, 1.45, 0.015))
    mat = material("bag", base, 0.85)
    cloth([(-0.19, 0), (0.19, 0), (0.2, -0.44), (-0.2, -0.44)], bag, 0.05, mat)
    tube([(-0.1, -0.02, 0.03), (-0.07, 0.25, 0.04), (-0.012, 0.42, 0.045), (0.012, 0.42, 0.045), (0.07, 0.25, 0.04), (0.1, -0.02, 0.03)], 0.011, mat, matrix=bag)
    shop("peg", -0.012, 0.012, 0.395, 0.415, -0.013, 0.08, WOOD, "shop-goods", matrix=bag)
    picture("bag-print", -0.12, 0.12, -0.36, -0.1, 0.0504, design(name, base=base, rough=0.85), "shop-ink", FRAME @ bag)

# Shelves.
SHELVES = (0.42, 0.98, 1.54, 2.1)
for y in SHELVES:
    shop("shelf", -1.38, 1.38, y - 0.035, y, 0.05, 0.44, WOOD, bevel=0.005)
for x in (-1.36, 0, 1.36):
    for z in (0.08, 0.41):
        shop("upright", x - 0.013, x + 0.013, 0, 2.45 if z < 0.1 else 2.1, z - 0.013, z + 0.013, STEEL)

MUG = [(0.036, 0), (0.043, 0.006), (0.044, 0.1), (0.04, 0.1), (0.039, 0.012), (0.004, 0.01)]
MUG = [(r * 1.35, h * 1.35) for r, h in MUG]
for i, mat in enumerate((RED, CREAM, BLACK, OCHRE, TEAL)):
    x, y, z = -1.14 + i * 0.235, SHELVES[2], 0.27 - 0.05 * (i % 2)
    turned(MUG, x, y, z, mat)
    tube([(x + 0.055 + 0.043 * math.sin(a), y + 0.068 + 0.043 * math.cos(a), z) for a in np.linspace(0.05, math.pi - 0.05, 9)], 0.009, mat)
# Postcards, leaning in two rows, and a stack of them.
COLORS = (MAGENTA, CREAM, TEAL, OCHRE, RED, PRINT)
PHOTOS = os.path.join(ROOT, "public", "postais")
CARDS = [design("cartao-olhar"), *(printed(os.path.join(PHOTOS, n + ".webp")) for n in ("recepcao", "biblioteca")), design("cartao-todafeita"), printed(os.path.join(PHOTOS, "lojinha.webp"))]
for i, mat in enumerate(CARDS):
    lean = Matrix.Translation((0.22 + i * 0.245, SHELVES[2], 0.24)) @ Matrix.Rotation(-0.22, 4, "X")
    shop("card", -0.112, 0.112, 0, 0.165, 0, 0.006, BOARD, "shop-goods", matrix=lean)
    picture("card-image", -0.105, 0.105, 0.008, 0.156, 0.0075, mat, "shop-prints", FRAME @ lean)
shop("card-rail", 0.1, 1.31, SHELVES[2], SHELVES[2] + 0.03, 0.29, 0.305, STEEL)

# Miniatures, each on its base: the museum's name, a tangle of thread, two works.
y = SHELVES[1]
for x, w in ((-0.86, 0.3), (-0.3, 0.13), (0.36, 0.14), (0.95, 0.13)):
    shop("base", x - w, x + w, y, y + 0.045, 0.14, 0.36, BLACK, "shop-goods", bevel=0.006)
logo(0.52, -0.86, y + 0.16, 0.22, FRAME, "shop-goods", False, 6)
knot = []
for i in range(120):
    a = i / 120 * math.tau
    r = 0.075 + 0.035 * math.cos(3 * a)
    knot.append((-0.3 + r * math.cos(2 * a), y + 0.19 + r * math.sin(2 * a), 0.25 + 0.045 * math.sin(3 * a)))
tube(knot, 0.017, RED, closed=True)
for x, name, height in ((0.36, "olhar-de-retorno", 0.33), (0.95, "todafeitaelaeperfeita", 0.33)):
    miniature(os.path.join(ROOT, "public", "art", "linscker", name + ".glb"), height, FRAME @ Matrix.Translation((x, y + 0.045, 0.25)), "shop-minis", 3500)

# Rolled posters in a box, folded shirts and boxes to send things in.
y = SHELVES[0]
shop("crate", -1.2, -0.3, y, y + 0.2, 0.09, 0.4, WOOD, "shop-goods", bevel=0.006)
for i in range(9):
    x, z = -1.1 + (i % 5) * 0.175 + 0.06 * (i // 5), 0.18 + 0.13 * (i // 5)
    tube([(x, y + 0.12, z), (x + random.uniform(-0.02, 0.02), y + random.uniform(0.38, 0.46), z)], 0.03, COLORS[i % 6] if i % 2 else BOARD, sides=14)
for n, x in enumerate((0.3, 0.72)):
    for i in range(4):
        shop("folded", x - 0.17, x + 0.17, y + i * 0.05, y + i * 0.05 + 0.048, 0.1, 0.38, (CREAM, BLACK, RED, CREAM)[(i + n) % 4], "shop-goods", bevel=0.018)
shop("parcel", 0.99, 1.29, y, y + 0.22, 0.1, 0.36, PRINT, "shop-goods", bevel=0.006)
# A print and a small plant on top.
lean = Matrix.Translation((-0.75, SHELVES[3], 0.2)) @ Matrix.Rotation(-0.16, 4, "X")
shop("framed", -0.26, 0.26, 0, 0.66, 0, 0.025, BLACK, "shop-goods", bevel=0.003, matrix=lean)
shop("framed-paper", -0.235, 0.235, 0.025, 0.635, 0.025, 0.028, BOARD, "shop-goods", matrix=lean)
picture("framed-print", -0.2, 0.2, 0.29, 0.38, 0.0285, design("estampa-logo", base=(0.9, 0.885, 0.86)), "shop-ink", FRAME @ lean)
turned([(0.07, 0), (0.1, 0.17), (0.085, 0.17), (0.08, 0.14), (0.004, 0.14)], 0.85, SHELVES[3], 0.24, CONCRETE)
# Not one of the "plants", which the site repeats in the lounge.
others = len(groups["plants"])
fern(6.4 - 0.85, SHOP_END - 0.24, SHELVES[3] + 0.14, 0.42)
groups["shop-plants"] = groups["plants"][others:]
del groups["plants"][others:]

# Counter with the donation box, under the frame that waits for an original.
shop("counter", 1.72, 3.18, 0, 0.94, 0.05, 0.6, BOARD, bevel=0.008)
shop("counter-top", 1.68, 3.22, 0.94, 0.99, 0.05, 0.64, WOOD, bevel=0.006)
shop("donations", 2.72, 3.06, 0.99, 1.29, 0.2, 0.46, RED, "shop-goods", bevel=0.012)
shop("slot", 2.8, 2.98, 1.288, 1.2935, 0.322, 0.338, BLACK, "shop-goods")
for x0, x1, y0, y1 in ((1.83, 2.61, 2.515, 2.545), (1.83, 2.61, 1.475, 1.505), (1.83, 1.86, 1.475, 2.545), (2.58, 2.61, 1.475, 2.545)):
    shop("frame", x0, x1, y0, y1, 0.002, 0.04, OCHRE, "shop-goods", bevel=0.004)
shop("frame-inside", 1.85, 2.59, 1.5, 2.52, 0.002, 0.012, BOARD, "shop-goods")


# --- signatures and postcards ------------------------------------------------
# At the other side of the glass doors. The names go straight on the wall, on a
# field of colour: no board, no frame.
FRAME = Matrix.Translation((-4.9, 0, FRONT)) @ Matrix.Rotation(math.pi, 4, "Y")
SAND = material("sand", (0.74, 0.64, 0.5), noise=0.03)
x0, x1, y0, y1, r = -2.05, 1.15, 0.72, 3.02, 0.28
outline = [
    (cx + r * math.cos(a), cy + r * math.sin(a), 0.003)
    for cx, cy, start in ((x1 - r, y0 + r, -math.pi / 2), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, math.pi / 2), (x0 + r, y0 + r, math.pi))
    for a in np.linspace(start, start + math.pi / 2, 9)
]
quad("mural", [tuple(FRAME @ Vector(p)) for p in outline], SAND, "mural")
lettering("quem passou por aqui", -1.8, 2.6, 0.003, 0.25, INK, bold=True, matrix=FRAME)
shop("pen-ledge", -0.75, -0.15, 0.92, 0.93, 0.003, 0.09, STEEL)
for i, mat in enumerate((RED, TEAL, BLACK)):
    tube([(-0.69 + i * 0.17, 0.941, 0.035 + i * 0.012), (-0.56 + i * 0.17, 0.941, 0.06)], 0.009, mat)
# A desk with an ink pad and a stamp, and cards on the wall behind it.
D = 3.5
shop("desk", D - 2.05, D - 1.3, 0, 0.92, 0.05, 0.5, BOARD, bevel=0.008)
shop("desk-top", D - 2.09, D - 1.26, 0.92, 0.965, 0.05, 0.54, WOOD, bevel=0.006)
shop("ink-pad", D - 1.56, D - 1.4, 0.965, 0.99, 0.24, 0.36, BLACK, "shop-goods", bevel=0.004)
shop("ink", D - 1.545, D - 1.415, 0.99, 0.992, 0.255, 0.345, RED, "shop-goods")
turned([(0.05, 0), (0.05, 0.03), (0.018, 0.045), (0.014, 0.085), (0.03, 0.115), (0.024, 0.145), (0.004, 0.152)], D - 1.68, 0.965, 0.3, WOOD)
for i in range(5):
    shop("cards", D - 2.0 + i * 0.004, D - 1.79 + i * 0.004, 0.965 + i * 0.006, 0.97 + i * 0.006, 0.22 + (i % 2) * 0.006, 0.37 + (i % 2) * 0.006, BOARD, "shop-goods")
for i, mat in enumerate((CARDS[0], CARDS[1], CARDS[2], CARDS[3])):
    x, y = D - 1.88 + 0.41 * (i % 2), 1.45 + 0.33 * (i // 2)
    tilt = Matrix.Translation((x, y, 0.004)) @ Matrix.Rotation((0.05, -0.04, -0.06, 0.03)[i], 4, "Z")
    shop("card", -0.185, 0.185, -0.135, 0.135, 0, 0.006, BOARD, "shop-goods", matrix=tilt)
    picture("card-image", -0.172, 0.172, -0.121, 0.121, 0.0075, mat, "shop-prints", FRAME @ tilt)
lettering("cartão-postal", D - 2.09, 2.03, 0.003, 0.12, INK, bold=True, matrix=FRAME, depth=0.004)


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
sun_obj.rotation_euler = (to_blender(8.6, -5.2, -4.4)).to_track_quat("-Z", "Y").to_euler()
area("window", (LEFT - 0.3, 3, 13.2), (0, 2, 13.2), 11, 5.2, 400, (0.93, 0.97, 1))
area("skylight", (0, H + 0.85, BACK + 0.9), (0, 0, BACK + 1.2), 6.6, 1.5, 80, (1, 0.98, 0.94))
area("fill", (1.3, H - 0.05, 14.5), (1.3, 0, 14.5), 11, 9, 260, (1, 0.96, 0.9))
area("shop-light", (6.4, SHOP_H - 0.04, 21.4), (6.4, 1.1, SHOP_END), 5.8, 0.3, 105, (1, 0.94, 0.86))
area("shop-front-light", (6.4, H - 0.1, 17.6), (6.4, 2.4, FRONT), 5.5, 0.5, 90, (1, 0.93, 0.84))
area("wall-book-light", (-4.9, H - 0.1, 17.8), (-4.9, 1.5, FRONT), 4, 0.5, 110, (1, 0.94, 0.86))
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

finish(OUT, ("floor", "walls"), (0, 1.7, 19.4), (0, 1.7, 0), vertex=("plants", "shop-plants"), prints=("shop-ink", "mural"))
