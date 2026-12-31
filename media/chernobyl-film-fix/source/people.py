# People (Microsoft Rocketbox, MIT) and their poses.
from core import *
from core import _img
H = {}
def tick(): bpy.context.view_layer.update()
def avatar(key, name, cl, loc, rz, tint=None):
    d = A("rb", key); fbx = [f for f in os.listdir(d) if f.endswith(".fbx")][0]; before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.join(d, fbx), automatic_bone_orientation=False); new = set(bpy.data.objects) - before
    arm = [o for o in new if o.type == "ARMATURE"][0]; body = max([o for o in new if o.type == "MESH"], key=lambda o: len(o.data.polygons))
    for o in list(new):
        if o is not arm and o is not body: bpy.data.objects.remove(o, do_unlink=True)
    arm.name, body.name = name, name + "_mesh"
    for b_ in arm.data.bones:            # the children's skeletons are numbered 02
        if b_.name.startswith("Bip02"): b_.name = "Bip01" + b_.name[5:]
    for g_ in body.vertex_groups:
        if g_.name.startswith("Bip02"): g_.name = "Bip01" + g_.name[5:]
    if arm.animation_data and arm.animation_data.action: own = arm.animation_data.action; arm.animation_data.action = None; bpy.data.actions.remove(own)
    fs = os.listdir(d); f = lambda *k: next((os.path.join(d, x) for x in fs if all(q in x for q in k)), None)
    for i, ms in enumerate(body.data.materials):
        n = ms.name.lower()
        if "opacity" in n or "hair" in n:
            c = f("glasses_opacity") if "glass" in n else f("_opacity_color") if not f("glasses_opacity") else next(os.path.join(d, x) for x in fs if "opacity_color" in x and "glasses" not in x)
            if "glass" in n: m = bpy.data.materials.new(name + "_nogl"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.0; body.data.materials[i] = m; continue
            m = bpy.data.materials.new(name + "_op"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N["Principled BSDF"]; t = N.new("ShaderNodeTexImage"); t.image = _img(c); L.new(t.outputs["Color"], b.inputs["Base Color"]); L.new(t.outputs["Alpha"], b.inputs["Alpha"]); b.inputs["Roughness"].default_value = 0.5
        elif "head" in n: m = tex_mat(name + "_head", f("head_color"), f("head_normal"), 0.5, 0.08)
        else: m = tex_mat(name + "_body", f("body_color"), f("body_normal"), 0.75)
        body.data.materials[i] = m
    move_to(arm, cl); move_to(body, cl); arm.hide_render = True
    P = dict(arm=arm, body=body, loc=V(loc), rz=rz); H[name] = P; arm.rotation_euler = Euler((0, 0, math.radians(rz) - math.pi / 2)); arm.location = P["loc"]; tick(); stand(P); return P
def stand(P, loc=None, rz=None, sit=None):
    a = P["arm"]
    if loc is not None: P["loc"] = V(loc)
    if rz is not None: P["rz"] = rz
    a.rotation_mode = "XYZ"; a.rotation_euler = Euler((0, 0, math.radians(P["rz"]) - math.pi / 2)); a.location = P["loc"]; tick()
    hip = bone_head(a, "Bip01 Pelvis"); a.location.x += P["loc"].x - hip.x; a.location.y += P["loc"].y - hip.y
    if sit is None: a.location.z += P["loc"].z + 0.02 - min(bone_head(a, b).z for b in ("Bip01 L Toe0", "Bip01 R Toe0"))
    else: a.location.z += P["loc"].z + sit - hip.z
    tick()
def act(P, clip, t, speed=1.0, off=0.0, loc=None, rz=None, sit=None):
    load_clip(clip); a, b = CLIPS[clip + "_len"]; n = max(1.0, b - a); f = (t * 30 * speed + off) % (2 * n)
    if f > n: f = 2 * n - f
    eval_action(P["arm"], clip, a + f); stand(P, loc, rz, sit)
def turn_head(P, g, k=1.0, lim=65):
    a = P["arm"]; hb = bone_head(a, "Bip01 Head"); d = (V(g) - hb); yaw = math.degrees(math.atan2(d.x, -d.y)) - P["rz"]; yaw = (yaw + 180) % 360 - 180; yaw = clamp(yaw, -lim, lim) * k; pit = clamp(math.degrees(math.atan2(d.z, math.hypot(d.x, d.y))), -30, 25) * k
    fw = Matrix.Rotation(math.radians(P["rz"] + yaw), 3, "Z") @ V((0, -1, 0)); side = fw.cross(V((0, 0, 1)))
    rot_about(a, "Bip01 Neck", Matrix.Rotation(math.radians(yaw) * 0.45, 3, "Z"), bone_head(a, "Bip01 Neck")); rot_about(a, "Bip01 Head", Matrix.Rotation(math.radians(pit), 3, side) @ Matrix.Rotation(math.radians(yaw) * 0.55, 3, "Z"), bone_head(a, "Bip01 Head"))
def hold(P, side, G, pole=None): reach(P["arm"], side, V(G), V(pole or ((0.5 if side == "L" else -0.5), 0.2, -0.8)))
def grip(P, side, a=0.9):
    for i in (1, 2, 3, 4):
        for j in ("", "1", "2"): curl(P["arm"], f"Bip01 {side} Finger{i}{j}", a * (0.7 if j == "" else 1.0))
