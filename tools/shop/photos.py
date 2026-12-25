"""Pictures of what the shop has, as each piece would really look: public/shop.

Run from the project root, after tools/shop/designs.mjs has written the prints
to a folder. Without names after --only, it makes every picture:

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    -P tools/shop/photos.py -- --designs folder --out public/shop [--only caneca,...]

Coordinates are the site's (x right, y up, z towards the camera).
"""
import json
import os
import sys

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from scene3d import *
from mathutils.geometry import delaunay_2d_cdt

value = lambda name: ARGS[ARGS.index(name) + 1] if name in ARGS else None
DESIGNS, FOLDER = value("--designs"), value("--out")
ONLY = value("--only")
OUTLINES = json.load(open(os.path.join(DESIGNS, "outlines.json")))
SIZE_ = (1000, 750)
design = lambda name, **k: printed(os.path.join(DESIGNS, name + ".png"), **k)
srgb = lambda c: tuple(((int(c[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5))
CREAM, BLACK = srgb("#efe7d8"), srgb("#1d1c1e")

world = scene.world = bpy.data.worlds.new("studio")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (1, 0.97, 0.94, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
scene.cycles.samples = 24 if QUICK else 96
scene.view_settings.exposure = 0


def clear():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj)
    groups.clear()
    scene.frame_set(1)


def shoot(name, eye, target, angle=30):
    photograph(os.path.join(FOLDER, name + ".webp"), eye, target, SIZE_, angle)
    print("PHOTO", name, flush=True)


def backdrop(color):
    """Paper that goes up behind the piece without a corner."""
    mat = material("paper", srgb(color), 0.95)
    r, steps = 0.5, 14
    side = [(1.6, 0)] + [(-0.45 - r * math.sin(a), r - r * math.cos(a)) for a in np.linspace(0, math.pi / 2, steps)] + [(-0.95, 3)]
    vertices = [(x, y, z) for z, y in side for x in (-3, 3)]
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(side) - 1)]
    obj = mesh("paper", vertices, faces, mat, None)
    for p in obj.data.polygons:
        p.use_smooth = True


def studio(color):
    backdrop(color)
    area("key", (-1.1, 1.5, 1.2), (0, 0.1, 0), 0.9, 0.9, 26, (1, 0.96, 0.9))
    area("rim", (1.3, 0.9, -0.2), (0, 0.1, 0), 0.5, 0.9, 7, (1, 0.98, 0.95))


# --- cloth -------------------------------------------------------------------
def inside(p, outline):
    hit = False
    for (ax, ay), (bx, by) in zip(outline, outline[1:] + outline[:1]):
        if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax:
            hit = not hit
    return hit


def fill(outline, step):
    """Triangles all over an outline whose points come first."""
    xs, ys = [p[0] for p in outline], [p[1] for p in outline]
    points = [Vector(p) for p in outline]
    row, y = 0, min(ys) + step / 2
    while y < max(ys):
        x = min(xs) + step * (0.5 + 0.5 * (row % 2))
        while x < max(xs):
            p = Vector((x + random.uniform(-0.1, 0.1) * step, y + random.uniform(-0.1, 0.1) * step))
            if inside(p, outline) and min((p - Vector(o)).length for o in outline) > step * 0.55:
                points.append(p)
            x += step
        y += step * 0.866
        row += 1
    n = len(outline)
    v, _, f, *_ = delaunay_2d_cdt(points, [], [tuple(range(n))], 1, 1e-6)
    assert len(v) == len(points)
    return [tuple(p) for p in v], f


def along(points, step):
    result = []
    for a, b in zip(points, points[1:]):
        a, b = Vector(a), Vector(b)
        n = max(1, round((b - a).length / step))
        result += [tuple(a.lerp(b, i / n)) for i in range(n)]
    return result


def sewn(front, back, sewn_to, mat_front, mat_back, uv, frames=46, step=0.011, push=0.0):
    """Two cuts of cloth, sewn where their outlines share points, that fall on
    a table. `uv` gives the place in the picture of each point."""
    vertices, faces, cut = [], [], []
    for outline, height in ((front, 0.05), (back, 0.02)):
        v, f = fill(outline, step)
        cut.append((len(vertices), len(v), len(f)))
        vertices += [
            (x, height + 0.006 * math.sin(23 * x + 9 * y) * math.sin(17 * y - 6 * x), -y) for x, y in v
        ]
        faces += [tuple(i + cut[-1][0] for i in t) for t in f]
    data = bpy.data.meshes.new("cloth")
    edges = [(a, cut[1][0] + b) for a, b in sewn_to]
    data.from_pydata([to_blender(*v) for v in vertices], edges, faces)
    obj = bpy.data.objects.new("cloth", data)
    scene.collection.objects.link(obj)
    data.materials.append(mat_front)
    data.materials.append(mat_back)
    layer = data.uv_layers.new(name="Source")
    for i, p in enumerate(data.polygons):
        p.material_index = 0 if i < cut[0][2] else 1
        p.use_smooth = True
        for loop in p.loop_indices:
            v = vertices[data.loops[loop].vertex_index]
            layer.data[loop].uv = uv(v[0], -v[2])
    table = mesh("table", [(-2, 0, 2), (2, 0, 2), (2, 0, -2), (-2, 0, -2)], [(0, 1, 2, 3)], mat_back, None)
    table.modifiers.new("collision", "COLLISION")
    table.collision.thickness_outer = 0.002
    table.collision.cloth_friction = 12
    table.hide_render = True
    mod = obj.modifiers.new("cloth", "CLOTH")
    c = mod.settings
    c.quality, c.mass, c.air_damping = 7, 0.25, 4
    c.tension_stiffness = c.compression_stiffness = 14
    c.shear_stiffness, c.bending_stiffness = 6, 0.35
    c.use_sewing_springs, c.sewing_force_max = True, 4
    c.shrink_min = push
    c.use_pressure, c.uniform_pressure_force = True, 0.25
    mod.collision_settings.use_self_collision = True
    mod.collision_settings.self_distance_min = 0.0025
    mod.collision_settings.distance_min = 0.002
    mod.point_cache.frame_end = frames
    scene.frame_end = frames
    for frame in range(1, frames + 1):
        scene.frame_set(frame)
    settled = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    obj.modifiers.clear()
    obj.data = settled
    bpy.data.objects.remove(table)
    # Close the seams, and give it the softness of knitted cotton.
    only(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.003)
    bpy.ops.object.mode_set(mode="OBJECT")
    thick = obj.modifiers.new("thick", "SOLIDIFY")
    thick.thickness = 0.0018
    smooth = obj.modifiers.new("smooth", "SUBSURF")
    smooth.levels = smooth.render_levels = 2
    return obj


def weave(mat, strength=0.25):
    """The small relief of threads."""
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    coord, noise, bump = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeBump")
    noise.inputs["Scale"].default_value = 900
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = 0.0006
    links.new(coord.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], nodes["Principled BSDF"].inputs["Normal"])
    return mat


