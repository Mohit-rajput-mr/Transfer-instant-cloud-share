"""Normal people for the drawn look: real-proportioned rigged humans (Microsoft Rocketbox, MIT, media/kit/models/rb-*), repainted flat and inked by toon.py.
All movement and acting is code: motion clips, IK, blinks, brows, lip shapes."""
import os, tempfile
from toon import *
from mathutils import Matrix, Quaternion, Euler, Vector as V
KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit', 'models'); CLIPS = {}
def painted(path, sat=1.12, gain=1.0):
    """photo texture -> flat painted colour areas (small detail and photo noise removed, shapes kept)"""
    a = cv2.imread(path, cv2.IMREAD_UNCHANGED); al = a[..., 3] if a.ndim == 3 and a.shape[2] == 4 else None; a = a[..., :3]
    b = a
    for _ in range(3): b = cv2.bilateralFilter(b, 9, 34, 9)
    b = cv2.edgePreservingFilter(b, flags=1, sigma_s=22, sigma_r=.28)
    L = cv2.cvtColor(np.float32(b) / 255, cv2.COLOR_BGR2HSV); L[..., 1] = np.clip(L[..., 1] * sat, 0, 1); L[..., 2] = np.clip(L[..., 2] * gain, 0, 1) ** .88; b = cv2.cvtColor(L, cv2.COLOR_HSV2BGR) * 255
    b = np.clip(b, 0, 255).astype(np.uint8); b = b if al is None else np.dstack([b, al]); d = os.environ.get('TOON_TMP', tempfile.gettempdir()); p = os.path.join(d, 'paint_' + os.path.basename(path).rsplit('.', 1)[0] + '.png'); cv2.imwrite(p, b); return p
