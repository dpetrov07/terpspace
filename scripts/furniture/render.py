"""Render a GLB in isolation with headless Blender, using CPU Cycles."""
from pathlib import Path
import sys

import bpy
from mathutils import Vector

def render(path, target, size, angle, scale=None, fitted=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path.resolve()))
    scene = bpy.context.scene
    if scale:
        x, y, z = scale
        for obj in scene.objects:
            if obj.type == 'MESH':
                obj.scale = (x, z, y)
        bpy.context.view_layer.update()
    points = [obj.matrix_world @ Vector(v) for obj in scene.objects if obj.type == 'MESH' for v in obj.bound_box]
    center = Vector((0, 0, max(p.z for p in points) / 2))
    bpy.ops.object.camera_add(location=center + Vector((angle, -1, .4)) * 5)
    cam = scene.camera = bpy.context.object
    cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.type = 'ORTHO'
    inverse = cam.rotation_euler.to_matrix().transposed()
    projected = [inverse @ (p - center) for p in points]
    cam.data.ortho_scale = 2.12 * max(max(abs(p.x), abs(p.y)) for p in projected)
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.color = (.55, .55, .55)
    for offset, energy in [((-2, -3, 4), 360), ((2, 1, 2), 160)]:
        bpy.ops.object.light_add(type='AREA', location=center + Vector(offset))
        light = bpy.context.object
        light.rotation_euler = (center - light.location).to_track_quat('-Z', 'Y').to_euler()
        light.data.energy = energy
        light.data.size = 3
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 128 if fitted else 8
    if fitted:
        # Transparent plastic needs more paths for clean alpha edges.
        scene.cycles.adaptive_threshold = .015
        scene.view_settings.view_transform = 'Standard'
        scene.view_settings.exposure = -.55
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.filepath = str(target.resolve())
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    args = sys.argv[1:]
    fitted = args[-1] == '--fitted'
    if fitted:
        args.pop()
    render(Path(args[0]), Path(args[1]), int(args[2]), float(args[3]), list(map(float, args[4:])), fitted)
