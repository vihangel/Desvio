"""What the museum's modelled spaces share: materials, furniture, plants and the
light "baked" into the textures. Used by the build.py of
each space (tools/reception, tools/library, tools/memory).

Coordinates are the site's (x right, y up, z towards the entrance).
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
# --from x,y,z --to x,y,z: another point of view for the preview.
point = lambda name, usual: tuple(map(float, ARGS[ARGS.index(name) + 1].split(","))) if name in ARGS else usual
PREVIEW = ARGS[ARGS.index("--preview") + 1] if "--preview" in ARGS else None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SAMPLES = 32 if QUICK else 128
SIZE = 1024 if QUICK else 2048
EXPOSURE = 0.8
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


def printed(path, base=(1, 1, 1), rough=0.75, cut=False):
    """A picture on paper or cloth. Where it is transparent, `base` shows, or
    what is behind when `cut` (not for baking). It follows the texture
    coordinates named "Source"."""
    m = material("printed", base, rough)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    picture_ = nodes.new("ShaderNodeTexImage")
    picture_.image = bpy.data.images.load(os.path.abspath(path), check_existing=True)
    picture_.extension = "CLIP"
    where = nodes.new("ShaderNodeUVMap")
    where.uv_map = "Source"
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (*base, 1)
    links.new(where.outputs[0], picture_.inputs["Vector"])
    links.new(picture_.outputs["Color"], mix.inputs["B"])
    links.new(picture_.outputs["Alpha"], mix.inputs["Factor"])
    links.new(mix.outputs["Result"], nodes["Principled BSDF"].inputs["Base Color"])
    if cut:
        links.new(picture_.outputs["Alpha"], nodes["Principled BSDF"].inputs["Alpha"])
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


def solid(obj):
    """Turns the faces of a closed mesh outwards, and shades it smooth."""
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.shade_smooth()
    obj.select_set(False)
    return obj


def quad(name, points, mat, group):
    """One face; points counter-clockwise seen from inside the reception."""
    return mesh(name, points, [tuple(range(len(points)))], mat, group)


def picture(name, x0, x1, y0, y1, z, mat, group, matrix=None):
    """A `printed` picture that faces +z."""
    points = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
    if matrix:
        points = [tuple(matrix @ Vector(p)) for p in points]
    obj = quad(name, points, mat, group)
    layer = obj.data.uv_layers.new(name="Source")
    for loop, uv in zip(layer.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.uv = uv
    return obj


def miniature(path, height, matrix, group, faces=6000):
    """A small copy of a work's model, standing on the origin of `matrix`."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    pieces = [o for o in new if o.type == "MESH"]
    for o in pieces:
        o.data = o.data.copy()
        o.data.transform(o.matrix_world)
        o.parent = None
        o.matrix_world = Matrix()
        o.modifiers.clear()
        for i, layer in enumerate(o.data.uv_layers):
            layer.name = "Source" if not i else f"Other{i}"
        for name in [a.name for a in o.data.color_attributes]:
            o.data.color_attributes.remove(o.data.color_attributes[name])
    obj = join("miniature", pieces)
    for o in new:
        if o not in pieces:
            bpy.data.objects.remove(o)
    for slot in obj.material_slots:
        nodes, links = slot.material.node_tree.nodes, slot.material.node_tree.links
        where = nodes.new("ShaderNodeUVMap")
        where.uv_map = "Source"
        for node in list(nodes):
            if node.type == "TEX_IMAGE":
                links.new(where.outputs[0], node.inputs["Vector"])
            elif node.type == "NORMAL_MAP":
                node.uv_map = "Source"
    count = len(obj.data.polygons)
    if count > faces:
        only(obj)
        mod = obj.modifiers.new("decimate", "DECIMATE")
        mod.ratio = faces / count
        bpy.ops.object.modifier_apply(modifier="decimate")
    corners = [v.co for v in obj.data.vertices]
    lo = Vector([min(c[i] for c in corners) for i in range(3)])
    hi = Vector([max(c[i] for c in corners) for i in range(3)])
    scale = height / (hi.z - lo.z)
    obj.data.transform(
        SITE @ matrix @ SITE.inverted()
        @ Matrix.Scale(scale, 4)
        @ Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))
    )
    bpy.ops.object.select_all(action="DESELECT")
    groups.setdefault(group, []).append(obj)
    return obj


