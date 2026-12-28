"""Drawn-look renderer: Blender Cycles gives clean picture passes, this file inks and paints them (no AI pictures anywhere).
Colours are display values (0-1 sRGB) all the way through: what you type is what you see."""
import os, math, time, tempfile
import numpy as np, cv2, bpy, OpenEXR
_rng = np.random.default_rng(11)
sstep = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
def nrm(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def newlid(): return tuple(_rng.uniform(.05, .95, 3))

def reset(w=1920, h=1080, spp=8):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; r = s.render
    r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = w, h; r.use_persistent_data = True
    c = s.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = False; c.use_denoising = False
    c.max_bounces = 0; c.diffuse_bounces = 0; c.transparent_max_bounces = 0; c.pixel_filter_type = 'BLACKMAN_HARRIS'; c.filter_width = 1.35
    vl = s.view_layers[0]; vl.use_pass_normal = True; vl.use_pass_position = True; vl.use_pass_z = True
    for n in ('alb', 'lid', 'prp'):
        a = vl.aovs.add(); a.name = n; a.type = 'COLOR'
    im = r.image_settings
    try: im.media_type = 'MULTI_LAYER_IMAGE'
    except Exception: pass
    im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; im.exr_codec = 'NONE'
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Raw' if 'Raw' in [e.identifier for e in s.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
    w_ = bpy.data.worlds.new('w'); s.world = w_; w_.color = (0, 0, 0)
    L = bpy.data.lights.new('key', 'SUN'); L.energy = math.pi; L.angle = 0; o = bpy.data.objects.new('key', L); s.collection.objects.link(o)
    C = bpy.data.cameras.new('cam'); C.clip_start = .05; co = bpy.data.objects.new('cam', C); s.collection.objects.link(co); s.camera = co
    return s
def look(o, eye, to, roll=0.):
    from mathutils import Vector, Matrix
    o.location = Vector(eye); q = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y'); o.rotation_euler = (q.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, 'Z')).to_euler()
def key_dir(d):                                              # direction the light travels
    look(bpy.data.objects['key'], (0, 0, 0), d)

_mats = {}
def mat(image=None):
    k = image or 'attr'
    if k in _mats and _mats[k].name in bpy.data.materials: return _mats[k]
    m = bpy.data.materials.new(k); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new
    out = N('ShaderNodeOutputMaterial'); d = N('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); nt.links.new(d.outputs[0], out.inputs[0])
    for n in ('alb', 'lid', 'prp'):
        a = N('ShaderNodeOutputAOV'); a.aov_name = n
        if n == 'alb' and image:
            t = N('ShaderNodeTexImage'); t.image = bpy.data.images.load(image); t.image.colorspace_settings.name = 'Non-Color'; u = N('ShaderNodeUVMap'); nt.links.new(u.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], a.inputs[0])
        else:
            t = N('ShaderNodeAttribute'); t.attribute_name = n; nt.links.new(t.outputs[0], a.inputs[0])
    _mats[k] = m; return m

def mesh(name, V, F, col, lid=None, prp=(0, 0, 0), smooth=True, image=None, uv=None):
    """col / lid / prp: one value or one per face. prp = (glow, gloss, ink weight)."""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F]); n = len(me.polygons)
    for nm, v in (('alb', col), ('lid', lid or newlid()) if not isinstance(lid, np.ndarray) else ('lid', lid), ('prp', prp)):
        v = np.asarray(v, np.float32); v = np.broadcast_to(v, (n, 3)) if v.ndim == 1 else v
        dom = 'POINT' if len(v) == len(V) and len(V) != n else 'FACE'                       # one value per corner point = smooth across the faces
        a = me.attributes.new(nm, 'FLOAT_COLOR', dom); a.data.foreach_set('color', np.c_[v, np.ones(len(v))].astype(np.float32).ravel())
    me.polygons.foreach_set('use_smooth', np.full(n, smooth) if np.isscalar(smooth) else np.asarray(smooth))
    if uv is not None:
        l = me.uv_layers.new(name='UVMap'); idx = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', idx); l.data.foreach_set('uv', np.asarray(uv, np.float32)[idx].ravel())
    me.materials.append(mat(image)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.update(); return o
def setv(o, V): o.data.vertices.foreach_set('co', np.asarray(V, np.float32).ravel()); o.data.update()

def grid_faces(n, m, closed=True):
    F = []
    for i in range(n - 1):
        for j in range(m if closed else m - 1): k = (j + 1) % m; F.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j))
    return F