def daylight():
    """From one side and low, so that folds show."""
    area("window", (-1.5, 1.1, -0.9), (0, 0, 0), 0.8, 1.2, 34, (1, 0.97, 0.92))
    area("room", (1.2, 1.8, 1), (0, 0, 0), 1.6, 1.6, 9, (0.96, 0.98, 1))


def table(color):
    mesh("top", [(-2, 0, 2), (2, 0, 2), (2, 0, -2), (-2, 0, -2)], [(0, 1, 2, 3)], material("top", srgb(color), 0.9, noise=0.02), None)


def shirt(name, print_name, color, paper):
    clear()
    s, step = OUTLINES["shirt"], 0.011
    neck, side = s["neck"], [tuple(p) for p in s["side"]]
    curve = lambda drop: [
        (neck * math.cos(a), -drop * math.sin(a) ** 0.8 if 0 < a < math.pi else 0.0) for a in np.linspace(0, math.pi, 23)
    ]
    right = along([(neck, 0), *side], step) + [side[-1]]
    left = [(-x, y) for x, y in reversed(right)]
    hem = along([side[-1], (-side[-1][0], side[-1][1])], step)[1:]
    front = right + hem + left[:-1] + curve(s["drop"])[::-1][:-1]
    back = right + hem + left[:-1] + curve(0.022)[::-1][:-1]
    # Sewn on the shoulders and sleeves and down the sides; not at the ends of
    # the sleeves, the hem and the neck.
    def seam(p):
        x, y = abs(p[0]), p[1]
        (ox, oy), (ix, iy) = side[1], side[2]
        end = abs((ix - ox) * (oy - y) - (ox - x) * (iy - oy)) / math.hypot(ix - ox, iy - oy) < 0.004 and x > ix - 0.002
        return not end
    pairs = [(i, i) for i, p in enumerate(front[: len(right)]) if seam(p)]
    first = len(right) + len(hem)
    pairs += [(i, i) for i in range(first, first + len(left) - 1) if seam(front[i])]
    uv = lambda x, y: ((x + 0.45) / 0.9, (y + 0.75) / 0.78)
    cloth = weave(design(print_name, base=color, rough=0.95))
    sewn(front, back, pairs, cloth, weave(material("back", color, 0.95)), uv)
    table(paper)
    daylight()
    shoot(name, (0, 2.0, 0.42), (0, 0, 0.37), 24)


