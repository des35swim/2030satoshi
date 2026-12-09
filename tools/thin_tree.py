# Blender headless: thin a very dense scanned tree by keeping a share of its leaf islands.
# blender -b -P tools/thin_tree.py -- <in.gltf> <out.glb> <keep_probability_per_vertex>
import bpy, sys, random
argv = sys.argv[sys.argv.index('--') + 1:]
src, dst, pv = argv[0], argv[1], float(argv[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
random.seed(7)
for ob in [o for o in bpy.data.objects if o.type == 'MESH']:
    n = len(ob.data.polygons)
    print('object', ob.name, n, 'faces')
    if n < 150000:
        continue
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_mode(type='VERT')
    bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.mesh.select_random(ratio=pv, seed=7)
    bpy.ops.mesh.select_linked()
    bpy.ops.mesh.select_all(action='INVERT')
    bpy.ops.mesh.delete(type='VERT')
    bpy.ops.object.mode_set(mode='OBJECT')
    print('  ->', len(ob.data.polygons), 'faces')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_apply=True)
print('wrote', dst)
