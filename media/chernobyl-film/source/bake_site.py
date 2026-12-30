# Makes sculpt/site_*.npz from the licensed plant model (CC BY 4.0, "Chernobyl Nuclear Power Plant Detailed" by ml64, see models.json):
# the satellite ground and the hidden turbine parts are left out; block 4 also gets its broken version. Run here only (needs assets/glb/npp.glb).
import bpy, sys, numpy as np
from mathutils import Matrix
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath="assets/glb/npp.glb"); bpy.context.view_layer.update()
SKIP = ("PaintGreen", "ChNPP", "Zircon", "Nickel"); T, M, names = [], [], []
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    if any(k in o.name for k in SKIP): continue
    me = o.data; me.transform(Matrix.Scale(.01, 4) @ Matrix.Translation((40200, 51500, 13800)) @ o.matrix_world); me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); n = me.materials[0].name; n = n.split(".")[0]
    if n not in names: names.append(n)
    T.append(v.reshape(-1, 3)[t].reshape(-1, 3, 3)); M.append(np.full(len(T[-1]), names.index(n), np.int8))
T = np.concatenate(T); M = np.concatenate(M); print(len(T), names)
if "map" in sys.argv:
    c = T.mean(1); mx = T.max(1); g = {}
    for y0 in range(96, -100, -12): print("%4d" % y0, " ".join("%3d" % (lambda k: mx[k, 2].max() if k.any() else 0)((T[:, :, 0].min(1) < x0 + 12) & (T[:, :, 0].max(1) > x0) & (T[:, :, 1].min(1) < y0) & (T[:, :, 1].max(1) > y0 - 12)) for x0 in range(-402, -120, 12)))
    print("     ", " ".join("%3d" % -x for x in range(-402, -120, 12)))
from bake_foot import noise, ell, smin                      # (importing it does not sculpt anything)
def blast(p):
    """< 0 inside the hole that the explosion tore (metres)."""
    p = [p[..., i] for i in range(3)]; d = smin(ell(p, (-285, 6, 68), (25, 21, 30)), ell(p, (-292, 40, 60), (17, 24, 22)), 6); d = np.minimum(d, ell(p, (-284, -62, 35), (15, 11, 9))); d = np.minimum(d, ell(p, (-270, -38, 48), (9, 9, 8))); return d + 3.4 * noise(p, .16, 41) + 1.7 * noise(p, .5, 42) + .7 * noise(p, 1.5, 43)
def bx(x0, x1, y0, y1, z0, z1): v = np.array([(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], np.float32); q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; return np.array([t for a, b, c, d in q for t in (v[[a, b, c]], v[[a, c, d]])])
def cutup(T, M, L, near=7.0):
    """Splits triangles that touch the hole's edge until they are smaller than L."""
    done = []
    for _ in range(9):
        e = np.linalg.norm(T - np.roll(T, 1, 1), axis=2).max(1); c = T.mean(1); go = (e > L) & (lambda q: (q < near + e * .6) & (q > -1.0 - e * .6))(blast(c))
        if not go.any(): break
        done.append((T[~go], M[~go])); a, b, c = T[go][:, 0], T[go][:, 1], T[go][:, 2]; ab, bc, ca = (a + b) / 2, (b + c) / 2, (c + a) / 2; T = np.concatenate([np.stack(k, 1) for k in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca))]); M = np.tile(M[go], 4)
    done.append((T, M)); return np.concatenate([d[0] for d in done]), np.concatenate([d[1] for d in done])
def out(name, T, M):
    v = np.round(T.reshape(-1, 3) * 50).astype(np.int32); u, i = np.unique(v, axis=0, return_inverse=True); f = i.reshape(-1, 3).astype(np.int32); ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); np.savez_compressed(f"sculpt/{name}.npz", v=u.astype(np.int16), f=f[ok], m=M[ok], names=np.array(names)); print(name, len(u), int(ok.sum()))
if "map" not in sys.argv:
    n = names.index("Concrete-Light"); names.append("BrokenConcrete"); nb = len(names) - 1; g0 = names.index("LS-Ground"); k = M != g0; T, M = T[k], M[k]; X = T[:, :, 0]; Y = T[:, :, 1]; R = (X.min(1) > -331) & (X.max(1) < -238) | ((X.max(1) > -326) & (X.min(1) < -245) & (blast(T.mean(1)) < 60))
    out("site_base", T[~R], M[~R]); out("site_u4", T[R], M[R]); I = []
    for z in (9, 14, 20, 27, 35.5, 47, 57): I.append(bx(-305, -259, -11, 58, z - .7, z)); I.append(bx(-305, -259, -48, -12, min(z, 40) - .6, min(z, 40)))
    for x in np.arange(-303, -259, 6.2): I += [bx(x - .4, x + .4, y - .4, y + .4, 0, 57 if y > 24 or y < -12 else 70) for y in (-46, -36, -24, -11, -3.5, 14, 23, 34, 46, 57)] + [bx(x - .3, x + .3, -11, 23, z - 1.3, z) for z in (57, 70)]
    I += [bx(-305, -259, y - .3, y + .3, 0, 57) for y in (24, 41)] + [bx(x - .3, x + .3, -11, 58, 0, 57) for x in (-298, -272, -266)]
    q = [(-296.8, -273.2, -4.8, -4), (-296.8, -273.2, 16, 16.8), (-296.8, -296, -4, 16), (-274, -273.2, -4, 16)]; I += [bx(a, b, c, d, 9, 35.5) for a, b, c, d in q]
    I = np.concatenate(I); Ti = np.concatenate([T[R], I]); Mi = np.concatenate([M[R], np.full(len(I), nb, np.int8)]); Ti, Mi = cutup(Ti, Mi, 1.1, 2.0); c = Ti.mean(1); k = blast(c) > 0; sh = (abs(c[:, 0] + 285) < 10.8) & (abs(c[:, 1] - 6) < 10) & (Mi == nb) & (c[:, 2] > 9.5); k &= ~sh; Ti, Mi = Ti[k], Mi[k]
    d = blast(Ti.mean(1)); b = (d < 7) & (Mi == nb); w = np.clip((7 - d) / 7, 0, 1) ** 2      # slabs hang down near the hole
    v = Ti.copy(); vv = v.reshape(-1, 3); dv = blast(vv); s = np.clip((6 - dv) / 6, 0, 1) ** 2; q = [vv[:, 0] * 1, vv[:, 1] * 1, vv[:, 2] * 0]; vv[:, 2] -= s * (1.4 + 1.6 * noise(q, .12, 44)); vv[:, 0] += s * .8 * noise([vv[:, 0] * 0, vv[:, 1], vv[:, 2]], .3, 45); vv[:, 1] += s * .8 * noise([vv[:, 0], vv[:, 1] * 0, vv[:, 2]], .3, 46); out("site_u4x", v, Mi)
