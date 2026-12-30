# Lighter copies of three licensed models (credits in models.json) for the farm: sculpt/<name>.glb.   bpy python bake_models.py cart zenit mi6
import bpy, sys, os, math
from mathutils import Matrix, Vector as V
def load(k, keep=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f"assets/glb/{k}.glb"); bpy.context.view_layer.update(); O = [o for o in bpy.data.objects if o.type == "MESH" and (keep is None or keep(o, [o.matrix_world @ V(c) for c in o.bound_box]))]
    for o in O: q = o.matrix_world.copy(); o.parent = None; o.data = o.data.copy(); o.data.transform(q); o.matrix_world = Matrix()
    for o in [o for o in bpy.data.objects if o not in O]: bpy.data.objects.remove(o, do_unlink=True)
    return O
def join(O, name):
    bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in O]; bpy.context.view_layer.objects.active = O[0]
    if len(O) > 1: bpy.ops.object.join()
    r = bpy.context.view_layer.objects.active; r.name = name; return r
def dec(o, k):
    bpy.context.view_layer.objects.active = o; m = o.modifiers.new("d", "DECIMATE"); m.ratio = k; bpy.ops.object.modifier_apply(modifier="d")
def place(R, scale, c, base): 
    for o in R: o.data.transform(Matrix.Scale(scale, 4) @ Matrix.Translation((-c[0], -c[1], -base)))
def box(R): P = [v.co for o in R for v in o.data.vertices]; return [min(p[i] for p in P) for i in range(3)], [max(p[i] for p in P) for i in range(3)]
def out(k): bpy.ops.object.select_all(action="SELECT"); bpy.ops.export_scene.gltf(filepath=f"sculpt/{k}.glb", export_format="GLB", export_image_format="JPEG", export_jpeg_quality=82); print(k, os.path.getsize(f"sculpt/{k}.glb") // 1024, "KB", [(o.name, len(o.data.polygons)) for o in bpy.data.objects if o.type == "MESH"], [[round(x, 2) for x in q] for q in box([o for o in bpy.data.objects if o.type == "MESH"])], flush=True)
for k in sys.argv[1:]:
    if k == "cart": r = join(load(k), "cart"); dec(r, .075); lo, hi = box([r]); place([r], 1, [(a + b) / 2 for a, b in zip(lo, hi)], lo[2])
    if k == "zenit": r = join(load(k), "zenit"); dec(r, .15); lo, hi = box([r]); place([r], .01, [(a + b) / 2 for a, b in zip(lo, hi)], lo[2])
    if k == "mi6":
        O = load(k); B = [o for o in O if any(o.name.startswith(f"Obj_{n}-") for n in (315, 286, 313, 309, 311))]; c = [sum(sum(v.co[i] for v in o.data.vertices) / len(o.data.vertices) for o in B) / len(B) for i in range(3)]; print("hub", c, "blades", len(B)); F = join([o for o in O if o not in B], "mi6"); R = join(B, "rotor"); R.data.transform(Matrix.Translation(V((-c[0], -c[1], 0)))); F.data.transform(Matrix.Translation(V((-c[0], -c[1], 0))))
    for im in bpy.data.images:
        if max(im.size) > 1024: im.scale(1024, 1024)
    out(k)
