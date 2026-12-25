"""Mends the full model of "Balaio de Bubu" for build.py. The model came with
its ring bent, and with meaningless marks around it and on the back, where the
work has "BALAIO DE BUBU" written in red beads on the upper edge. The front is
left as it came.

Angles are measured clockwise from the top, as seen from the front.
"""
import bmesh
import numpy as np
from mathutils import Matrix, Vector

BINS = 360
CELLS = 1024  # the textures are mended at this size, the one the site uses
# Where each cloth of the ring ends, in degrees, seen in the model itself.
# The same four come twice; the last four have the colours of the photographs.
SEAMS = [-148.4, -103, -53.5, -7.4, 34, 72.8, 121.8, 169.4]
# Written along the edge: what, and where it starts and ends.
WORDS = [("BALAIO", -48, -28), ("DE", -21.5, -14.5), ("BUBU", -4, 11)]
STROKES = {
    "A": [(0, 0, 0.36, 1), (0.36, 1, 0.72, 0), (0.17, 0.4, 0.55, 0.4)],
    "B": [(0, 0, 0, 1), (0, 1, 0.66, 0.78), (0.66, 0.78, 0, 0.5), (0, 0.5, 0.72, 0.24), (0.72, 0.24, 0, 0)],
    "D": [(0, 0, 0, 1), (0, 1, 0.7, 0.5), (0.7, 0.5, 0, 0)],
    "E": [(0, 0, 0, 1), (0, 1, 0.6, 1), (0, 0.5, 0.52, 0.5), (0, 0, 0.6, 0)],
    "I": [(0.3, 0, 0.3, 1)],
    "L": [(0, 1, 0, 0), (0, 0, 0.6, 0)],
    "O": [(0, 0, 0, 1), (0, 1, 0.66, 1), (0.66, 1, 0.66, 0), (0.66, 0, 0, 0)],
    "U": [(0, 1, 0, 0), (0, 0, 0.64, 0), (0.64, 0, 0.64, 1)],
}
RED = (0.8, 0.02, 0.05)


def read(items, field, width, kind=np.float32):
    values = np.empty(len(items) * width, kind)
    items.foreach_get(field, values)
    return values.reshape(-1, width)


def waves(angle, count):
    turns = [f(n * angle) for n in range(1, count + 1) for f in (np.cos, np.sin)]
    return np.stack([np.ones_like(angle), *turns], -1)


def fit(angle, values, count):
    return np.linalg.lstsq(waves(angle, count), values, rcond=None)[0]