def bag(name, print_name, paper):
    clear()
    w, h = OUTLINES["bag"]["width"], OUTLINES["bag"]["height"]
    step = 0.011
    around = along([(w / 2, 0), (w / 2, -h), (-w / 2, -h), (-w / 2, 0)], step) + [(-w / 2, 0)]
    top = along([(-w / 2, 0), (w / 2, 0)], step)[1:]
    outline = around + top
    uv = lambda x, y: (x / w + 0.5, 1 + y / h)
    cloth = weave(design(print_name, base=CREAM, rough=0.95), 0.5)
    plain = weave(material("bag", CREAM, 0.95), 0.5)
    sewn(outline, outline, [(i, i) for i in range(len(around))], cloth, plain, uv)
    # Handles: flat ribbons laid above the bag.
    for reach, lift, wide in ((0.27, 0.012, 0.0), (0.24, 0.02, 0.012)):
        points = []
        for t in np.linspace(0, 1, 40):
            a = math.pi * t
            x = 0.085 * math.cos(a) * (1 + 0.35 * math.sin(a)) + wide * math.sin(a)
            points.append((x, -0.045 + (reach + 0.045) * math.sin(a) ** 0.75, 0.017 + lift * math.sin(a) * 0.3))
        vertices, faces = [], []
        for i, p in enumerate(points):
            a, b = Vector(points[max(0, i - 1)]), Vector(points[min(39, i + 1)])
            across = Vector((-(b - a).y, (b - a).x, 0)).normalized() * 0.0125
            for sign in (-1, 1):
                q = Vector(p) + across * sign
                vertices.append((q.x, q.z, -q.y))
            if i:
                faces.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
        ribbon = mesh("handle", vertices, faces, plain, None)
        ribbon.modifiers.new("thick", "SOLIDIFY").thickness = 0.0025
        ribbon.modifiers.new("smooth", "SUBSURF").render_levels = 2
        for p in ribbon.data.polygons:
            p.use_smooth = True
    table(paper)
    daylight()
    shoot(name, (0, 1.95, 0.2), (0, 0, 0.075), 24)


