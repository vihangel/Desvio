"""Pictures of the 3D works, for the collection page and for while the model
loads: public/art/**/work.glb gets a work.webp beside it.

Run from the project root, without opening Blender's window. Without names, it
makes the picture of every model but "Aquendada", whose photograph is there:

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
    -P tools/posters.py -- public/art/linscker/retificada.glb

The camera is where src/gallery/ModelViewer.tsx starts, so that the model takes
the place of its picture without a jump.
"""
import glob
import math
import os
import sys

import bpy
from mathutils import Vector

FOV, AROUND, DOWN = 35, 0.35, 1.45
names = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []

for path in names or sorted(
    p for p in glob.glob("public/art/**/*.glb", recursive=True) if not p.endswith((".leve.glb", "aquendada.glb"))
):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    bpy.context.view_layer.update()
    corners = [
        o.matrix_world @ Vector(corner)
        for o in scene.objects if o.type == "MESH" for corner in o.bound_box
    ]
    low = Vector(map(min, zip(*corners)))
    high = Vector(map(max, zip(*corners)))
    size = max(high - low) / 1.5

    def at(x, y, z):
        """A place of the site, where the model is 1.5 m long and y is up."""
        return Vector((x, -z, y)) * size

    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    camera.data.angle = math.radians(FOV)
    camera.data.clip_start, camera.data.clip_end = 0.01 * size, 100 * size
    away = 0.84 / math.tan(math.radians(FOV / 2))
    seen = away * at(
        math.sin(DOWN) * math.sin(AROUND), math.cos(DOWN), math.sin(DOWN) * math.cos(AROUND)
    )
    camera.location = (low + high) / 2 + seen
    camera.rotation_euler = seen.to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera
    for place, energy in ((at(2, 3, 4), 2.2), (at(-3, 1, -4), 0.8)):
        light = bpy.data.objects.new("light", bpy.data.lights.new("light", "SUN"))
        light.data.energy, light.data.angle = energy, 0.3
        light.rotation_euler = place.to_track_quat("Z", "Y").to_euler()
        scene.collection.objects.link(light)
    world = scene.world = bpy.data.worlds.new("world")
    world.use_nodes = True
    background = world.node_tree.nodes["Background"]
    background.inputs["Color"].default_value = (1, 1, 1, 1)
    background.inputs["Strength"].default_value = 0.65

    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = 720
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 82
    scene.render.filepath = os.path.abspath(path)[: -len(".glb")] + ".webp"
    bpy.ops.render.render(write_still=True)
    print(scene.render.filepath, os.path.getsize(scene.render.filepath), "bytes")
