# Data for the "what is a roentgen" shots -> sculpt/: a long strand from the real atoms of DNA (PDB 1BNA, CC0), spongy bone with room
# for the cells, and a chest X-ray worked out from the real skeleton (how much bone and body every ray meets).  /tmp/cb/bin/python bake_dose.py
import numpy as np, sys
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes
def dna(turns=7):
    A = [(l[21], int(l[22:26]), l[12:16].strip(), l[76:78].strip(), [float(l[30 + 8 * i:38 + 8 * i]) for i in range(3)]) for l in open("data/1BNA.pdb") if l.startswith("ATOM")]
    P = {(c, r, n): np.array(p) for c, r, n, e, p in A}; bb = ("P", "O5'", "C5'", "C4'", "C3'", "O3'", "C1'"); a, b = [], []
    for r in range(3, 11):
        for n in bb: a += [P["A", r, n], P["B", 25 - r, n]]; b += [P["A", r + 1, n], P["B", 25 - r - 1, n]] if 0 else [P["A", r + 1, n], P["B", 25 - (r + 1), n]]
    a, b = np.array(a), np.array(b); ca, cb = a.mean(0), b.mean(0); U, _, Vt = np.linalg.svd((a - ca).T @ (b - cb)); R = (Vt.T * [1, 1, np.sign(np.linalg.det(Vt.T @ U.T))]) @ U.T; t = cb - R @ ca
    ang = np.arccos((np.trace(R) - 1) / 2); ax = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) / (2 * np.sin(ang)); rise = ax @ t; print("step: turn %.1f deg, rise %.2f A, fit %.2f A" % (np.degrees(ang), rise, np.sqrt((((a @ R.T + t) - b) ** 2).sum(1).mean())))
    per = t - rise * ax; c0 = np.linalg.lstsq(np.eye(3) - R, per, rcond=None)[0]      # a point on the helix axis
    ex = ax; ey = np.cross(ex, [0, 0, 1.]); ey /= np.linalg.norm(ey); ez = np.cross(ex, ey); M = np.stack([ex, ey, ez]); unit = [(c, r if c == "A" else 25 - r, n, e, M @ (np.array(p) - c0)) for c, r, n, e, p in A if 2 <= (r if c == "A" else 25 - r) <= 11]
    out = []
    for k in range(-turns * 5, turns * 5, 10):
        q = k * ang; Rk = np.array([[1, 0, 0], [0, np.cos(q), -np.sin(q)], [0, np.sin(q), np.cos(q)]])
        for c, r, n, e, p in unit: v = Rk @ p; v[0] += rise * k; out.append((*v, {"P": 1.8, "O": 1.52, "N": 1.55, "C": 1.7}[e], (0 if e == "P" else 1 if "'" in n or n.startswith("OP") else 3) + (0 if "'" in n or e == "P" or n.startswith("OP") else 0) + (1 if ("'" in n or n.startswith("OP")) and c == "B" else 0), r + k, 0 if c == "A" else 1))
    o = np.array(out, np.float32); o[:, 0] -= o[:, 0].mean(); np.savez_compressed("sculpt/dna.npz", a=o); print("dna", o.shape, o[:, :3].min(0), o[:, :3].max(0), "radius", np.hypot(o[:, 1], o[:, 2]).max())
def bone(n=150):
    r = np.random.default_rng(4); w = [gaussian_filter(r.standard_normal((n,) * 3), s, mode="wrap") for s in (9, 3)]; f = w[0] / w[0].std(); g = np.abs(f + .18 * w[1] / w[1].std()) ; f2 = gaussian_filter(r.standard_normal((n,) * 3), 9, mode="wrap"); h = np.abs(f2 / f2.std()); d = gaussian_filter(np.hypot(g, h) * 1.0, 1.0)      # plates and rods where two random sheets meet, as in real spongy bone
    v, F, _, _ = marching_cubes(np.pad(-d, 1, constant_values=-9), -.55); s = 10.0 / n; v = (v - n / 2) * s; np.savez_compressed("sculpt/spongy.npz", v=(v * 1000).astype(np.float32), f=F[:, ::-1].astype(np.int32)); print("spongy", len(v), len(F))
    P = r.uniform(-4.8, 4.8, (60000, 3)); ix = ((P / s) + n / 2).astype(int).clip(0, n - 1); k = d[ix[:, 0], ix[:, 1], ix[:, 2]]; ok = P[k > .95]; keep = []; big = []
    for p in ok:
        rad = .42 if len(big) < 34 else .20; Q = big if rad > .3 else keep
        if all(((p - q) ** 2).sum() > (.42 + rad + .02) ** 2 * (1 if rad < .3 else 2.5) for q in big) and (rad > .3 or all(((p - q) ** 2).sum() > .36 ** 2 for q in keep[-900:])): Q.append(p)
        if len(keep) >= 900: break
    np.savez_compressed("sculpt/cells.npz", big=np.array(big, np.float32), red=np.array(keep, np.float32)); print("cells", len(big), len(keep))
