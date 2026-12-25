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
import sys

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from scene3d import *

OUT = os.path.join(ROOT, "public", "models", "recepcao.glb")
LEFT, RIGHT, FRONT, BACK, CORNER, H = -7.4, 10.0, 20.5, 6.0, 6.95, 6.0
DOOR_X, DOOR_HALF, DOOR_H = 5.1, 1.7, 3.1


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

finish(OUT, ("floor", "walls"), (0, 1.7, 19.4), (0, 1.7, 0))
