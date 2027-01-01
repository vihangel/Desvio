"""Prepares Linscker Marim's wall pieces, and the figure of "Além das Amarras",
for the museum, from their full models (FBX, 2 million triangles each), which are
not kept here.

Run from the project root, without opening Blender's window:

  NAME=olhar-de-retorno
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    -P tools/reliefs/build.py -- $NAME model.fbx
  node tools/reliefs/lighten.mjs public/art/linscker/$NAME.glb
  node tools/compact.mjs public/art/linscker/$NAME.glb

The names are those in WORKS. This step puts the work in real size, facing the
site's +z, with the origin at the middle of its back, and makes its textures
smaller; the next ones make the mesh lighter. For the figure, seen from all
around, ask lighten.mjs for 120000 triangles, after the name of the file.
"""
import math
import os
import sys
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import sieve

# Height in metres, and whether the model came lying down.
WORKS = {
    "olhar-de-retorno": (0.37, False),
    "anatomicamente-estigmatizada": (0.52, False),
    "todafeitaelaeperfeita": (0.4, True),
    "retificada": (0.33, False),
    "balaio-de-bubu": (0.3, False),
    "alem-das-amarras": (1.74, False),
}
# Seen from all around: its back stays.
STANDING = {"alem-das-amarras"}
# The mask's tulle is pale pink; the model has it off-white, which looks grey
# on the room's pink wall.
TULLE = {"anatomicamente-estigmatizada": (1, 0.92, 0.95)}
NAME, SOURCE = sys.argv[sys.argv.index("--") + 1 :][:2]
HEIGHT, LYING = WORKS[NAME]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "art", "linscker", f"{NAME}.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.fbx(filepath=os.path.abspath(SOURCE))
work = next(o for o in scene.objects if o.type == "MESH")
mesh = work.data
mesh.transform(work.matrix_world)
work.parent = None
work.matrix_world = Matrix()
work.name = mesh.name = NAME


def read(items, field, width=3):
    values = np.empty(len(items) * width, np.float32)
    items.foreach_get(field, values)
    return values.reshape(-1, width)


# What was wrong with the model itself.
paint = sieve.mend(mesh) if NAME == "balaio-de-bubu" else None

# --- standing, in real size --------------------------------------------------
if LYING:
    # The back is the largest flat side that looks down.
    normals, areas = read(mesh.polygons, "normal"), read(mesh.polygons, "area", 1)
    steps, group = np.unique(np.round(normals * 25), axis=0, return_inverse=True)
    size = np.bincount(group.ravel(), areas.ravel()) * (steps[:, 2] < 0)
    flat = group.ravel() == size.argmax()
    back = (normals[flat] * areas[flat]).sum(0)
    lean = -math.atan2(back[2], back[1])
    mesh.transform(Matrix.Rotation(lean, 4, "X"))
    print("raised by", round(math.degrees(lean), 2), "degrees")
points = read(mesh.vertices, "co")
low, high = points.min(0), points.max(0)
# The work looks at Blender's -y, which the exporter turns into the site's +z.
middle = Vector((float(low[0] + high[0]) / 2, float(high[1]), float(low[2] + high[2]) / 2))
mesh.transform(Matrix.Scale(HEIGHT / float(high[2] - low[2]), 4) @ Matrix.Translation(-middle))

# What looks at the wall of the others is never seen.
bpy.context.view_layer.objects.active = work
bpy.ops.mesh.customdata_custom_splitnormals_clear()
editing = bmesh.new()
editing.from_mesh(mesh)
if NAME not in STANDING:
    bmesh.ops.delete(editing, geom=[f for f in editing.faces if f.normal.y > 0.75], context="FACES")
editing.to_mesh(mesh)
editing.free()

# --- textures ----------------------------------------------------------------
folder = tempfile.mkdtemp()
FINE = 2048 if NAME in STANDING else 1024
material = mesh.materials[0]
material.name = NAME
material.use_backface_culling = True
bsdf = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
# The site has nothing for metal to reflect: it would be black.
for link in list(bsdf.inputs["Metallic"].links):
    material.node_tree.links.remove(link)
bsdf.inputs["Metallic"].default_value = 0


def picture(name):
    """The node with a texture, and its pixels."""
    node = bsdf.inputs[name].links[0].from_node
    if node.type == "NORMAL_MAP":
        node = node.inputs["Color"].links[0].from_node
    width, height = node.image.size
    pixels = np.empty(width * height * 4, np.float32)
    node.image.pixels.foreach_get(pixels)
    return node, pixels.reshape(height, width, 4)


for name, size in (("Base Color", FINE), ("Normal", 1024), ("Roughness", 512)):
    node, pixels = picture(name)
    if name == "Base Color" and NAME in TULLE:
        # Pale like the white threads, but the only thing both pale and matt.
        lightest, darkest = pixels[..., :3].max(2), pixels[..., :3].min(2)
        matt = picture("Roughness")[1][..., 0] > 0.7
        tulle = matt & (darkest > 0.6) & (lightest - darkest < 0.2)
        pixels[tulle, :3] *= TULLE[NAME]
        print("tulle:", round(tulle.mean() * 100), "% of the colours")
    if paint:
        pixels = paint(name, pixels)
    times = len(pixels) // size
    small = bpy.data.images.new(f"{NAME}-{name.split()[0].lower()}", size, size)
    small.colorspace_settings.name = node.image.colorspace_settings.name
    small.pixels.foreach_set(pixels.reshape(size, times, size, times, 4).mean((1, 3)).ravel())
    small.filepath_raw = os.path.join(folder, f"{small.name}.png")
    small.file_format = "PNG"
    small.save()
    node.image = small

# --- file --------------------------------------------------------------------
for other in [o for o in bpy.data.objects if o is not work]:
    bpy.data.objects.remove(other)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_image_format="WEBP",
    export_image_quality=78,
    export_normals=False,
    export_animations=False,
    export_extras=False,
)
print(OUT, os.path.getsize(OUT), "bytes")