# --- mugs --------------------------------------------------------------------
def mug(x, z, color, turn=0.0, print_name=None, width=0.9):
    at = place(x, z, turn)
    glaze = material("glaze", color, 0.22)
    profile = [(0.0, 0.0), (0.034, 0), (0.0385, 0.002), (0.041, 0.006), (0.041, 0.092), (0.0405, 0.0945), (0.0392, 0.095), (0.0378, 0.094), (0.0372, 0.091), (0.0368, 0.01), (0.034, 0.006), (0.0, 0.0055)]
    sides = 96
    vertices = [tuple(at @ Vector((r * math.cos(t), y, r * math.sin(t)))) for r, y in profile for t in np.linspace(0, math.tau, sides, endpoint=False)]
    faces = [(i * sides + s, i * sides + (s + 1) % sides, (i + 1) * sides + (s + 1) % sides, (i + 1) * sides + s) for i in range(len(profile) - 1) for s in range(sides)]
    solid(mesh("mug", vertices, faces, glaze, None))
    vertices, faces, n, m = [], [], 40, 16
    for i in range(n):
        a = math.pi * (i / (n - 1)) - math.pi / 2
        c = Vector((0.0385 + 0.031 * max(0, math.cos(a)) ** 0.7, 0.05 + 0.029 * math.sin(a), 0))
        out = Vector((math.cos(a), math.sin(a), 0))
        for j in range(m):
            b = j / m * math.tau
            vertices.append(tuple(at @ (c + out * 0.0038 * math.cos(b) + Vector((0, 0, 0.0068 * math.sin(b))))))
        if i:
            faces += [((i - 1) * m + j, (i - 1) * m + (j + 1) % m, i * m + (j + 1) % m, i * m + j) for j in range(m)]
    solid(mesh("handle", vertices, faces, glaze, None))
    if not print_name:
        return
    mat = design(print_name, base=color, rough=0.22, cut=True)
    image = next(n.image for n in mat.node_tree.nodes if n.type == "TEX_IMAGE")
    r = 0.04106
    tall = 2 * width * r * image.size[1] / image.size[0]
    angles = np.linspace(-width, width, 33)
    # Its middle at a right angle from the handle.
    vertices = [tuple(at @ Vector((r * math.sin(a), y, r * math.cos(a)))) for y in (0.049 - tall / 2, 0.049 + tall / 2) for a in angles]
    obj = mesh("print", vertices, [(i, i + 1, i + 34, i + 33) for i in range(32)], mat, None)
    layer = obj.data.uv_layers.new(name="Source")
    for p in obj.data.polygons:
        p.use_smooth = True
        for loop in p.loop_indices:
            v = obj.data.loops[loop].vertex_index
            layer.data[loop].uv = ((v % 33) / 32, v // 33)


def mugs():
    clear()
    studio("#e6b0a4")
    mug(-0.055, 0, CREAM, 0.15, "estampa-logo", 0.8)
    mug(0.075, -0.05, BLACK, 0.5, "estampa-simbolo-branco", 0.5)
    shoot("caneca", (0.02, 0.17, 0.62), (0.015, 0.045, 0), 20)
    clear()
    studio("#f0d6a8")
    mug(0, 0, CREAM, 0.1, "estampa-olhar", 0.62)
    shoot("caneca-obra", (0.05, 0.13, 0.5), (0.012, 0.047, 0), 17)
    clear()
    studio("#efe7d8")
    for i, color in enumerate(("#c8301c", "#efe7d8", "#1d1c1e", "#d98d24", "#14606a")):
        mug(-0.23 + i * 0.112, -0.03 * (i % 2), srgb(color), -0.6 + 0.15 * i)
    shoot("caneca-cores", (0, 0.34, 1.05), (0.01, 0.045, 0), 26)


# --- paper -------------------------------------------------------------------
def posters():
    for name in ("museu", "fios", "olhar", "todafeita"):
        clear()
        wall = material("wall", srgb("#e9ded0"), 0.95, noise=0.02)
        quad("wall", [(-3, -1, 0), (3, -1, 0), (3, 4, 0), (-3, 4, 0)], wall, None)
        box("shelf", -1.5, 1.5, -0.04, 0, 0, 0.26, WOOD, None, bevel=0.004)
        lean = Matrix.Translation((0, 0, 0.1)) @ Matrix.Rotation(-0.1, 4, "X")
        w, h = 0.297, 0.42
        for x0, x1, y0, y1 in ((-w, w, 0, 0.018), (-w, w, 2 * h - 0.018, 2 * h), (-w, -w + 0.018, 0, 2 * h), (w - 0.018, w, 0, 2 * h)):
            box("frame", x0, x1, y0, y1, 0, 0.028, material("frame", BLACK, 0.45), None, lean, 0.002)
        picture("paper", -w + 0.017, w - 0.017, 0.017, 2 * h - 0.017, 0.01, design("poster-" + name, rough=0.6), None, lean)
        vase = material("vase", srgb("#b8432c"), 0.5)
        FRAME = Matrix.Translation((0.47, 0, 0.13))
        profile = [(0.0, 0), (0.05, 0), (0.075, 0.05), (0.07, 0.11), (0.03, 0.17), (0.034, 0.2), (0.028, 0.2), (0.0, 0.17)]
        n = 48
        solid(mesh("vase", [tuple(FRAME @ Vector((r * math.cos(t), y, r * math.sin(t)))) for r, y in profile for t in np.linspace(0, math.tau, n, endpoint=False)], [(i * n + s, i * n + (s + 1) % n, (i + 1) * n + (s + 1) % n, (i + 1) * n + s) for i in range(len(profile) - 1) for s in range(n)], vase, None))
        fern(0.47, 0.13, 0.19, 0.3)
        sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        sun.data.energy, sun.data.angle, sun.data.color = 2.6, 0.03, (1, 0.92, 0.8)
        sun.rotation_euler = to_blender(0.62, -0.5, -1).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(sun)
        # The bars of a window, out of the picture.
        for x in (-1.75, -1.2, -0.65):
            box("bar", x - 0.03, x + 0.03, -1, 4, 1.8, 1.84, wall, None)
        for y in (0.9, 1.6):
            box("bar", -3, 1, y - 0.03, y + 0.03, 1.8, 1.84, wall, None)
        shoot("poster-" + name, (0.1, 0.5, 2.6), (0.03, 0.41, 0), 22)


def cards():
    clear()
    table("#14606a")
    daylight()
    photos = os.path.join(ROOT, "public", "postais")
    pictures = [design("cartao-olhar"), printed(os.path.join(photos, "biblioteca.webp")), design("cartao-todafeita"), printed(os.path.join(photos, "recepcao.webp")), design("cartao-verso"), printed(os.path.join(photos, "lojinha.webp"))]
    for i, (x, z, turn) in enumerate(((-0.13, -0.075, 0.12), (0.045, -0.1, -0.07), (0.17, 0.0, 0.2), (-0.16, 0.055, -0.14), (0.09, 0.085, 0.05), (-0.03, 0.02, -0.22))):
        flat = Matrix.Translation((x, 0.001 + i * 0.0016, z)) @ Matrix.Rotation(turn, 4, "Y") @ Matrix.Rotation(-math.pi / 2, 4, "X")
        box("card", -0.075, 0.075, -0.0525, 0.0525, 0, 0.0008, material("card", srgb("#fbf6ec"), 0.7), None, flat)
        picture("print", -0.0705, 0.0705, -0.048, 0.048, 0.001, pictures[i], None, flat)
    shoot("postais", (0, 0.95, 0.32), (0, 0, 0.0), 23)


# --- miniatures and frame -----------------------------------------------
def base(wide):
    box("base", -wide, wide, 0, 0.018, -0.035, 0.035, material("base", BLACK, 0.5), None, bevel=0.002)


def miniatures():
    for name, work, paper in (("olhar", "olhar-de-retorno", "#f0d6a8"), ("todafeita", "todafeitaelaeperfeita", "#a9c4bf")):
        clear()
        studio(paper)
        base(0.045)
        miniature(os.path.join(ROOT, "public", "art", "linscker", work + ".glb"), 0.13, Matrix.Translation((0, 0.018, 0)), "x", 400000)
        shoot("miniatura-" + name, (0.13, 0.15, 0.56), (0, 0.07, 0), 21)
    clear()
    studio("#e6b0a4")
    base(0.1)
    logo(0.18, 0, 0.045, 0, None, "x", False, 5)
    shoot("miniatura-marca", (0.12, 0.12, 0.56), (0, 0.035, 0), 21)


def frame():
    clear()
    quad("wall", [(-3, -1, 0), (3, -1, 0), (3, 4, 0), (-3, 4, 0)], material("wall", (0.66, 0.3, 0.25), noise=0.03), None)
    w, h = 0.38, 0.5
    gold = material("gold", srgb("#c98a2b"), 0.4)
    for x0, x1, y0, y1 in ((-w, w, -h, -h + 0.03), (-w, w, h - 0.03, h), (-w, -w + 0.03, -h, h), (w - 0.03, w, -h, h)):
        box("frame", x0, x1, 1 + y0, 1 + y1, 0, 0.035, gold, None, bevel=0.004)
    box("paper", -w + 0.02, w - 0.02, 1.02 - h, 0.98 + h, 0, 0.012, material("paper", srgb("#fbf6ec")), None)
    area("lamp", (-0.7, 2.6, 1.3), (0, 0.9, 0), 0.4, 0.4, 42, (1, 0.94, 0.85))
    shoot("original", (0.35, 1.02, 2.7), (0, 1, 0), 25)


PHOTOS = {
    "camiseta": lambda: shirt("camiseta", "camiseta-marca", CREAM, "#d9907f"),
    "camiseta-simbolo": lambda: shirt("camiseta-simbolo", "camiseta-simbolo", BLACK, "#e9ded0"),
    "camiseta-obra": lambda: shirt("camiseta-obra", "camiseta-obra", srgb("#f2b8b0"), "#14606a"),
    "ecobag": lambda: bag("ecobag", "ecobag-simbolo", "#c98a2b"),
    "ecobag-obra": lambda: bag("ecobag-obra", "ecobag-obra", "#d9907f"),
    "caneca": mugs,
    "poster": posters,
    "postais": cards,
    "miniatura": miniatures,
    "original": frame,
}
for name in ONLY.split(",") if ONLY else PHOTOS:
    random.seed(7)
    PHOTOS[name]()