def thick(name, box, px, outer=False):
    """How many mm of it a ray from the front goes through, exactly, for every pixel (sum of signed depths over the surface; outer = front to back)."""
    z = np.load(f"sculpt/body_{name}.npz"); v, f = z["v"].astype(np.float64), z["f"]; W, H = int((box[1] - box[0]) / px), int((box[3] - box[2]) / px); P = np.stack([(v[:, 0] - box[0]) / px - .5, (box[3] - v[:, 2]) / px - .5, v[:, 1]], 1); A, B, C = P[f[:, 0]], P[f[:, 1]], P[f[:, 2]]
    lo = np.ceil(np.minimum(np.minimum(A, B), C)[:, :2]).astype(int); hi = np.floor(np.maximum(np.maximum(A, B), C)[:, :2]).astype(int); n = hi - lo + 1; D = (B[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (C[:, 0] - A[:, 0]) * (B[:, 1] - A[:, 1]); ok = (n > 0).all(1) & (np.abs(D) > 1e-9) & (hi >= 0).all(1) & (lo[:, 0] < W) & (lo[:, 1] < H); out = np.zeros(W * H); mn, mx = np.full(W * H, 1e9), np.full(W * H, -1e9)
    ix = np.flatnonzero(ok); cnt = n[ix, 0] * n[ix, 1]
    for ch in np.array_split(ix, max(1, int(cnt.sum() // 6000000) + 1)):
        c = n[ch, 0] * n[ch, 1]; T = np.repeat(ch, c); o = np.arange(c.sum()) - np.repeat(np.cumsum(c) - c, c); i, j = lo[T, 0] + o % n[T, 0], lo[T, 1] + o // n[T, 0]; w1 = ((i - A[T, 0]) * (C[T, 1] - A[T, 1]) - (C[T, 0] - A[T, 0]) * (j - A[T, 1])) / D[T]; w2 = ((B[T, 0] - A[T, 0]) * (j - A[T, 1]) - (i - A[T, 0]) * (B[T, 1] - A[T, 1])) / D[T]
        q = (w1 >= 0) & (w2 >= 0) & (w1 + w2 < 1) & (i >= 0) & (i < W) & (j >= 0) & (j < H); y = A[T, 2] + w1 * (B[T, 2] - A[T, 2]) + w2 * (C[T, 2] - A[T, 2]); k = (j * W + i)[q]; out += np.bincount(k, weights=(y * np.sign(D[T]))[q], minlength=W * H); np.minimum.at(mn, k, y[q]); np.maximum.at(mx, k, y[q])
    return (np.where(mx > -1e8, mx - mn, 0) if outer else np.clip(np.abs(out), 0, 260)).reshape(H, W)
def xray():
    from PIL import Image
    box, px = (-190, 190, 1090, 1540), .30; B = lambda a, s: gaussian_filter(a, s / px); K = {k: thick(k, box, px, k == "skin") for k in ("skin", "bone", "marrow", "heart", "lung")}; H, W = K["skin"].shape; x = box[0] + (np.arange(W) + .5) * px; z = box[3] - (np.arange(H) + .5) * px; X, Z = np.meshgrid(x, z)
    top, a = 1452, 128 * np.clip((1475 - Z) / 150, .01, 1) ** .5; dome = 1205 + 34 * np.exp(-((np.abs(X) - 62) / 55) ** 2) - 26 * (np.abs(X) > 95) * (np.abs(X) - 95) / 30 + 10 * (X < 0); air = 155 * np.sqrt(np.clip(1 - (X / a) ** 2, 0, 1)) * np.clip((Z - dome) / 5, 0, 1) * np.clip((top - Z) / 24, 0, 1)
    med = np.clip((np.abs(X - 4) - (21 + 9 * np.clip((1330 - Z) / 60, 0, 1))) / 7, 0, 1); hrt = np.clip(1 - B((K["heart"] > 2).astype(float), 3) * 1.25, 0, 1); air = B(air * med * hrt, 1.2); r = np.random.default_rng(2); n1 = B(r.standard_normal(air.shape), 3); air *= 1 + .06 * n1 / n1.std()      # the fine lung texture
    m = .0065 * np.clip(B(K["skin"], 4) - 1.05 * air, 0, 300) + .036 * (B(K["bone"], .45) + B(K["marrow"], .45)) + .035 * np.clip(B(K["lung"], .5), 0, 16); g = 1 - np.exp(-m * .80); g = g / np.percentile(g, 99.6) + .012 * B(r.standard_normal(m.shape), .3) ; im = Image.fromarray((np.clip(g, 0, 1) ** 1.25 * 240 + 6).astype(np.uint8)); im.save("sculpt/xray.png"); print("xray", im.size)
for k in sys.argv[1:] or ("dna", "bone", "xray"): globals()[k]()