def tube(P, ra, rb=None, up=(0, 0, 1), M=20, sq=2.0, closed=False, off=None):
    """rings of a tube along P; ra across, rb along `up`; sq: 1 = diamond, 2 = round, 4 = boxy."""
    P = np.asarray(P, float); n = len(P); ra = np.broadcast_to(np.asarray(ra, float), n); rb = ra if rb is None else np.broadcast_to(np.asarray(rb, float), n)
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0); T = nrm(T); U = np.broadcast_to(np.asarray(up, float), (n, 3))
    S = nrm(np.cross(T, U)); Nn = np.cross(S, T); a = np.linspace(0, 2 * np.pi, M, endpoint=False); e = 2. / sq
    c, s = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** e, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** e
    return (P[:, None] + S[:, None] * (ra[:, None] * c)[..., None] + Nn[:, None] * (rb[:, None] * s)[..., None]).reshape(-1, 3)
def tube_faces(n, M=20, closed=False):
    F = grid_faces(n, M)
    if closed: F += [((n - 1) * M + j, (n - 1) * M + (j + 1) % M, (j + 1) % M, j) for j in range(M)]
    return F

# ---------------------------------------------------------------- render + ink + paint
def passes():
    s = bpy.context.scene; p = tempfile.mktemp(suffix='.exr', dir=os.environ.get('TOON_TMP')); s.render.filepath = p; bpy.ops.render.render(write_still=True)
    f = {}
    for q in OpenEXR.File(p, separate_channels=True).parts: f.update({(k if '.' in k and k.count('.') > 1 else f'{q.name()}.{k}'): v for k, v in q.channels.items()})
    os.remove(p)
    def g(tag, cs):
        ks = {k.split('.')[-1].lower(): k for k in f if '.' + tag.lower() + '.' in '.' + k.lower()}
        if any(c.lower() not in ks for c in cs): raise KeyError(f'{tag} {cs} not in {sorted(f)}')
        return np.dstack([f[ks[c.lower()]].pixels for c in cs]).astype(np.float32)
    out = dict(lit=g('Combined', 'R')[..., 0], alb=g('alb', 'RGB'), lid=g('lid', 'RGB'), prp=g('prp', 'RGB'), n=g('Normal', 'XYZ'), P=g('Position', 'XYZ'), a=g('Combined', 'A')[..., 0])
    return out