# --- logo --------------------------------------------------------------------
SITE = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def logo(width, x, y, z, matrix=None, group="props", subtitle=True, depth=1.0):
    """The museum's name standing off a wall that faces +z, centred on x, y.
    `matrix` moves it elsewhere, in the site's coordinates."""
    k = width / 4.3
    moved = SITE @ matrix @ SITE.inverted() if matrix else Matrix()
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
    scale = width / (hi.x - lo.x)
    middle = (lo + hi) / 2
    # Flat on the ground → standing on the panel, facing the entrance.
    stand = (
        moved
        @ Matrix.Translation(to_blender(x, y, z))
        @ Matrix.Rotation(math.pi / 2, 4, "X")
        @ Matrix.Scale(scale, 4)
        @ Matrix.Translation((-middle.x, -middle.y, 0))
    )
    order = 0
    for curve in curves:
        color = curve.data.materials[0].diffuse_color if curve.data.materials else (0, 0, 0, 1)
        red = color[0] > 0.5 and color[1] < 0.3
        deep = (0.075 if red else 0.045) * k * depth
        curve.data.dimensions = "2D"
        curve.data.fill_mode = "BOTH"
        curve.data.resolution_u = max(3 if k > 0.3 else 2, round(6 * k))
        curve.data.extrude = deep / 2 / scale
        curve.matrix_world = stand @ Matrix.Translation((0, 0, deep / 2 / scale)) @ curve.matrix_world
        data = bpy.data.meshes.new_from_object(curve.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        data.transform(curve.matrix_world)
        data.materials.clear()
        data.materials.append(ACCENT if red else INK)
        obj = bpy.data.objects.new(f"logo-{order}", data)
        order += 1
        scene.collection.objects.link(obj)
        groups.setdefault(group, []).append(obj)
        bpy.data.objects.remove(curve)
    if subtitle:
        lettering("MUSEU VIRTUAL", x - 0.36 * k, y - 0.92 * k, z, 0.27 * k, INK, spacing=1.16)


def lettering(body, x, y, z, size, mat, spacing=1.0, line=1.0, bold=False, matrix=None, group="props", depth=0.012):
    """Raised letters on a wall that faces +z, from their bottom left corner.
    `matrix` moves them elsewhere, in the site's coordinates."""
    text = bpy.data.curves.new("lettering", "FONT")
    text.body = body
    font = "/System/Library/Fonts/Supplemental/Arial" + (" Bold" if bold else "") + ".ttf"
    if os.path.exists(font):
        text.font = bpy.data.fonts.load(font)
    text.size, text.space_character, text.space_line, text.extrude = size, spacing, line, depth
    text.resolution_u = 4
    text.align_x = "LEFT"
    obj = bpy.data.objects.new("lettering", text)
    scene.collection.objects.link(obj)
    moved = SITE @ matrix @ SITE.inverted() if matrix else Matrix()
    obj.matrix_world = moved @ Matrix.Translation(to_blender(x, y, z + depth)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    bpy.context.view_layer.update()
    data = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    data.transform(obj.matrix_world)
    data.materials.clear()
    data.materials.append(mat)
    letters = bpy.data.objects.new("lettering-mesh", data)
    scene.collection.objects.link(letters)
    groups.setdefault(group, []).append(letters)
    bpy.data.objects.remove(obj)


# --- furniture and plants ----------------------------------------------------
def place(x, z, angle=0.0):
    """Turned by `angle` from facing +z, towards +x."""
    return Matrix.Translation((x, 0, z)) @ Matrix.Rotation(angle, 4, "Y")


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


def spread(obj):
    """Gives each picture of a group a square of the texture, undistorted."""
    source = obj.data.uv_layers["Source"].data
    target = obj.data.uv_layers["UVMap"].data
    side = math.ceil(math.sqrt(len(obj.data.polygons)))
    for i, face in enumerate(obj.data.polygons):
        for n in face.loop_indices:
            u, v = source[n].uv
            target[n].uv = ((i % side + 0.04 + 0.92 * u) / side, (i // side + 0.04 + 0.92 * v) / side)


def bake_alpha(obj, image):
    """How much ink there is at each point of the pictures of a group."""
    for slot in obj.material_slots:
        nodes, links = slot.material.node_tree.nodes, slot.material.node_tree.links
        picture_ = next(n for n in nodes if n.type == "TEX_IMAGE" and n.extension == "CLIP")
        glow = nodes.new("ShaderNodeEmission")
        links.new(picture_.outputs["Alpha"], glow.inputs["Color"])
        links.new(glow.outputs[0], nodes["Material Output"].inputs["Surface"])
    scene.render.bake.margin = 0
    bpy.ops.object.bake(type="EMIT", use_clear=True)
    pixels = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(pixels)
    return pixels.reshape(-1, 4)[:, 0].clip(0, 1)


def bake_texture(obj, size, margin=0.004, angle=66, ink=False):
    only(obj)
    # Printed pictures and miniatures are read from "Source" while baking.
    layers = obj.data.uv_layers
    for name in [layer.name for layer in layers if layer.name != "Source"]:
        layers.remove(layers[name])
    layers.new(name="UVMap")
    layers.active = layers["UVMap"]
    layers["UVMap"].active_render = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin)
    bpy.ops.object.mode_set(mode="OBJECT")
    if ink:
        spread(obj)
    image = bpy.data.images.new(f"{obj.name}-light", size, size, float_buffer=True)
    image.colorspace_settings.name = "Linear Rec.709"
    for slot in obj.material_slots:
        nodes = slot.material.node_tree.nodes
        target = nodes.new("ShaderNodeTexImage")
        target.image = image
        nodes.active = target
    scene.render.bake.margin = 16
    # Seen from the front only, so nothing reflects the camera's position.
    bpy.ops.object.bake(type="COMBINED", use_clear=True)
    pixels = np.empty(size * size * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(-1, 4)
    result = bpy.data.images.new(f"{obj.name}-baked", size, size, alpha=ink)
    pixels[:, :3] = tone(pixels[:, :3])
    pixels[:, 3] = bake_alpha(obj, image) if ink else 1
    if "Source" in layers:
        layers.remove(layers["Source"])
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


def photograph(path, eye, target, size=(1280, 720), angle=50):
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    scene.collection.objects.link(camera)
    camera.location = to_blender(*eye)
    camera.rotation_euler = (to_blender(*target) - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.lens_unit = "FOV"
    camera.data.sensor_fit = "VERTICAL"
    camera.data.angle = math.radians(angle)
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.image_settings.file_format = "WEBP" if path.endswith(".webp") else "PNG"
    scene.render.image_settings.quality = 82
    scene.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)


def finish(out, large, eye, target, vertex=("plants",), soft=(), optional=None, prints=()):
    """Bakes every group and writes the file. Groups in `vertex` (names or
    beginnings of names) keep their light in the vertices, not in a texture.
    Those in `soft` have rounded shapes, unwrapped in fewer pieces. Groups that
    begin with `optional` may be hidden by the site: they do not darken others.
    Nor do those in `prints`, painted a hair above something else. Of the ones
    called "-ink" only the picture stays: tools/compact.mjs makes the rest of
    them transparent."""
    objects = {name: join(name, items) for name, items in groups.items()}
    for name in prints:
        objects[name].visible_shadow = objects[name].visible_diffuse = False
    if PREVIEW:
        photograph(PREVIEW, point("--from", eye), point("--to", target))
        if "--preview-only" in ARGS:
            sys.exit()
    baked = {}
    for name, obj in objects.items():
        print("BAKING", name, flush=True)
        for other, o in objects.items():
            o.hide_render = other != name and optional is not None and other.startswith(optional)
        if name in vertex or name.startswith(vertex):
            bake_vertices(obj)
        else:
            baked[name] = bake_texture(obj, SIZE if name in large else SIZE // 2, angle=89 if name in soft else 66, ink=name.endswith("-ink"))
    for name, obj in objects.items():
        obj.data.materials.clear()
        obj.data.materials.append(unlit(name, baked.get(name)))
        for p in obj.data.polygons:
            p.material_index = 0
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects.values():
        obj.select_set(True)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out,
        use_selection=True,
        export_format="GLB",
        export_image_format="WEBP",
        export_image_quality=82,
        export_normals=False,
        export_yup=True,
        export_vertex_color="ACTIVE" if "export_vertex_color" in bpy.ops.export_scene.gltf.get_rna_type().properties else None,
    )
    print("DONE", os.path.getsize(out), {n: len(o.data.polygons) for n, o in objects.items()})