def mend(mesh):
    """Changes the mesh and returns what mends each of its textures."""
    points = read(mesh.vertices, "co", 3).astype(float)
    low, high = points.min(0), points.max(0)
    points -= [(low[0] + high[0]) / 2, 0, (low[2] + high[2]) / 2]

    def polar():
        x, z = points[:, 0], points[:, 2]
        return np.hypot(x, z), np.arctan2(x, z)

    middle = (np.arange(BINS) + 0.5) * 2 * np.pi / BINS - np.pi

    def edge(share):
        radius, angle = polar()
        ring = radius > 0.53
        bins = ((angle + np.pi) / (2 * np.pi) * BINS).astype(int) % BINS
        return np.array(
            [np.percentile(points[ring & (bins == b), 1], share) for b in range(BINS)]
        )

    # --- a flat ring ---------------------------------------------------------
    bend = fit(middle, edge(1), 3)
    tilt = Vector((bend[2] / 0.57, -1, bend[1] / 0.57)).normalized()
    turn = np.array(tilt.rotation_difference(Vector((0, -1, 0))).to_matrix())
    points = points @ turn.T
    bend = fit(middle, edge(1), 3)
    bend[0] = 0
    radius, angle = polar()
    points[:, 1] -= waves(angle, 3) @ bend * (radius / 0.57) ** 2
    front, back = np.median(edge(1)), np.median(edge(99))
    print("bent by", np.round(np.ptp(waves(middle, 3) @ bend), 3), "tilted by",
          round(np.degrees(tilt.angle(Vector((0, -1, 0)))), 1), "degrees")
    points[:, 1] -= front
    depth = back - front
    # The same width all around.
    points[:, 1] *= depth / (waves(polar()[1], 3) @ fit(middle, edge(99), 3))

    # --- a smooth edge -------------------------------------------------------
    radius, angle = polar()
    along = points[:, 1] / depth
    steps = np.linspace(0.06, 0.94, 24)
    outer = np.zeros((len(steps), BINS))
    bins = ((angle + np.pi) / (2 * np.pi) * BINS).astype(int) % BINS
    for i, step in enumerate(steps):
        near = np.abs(along - step) < 0.025
        for b in range(BINS):
            here = radius[near & (bins == b)]
            outer[i, b] = np.percentile(here, 90) if len(here) else np.nan
    # The marks stand out of the edge: the middle value leaves them behind.
    profile = np.nanmedian(outer, 1)
    known = ~np.isnan(outer).any(0)
    round_ = fit(middle[known], np.median(outer[:, known] - profile[:, None], 0), 3)

    def surface(angle, along):
        return np.interp(along, steps, profile) + waves(angle, 3) @ round_

    target = surface(angle, along)
    side = (along > 0.04) & (along < 1.03) & (radius > target - 0.006)
    share = np.clip((along - 0.04) / 0.06, 0, 1) * side
    new = radius + (target - radius) * share
    points[:, [0, 2]] *= (new / np.maximum(radius, 1e-9))[:, None]

    # --- a flat net, which had a bend of its own -----------------------------
    x, z = points[:, 0], points[:, 2]
    radius = polar()[0]
    normals = read(mesh.vertices, "normal", 3)
    inside = np.flatnonzero((radius < 0.47) & (normals[:, 1] < -0.6))
    spots = ((x[inside] + 0.6) * 50).astype(int) * 100 + ((z[inside] + 0.6) * 50).astype(int)
    order = np.lexsort((points[inside, 1], spots))
    inside, spots = inside[order], spots[order]
    # The furthest of what looks ahead in each spot is net, not an applique.
    furthest = inside[np.r_[np.flatnonzero(np.diff(spots)), len(spots) - 1]]

    def powers(x, z):
        x, z = x / 0.5, z / 0.5
        return np.stack([x**i * z**j for i in range(8) for j in range(8 - i)], -1)

    kept = furthest
    for _ in range(6):
        shape = np.linalg.lstsq(powers(x[kept], z[kept]), points[kept, 1], rcond=None)[0]
        off = points[furthest, 1] - powers(x[furthest], z[furthest]) @ shape
        kept = furthest[np.abs(off) < max(0.004, 2 * np.median(np.abs(off)))]
    net = depth * 0.86
    share = np.clip((0.53 - radius) / 0.05, 0, 1) * ~side
    lean = powers(x[kept], z[kept]) @ shape
    print("net bent by", round(np.ptp(lean), 3), "from", round(lean.min() / depth, 2), "to",
          round(lean.max() / depth, 2), "of the depth;", len(kept), "of", len(furthest), "spots")
    behind = points[:, 1] - powers(x, z) @ shape
    back = normals[:, 1] > 0.8
    print("the back of the net is", np.round(np.percentile(behind[back & (radius < 0.45)], [2, 50, 98]), 3), "behind it")
    points[:, 1] += (net - powers(x, z) @ shape) * share
    points[:, 1] = np.minimum(points[:, 1], depth)
    mesh.vertices.foreach_set("co", points.astype(np.float32).ravel())

    # --- textures ------------------------------------------------------------
    corners = read(mesh.loops, "vertex_index", 1, np.int32)[:, 0]
    cells = np.clip((read(mesh.uv_layers.active.data, "uv", 2) * CELLS).astype(int), 0, CELLS - 1)
    at = cells[:, 1] * CELLS + cells[:, 0]
    painted = (along > 0.08) & side
    turnabout = np.full(CELLS * CELLS, np.nan)
    turnabout[at[painted[corners]]] = angle[corners[painted[corners]]]
    other = np.zeros(CELLS * CELLS, bool)
    other[at[~painted[corners]]] = True
    turnabout = turnabout.reshape(CELLS, CELLS)
    used = (~np.isnan(turnabout)) | other.reshape(CELLS, CELLS)
    for _ in range(4):  # the gaps between points, and a margin
        for axis, way in ((0, 1), (0, -1), (1, 1), (1, -1)):
            moved = np.roll(turnabout, way, axis)
            take = np.isnan(turnabout) & ~other.reshape(CELLS, CELLS) & ~np.isnan(moved)
            turnabout[take] = moved[take]
    edge_cells = ~np.isnan(turnabout)
    # Which of the cloths: the first and the last are the same one.
    cloth = np.digitize(np.degrees(np.nan_to_num(turnabout)), SEAMS) % len(SEAMS)
    # A free corner of the textures for the beads.
    size = 24
    sums = np.pad(used.astype(int), ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    taken = sums[size:, size:] - sums[:-size, size:] - sums[size:, :-size] + sums[:-size, :-size]
    row, column = np.argwhere(taken == 0)[0]

    def paint(name, pixels):
        times = len(pixels) // CELLS
        small = pixels.reshape(CELLS, times, CELLS, times, 4).mean((1, 3))
        for k in range(len(SEAMS)):
            here = edge_cells & (cloth == k)
            like = edge_cells & (cloth == k % 4 + 4)
            colour = np.median(small[like], 0)
            if name == "Base Color":
                # Not the letters, redder than their cloth.
                plain = like & (np.abs(small[..., :3] - colour[:3]).max(2) < 0.12)
                colour = np.median(small[plain], 0)
                print("cloth", k, np.round(colour[:3], 2), round(here.sum() / CELLS**2 * 100, 1), "%")
                grain = np.random.default_rng(k).normal(1, 0.025, here.sum())
                small[here, :3] = np.clip(colour[:3] * grain[:, None], 0, 1)
            elif name == "Normal":
                small[here, :3] = (0.5, 0.5, 1)
            else:
                small[here] = colour
        value = {"Base Color": RED, "Normal": (0.5, 0.5, 1), "Roughness": (0.25,) * 3}[name]
        small[row : row + size, column : column + size, :3] = value
        return small.repeat(times, 0).repeat(times, 1)

    # --- nothing on the back, and the beads ----------------------------------
    editing = bmesh.new()
    editing.from_mesh(mesh)
    behind = [
        v for v, off, turned in zip(editing.verts, behind, normals[:, 1])
        if v.co.x**2 + v.co.z**2 < 0.5**2 and (off > 0.05 or (off > 0.004 and turned > (0.3 if off < 0.02 else -0.3)))
    ]
    print(len(behind), "points taken off the back")
    bmesh.ops.delete(editing, geom=behind, context="VERTS")
    texture = editing.loops.layers.uv.active
    spot = ((column + size / 2) / CELLS, (row + size / 2) / CELLS)
    tall, base = depth * 0.52, depth * 0.24

    def bead(start, end):
        """A little tube on the edge, from one point to the other."""
        ends = []
        for turned, up in (start, end):
            y = base + up * tall
            out = float(surface(np.array(turned), np.array(y / depth))) + 0.0035
            ends.append(Vector((np.sin(turned) * out, y, np.cos(turned) * out)))
        way = ends[1] - ends[0]
        place = Matrix.Translation((ends[0] + ends[1]) / 2) @ way.to_track_quat("Z", "Y").to_matrix().to_4x4()
        made = bmesh.ops.create_cone(
            editing, cap_ends=True, segments=8, radius1=0.0052, radius2=0.0052,
            depth=way.length * 0.9, matrix=place,
        )
        for face in {f for v in made["verts"] for f in v.link_faces}:
            for loop in face.loops:
                loop[texture].uv = spot

    for word, first, last in WORDS:
        step = (last - first) / len(word)
        for n, letter in enumerate(word):
            left = first + n * step
            for x0, y0, x1, y1 in STROKES[letter]:
                a = np.array((np.radians(left + x0 * step), y0))
                b = np.array((np.radians(left + x1 * step), y1))
                long = np.hypot((b[0] - a[0]) * 0.57, (b[1] - a[1]) * tall)
                count = max(1, round(long / 0.02))
                for i in range(count):
                    bead(a + (b - a) * i / count, a + (b - a) * (i + 1) / count)
    editing.to_mesh(mesh)
    editing.free()
    return paint