def shift(a, dx, dy): return cv2.warpAffine(a, np.float32([[1, 0, dx], [0, 1, dy]]), (a.shape[1], a.shape[0]), flags=cv2.INTER_NEAREST if float(dx).is_integer() and float(dy).is_integer() else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
_NOI = None
def noise(w, h):
    global _NOI
    if _NOI is None:
        r = np.random.default_rng(5); z = sum(cv2.resize(r.random((k, k)).astype(np.float32), (1024, 1024), interpolation=cv2.INTER_CUBIC) * g for k, g in ((9, .5), (28, .3), (90, .2))); _NOI = (z - z.mean()) / z.std()
    return _NOI
def edges(A, r, mode):
    e = 0
    for dx, dy in ((1, 0), (0, 1), (.71, .71), (.71, -.71)):
        a, b = shift(A, dx * r, dy * r), shift(A, -dx * r, -dy * r)
        if mode == 'id': v = np.abs(a - b).max(2)
        elif mode == 'z': v = np.abs(a + b - 2 * A) / np.maximum(A, .1)
        else: v = 1 - (a * b).sum(2)
        e = np.maximum(e, v)
    return e
def paint(p, eye, lamps=(), key=(1.05, 1.0, .93), shade=(.56, .52, .74), rim=None, frame=0, bg=None, inkk=1.0, exposure=1.0):
    H, W = p['lit'].shape; k = H / 1080.
    alb, lid, prp, N, P, a = p['alb'], p['lid'], p['prp'], p['n'], p['P'], p['a']
    eye = np.asarray(eye, np.float32); V = eye - P; z = np.linalg.norm(V, axis=2); z = np.where(a > .5, z, 60); V = V / np.maximum(z, 1e-3)[..., None]
    N = N / np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-3)
    glow, gloss, wt = prp[..., 0:1], prp[..., 1], prp[..., 2]
    soft = cv2.dilate((wt < -.3).astype(np.float32), np.ones((5, 5))); wt = np.where(wt < -.3, .9, wt)       # lashes and hair cards: hardly any ink
    # --- flat light with one soft in-between step
    t = (.86 * sstep(.05, .10, p['lit']) + .14 * sstep(.52, .60, p['lit']))[..., None]
    C = alb * (np.float32(shade) + (np.float32(key) - np.float32(shade)) * t)
    nz = noise(W, H); u = ((P[..., 0] + P[..., 1] * .7) * 190 % 1023).astype(np.float32); v = ((P[..., 2] + P[..., 1] * .4) * 190 % 1023).astype(np.float32)
    C = C * (1 + .022 * cv2.remap(nz, u, v, cv2.INTER_LINEAR) * (1 - wt))[..., None]
    for pos, col, R, g in lamps:
        d = np.float32(pos) - P; dist = np.linalg.norm(d, axis=2); nl = (N * d).sum(2) / np.maximum(dist, 1e-3)
        f = g / (1 + (dist / R) ** 2) * (.35 + .65 * sstep(-.05, .25, nl)); C += alb * np.float32(col) * f[..., None]
    if rim is not None:
        rd, rc, rg = rim; fr = 1 - np.clip((N * V).sum(2), 0, 1); f = sstep(.50, .62, fr) * sstep(.05, .3, (N * nrm(rd).astype(np.float32)).sum(2)) * rg * (.25 + .75 * wt); C += (alb * .5 + .5) * np.float32(rc) * f[..., None]
    kd = -np.array(bpy.data.objects['key'].matrix_world.to_3x3() @ __import__('mathutils').Vector((0, 0, -1)), np.float32)
    h = nrm(V + kd).astype(np.float32); nh = (N * h).sum(2)
    hair = sstep(.47, .51, gloss) * (1 - sstep(.65, .8, gloss)); met = sstep(.8, .95, gloss)
    C += (alb * .75 + .12) * (hair * t[..., 0])[..., None] * .62
    C += (met * (sstep(.965, .975, nh) * .55 + sstep(.70, .74, nh) * (1 - sstep(.80, .84, nh)) * .16))[..., None]
    C = C * (1 - glow) + alb * glow
    if bg is not None: C = C * a[..., None] + bg * (1 - a[..., None])
    # --- ink: heavy round the heroes, thin and coloured in the background
    w1 = cv2.dilate(wt, np.ones((3, 3))); lz = np.minimum(z, 40)
    r1, r2 = .8 * k * inkk, 1.55 * k * inkk
    thin = np.maximum.reduce([sstep(.10, .30, edges(lid, r1, 'id')), sstep(.02, .05, edges(lz, max(1, r1), 'z')), .75 * sstep(.45, .75, edges(N, max(1, r1), 'n')) * (1 - .6 * w1)])
    bold = np.maximum(sstep(.10, .30, edges(lid, r2, 'id')), sstep(.03, .07, edges(lz, r2, 'z'))) * sstep(.35, .7, w1)
    ln = np.maximum(thin * (.55 + .45 * w1), bold)
    ln = ln * sstep(.3, .9, cv2.dilate(a, np.ones((3, 3))))
    ln = ln * (1 - .86 * cv2.GaussianBlur(soft, (0, 0), 1.2))
    st = int(frame) // 3; q = np.random.default_rng(st); jx, jy = [cv2.resize(q.standard_normal((9, 16)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC) * .45 * k for _ in range(2)]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); ln = cv2.remap(ln.astype(np.float32), xx + jx, yy + jy, cv2.INTER_LINEAR)
    base = cv2.erode(np.clip(alb, 0, 1).astype(np.float32), np.ones((3, 3))); ic = base * .20 + np.float32([.035, .02, .06]) * (1 - .4 * w1[..., None])
    C = C * (1 - ln[..., None]) + ic * ln[..., None]
    # --- glow
    g = np.clip(alb * glow * a[..., None], 0, 1); sm = cv2.resize(g, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    lum = sm.mean(2, keepdims=True); sm = sm * sstep(.55, .95, lum); G = cv2.resize(cv2.GaussianBlur(sm, (0, 0), 7 * k) * .34 + cv2.GaussianBlur(sm, (0, 0), 26 * k) * .34, (W, H))
    C = C + G * np.clip(1 - C, 0, 1) ** 1.2
    return C * exposure
def save(C, path):
    cv2.imwrite(path, (np.clip(C, 0, 1)[..., ::-1] * 255 + .5).astype(np.uint8))