def skin_mat(name, img, lid, cut=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    o = N('ShaderNodeOutputMaterial'); d = N('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); t = N('ShaderNodeTexImage'); t.image = bpy.data.images.load(img); t.image.colorspace_settings.name = 'Non-Color'; t.image.alpha_mode = 'CHANNEL_PACKED'
    if cut:
        mx = N('ShaderNodeMixShader'); tr = N('ShaderNodeBsdfTransparent'); g = N('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .45; L(t.outputs[1], g.inputs[0]); L(g.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(d.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
    else: L(d.outputs[0], o.inputs[0])
    for n, v in (('alb', None), ('lid', lid), ('prp', (0, 0, -1 if cut else .9))):
        a = N('ShaderNodeOutputAOV'); a.aov_name = n
        if v is None: L(t.outputs[0], a.inputs[0])
        else: a.inputs[0].default_value = (*v, 1)
    return m
def fcurves_of(a):
    try: return list(a.fcurves)
    except Exception: return [f for l in a.layers for s in l.strips for b in s.channelbags for f in b.fcurves]
class Person:
    def __init__(s, key, loc=(0, 0, 0), rz=0.):
        d = os.path.join(KIT, key); fs = sorted(os.listdir(d)); fbx = next(f for f in fs if f.endswith('.fbx')); old = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=os.path.join(d, fbx), automatic_bone_orientation=False); new = set(bpy.data.objects) - old
        s.arm = next(o for o in new if o.type == 'ARMATURE'); s.body = max((o for o in new if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
        for o in list(new):
            if o not in (s.arm, s.body): bpy.data.objects.remove(o, do_unlink=True)
        for o in (s.arm, s.body):
            if o.animation_data: o.animation_data_clear()
        if s.body.data.shape_keys and s.body.data.shape_keys.animation_data: s.body.data.shape_keys.animation_data_clear()
        f = lambda k: next((os.path.join(d, x) for x in fs if k in x and '_color' in x), None)
        hl = newlid()
        for i, m in enumerate(s.body.data.materials):
            n = m.name.lower(); k = 'opacity' if 'opacity' in n or 'hair' in n else 'head' if 'head' in n else 'body'; s.body.data.materials[i] = skin_mat(key + k, painted(f(k)), hl if k != 'body' else newlid(), k == 'opacity')
        s.arm.hide_render = True; s.loc, s.rz = V(loc), rz; md = s.body.modifiers.new('sub', 'SUBSURF'); md.levels = md.render_levels = 1; s.K = {k.name: k for k in s.body.data.shape_keys.key_blocks}; s.base = {b.name: b.matrix_local.to_quaternion() for b in s.arm.data.bones}; s.stand()
    def face(s, **k):
        for n, b in s.K.items():
            if n != 'Basis' and b.value: b.value = 0
        for n, v in k.items():
            for q, b in s.K.items():
                if q.startswith(n + '_') or q == n: b.value = float(np.clip(v, 0, 1)); break
    def head(s, b): return s.arm.matrix_world @ s.arm.pose.bones[b].head
    def stand(s):
        a = s.arm; a.rotation_mode = 'XYZ'; a.rotation_euler = Euler((0, 0, np.radians(s.rz) - np.pi / 2)); a.location = s.loc; bpy.context.view_layer.update(); h = s.head('Bip01 Pelvis'); a.location.x += s.loc.x - h.x; a.location.y += s.loc.y - h.y; a.location.z += s.loc.z + .02 - min(s.head('Bip01 L Toe0').z, s.head('Bip01 R Toe0').z); bpy.context.view_layer.update()
    def clip(s, nm, fr):
        """pose from a motion clip (same skeleton), at frame fr, there and back"""
        if nm not in CLIPS:
            old, oa = set(bpy.data.objects), set(bpy.data.actions); bpy.ops.import_scene.fbx(filepath=os.path.join(KIT, 'anim', 'rocketbox', nm + '.max.fbx'), automatic_bone_orientation=False); new = set(bpy.data.objects) - old
            act = max((x for x in bpy.data.actions if x not in oa), key=lambda x: sum(c.data_path.startswith('pose.bones') for c in fcurves_of(x))); rig = next(o for o in new if o.type == 'ARMATURE'); rest = {b.name: (b.matrix_local.to_quaternion(), b.parent.name if b.parent else None) for b in rig.data.bones}
            for o in new: bpy.data.objects.remove(o, do_unlink=True)
            act.use_fake_user = True; fc = fcurves_of(act); x = [k.co.x for c in fc for k in c.keyframe_points]; CLIPS[nm] = (fc, rest, min(x), max(x))
        fc, rest, a, b = CLIPS[nm]; n = max(1., b - a); fr = fr % (2 * n); fr = a + (2 * n - fr if fr > n else fr); Q = {}
        for c in fc:
            if c.data_path.startswith('pose.bones["'):
                bn, pr = c.data_path.split('"')[1], c.data_path.rsplit('.', 1)[-1]
                if pr == 'rotation_quaternion': Q.setdefault(bn, [1., 0., 0., 0.])[c.array_index] = c.evaluate(fr)
                elif pr == 'rotation_euler': Q.setdefault(bn + '#', [0., 0., 0.])[c.array_index] = c.evaluate(fr)
        bq = lambda n: Quaternion(Q[n]).normalized() if n in Q else Euler(Q[n + '#']).to_quaternion() if n + '#' in Q else Quaternion(); sp, tp = {}, {}
        def src(n):
            if n not in sp: rq, p = rest[n]; sp[n] = src(p) @ (rest[p][0].inverted() @ rq) @ bq(n) if p and p in rest else rq @ bq(n)
            return sp[n]
        for pb in s.arm.pose.bones:
            n, rt, p = pb.name, s.base[pb.name], pb.parent; tp[n] = src(n) if n in rest else (tp[p.name] @ s.base[p.name].inverted() @ rt if p else rt)
            pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = rt.inverted() @ s.base[p.name] @ tp[p.name].inverted() @ tp[n] if p else rt.inverted() @ tp[n]
        bpy.context.view_layer.update(); s.stand()
