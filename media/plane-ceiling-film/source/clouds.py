# Bakes the cloudscape panoramas of the film: a ray-marched field of real-sized cumulus / stratocumulus over the sea, on a round Earth,
# seen from any altitude.  /tmp/cb/bin/python clouds.py <name> <altitude km> <sun elevation deg> <width px> [cover] [seed] [night]
# -> assets/pano/<name>.jpg : equirect, elevation -90..+10 deg, square-root coded (linear = (v)^2 * 2). Sun azimuth = 0 (+x).
import math, os, sys, time
import numpy as np, numba as nb, cv2
RE = 6371.0
def ptile(n, f, seed, d3=True):
    """Tileable gradient noise, lattice f per side."""
    r = np.random.RandomState(seed); sh = (f, f, f) if d3 else (f, f); g = r.normal(size=sh + (len(sh),)); g /= np.linalg.norm(g, axis=-1, keepdims=True)
    x = np.arange(n) * f / n; i = np.floor(x).astype(int); t = x - i; w = t * t * t * (t * (t * 6 - 15) + 10); out = 0.0
    for c in np.ndindex(*(2,) * len(sh)):
        ix = np.ix_(*[(i + a) % f for a in c]); G = g[ix]; k = 1.0; dot = 0.0
        for ax, a in enumerate(c):
            s = [1] * len(sh); s[ax] = n; k = k * (w if a else 1 - w).reshape(s); dot = dot + G[..., ax] * (t - a).reshape(s)
        out = out + k * dot
    return out.astype(np.float32)
def worley(n, f, seed):
    from scipy.spatial import cKDTree
    r = np.random.RandomState(seed); q = (np.stack(np.meshgrid(*[np.arange(f)] * 3, indexing="ij"), -1).reshape(-1, 3) + r.rand(f ** 3, 3)) / f
    tr = cKDTree(q % 1.0, boxsize=1.0); g = (np.stack(np.meshgrid(*[np.arange(n)] * 3, indexing="ij"), -1).reshape(-1, 3) + 0.5) / n
    return (1 - np.clip(tr.query(g, workers=2)[0] * f, 0, 1)).reshape(n, n, n).astype(np.float32)
def volumes(seed):
    p = f"/tmp/cloudvol_{seed}.npz"
    if os.path.exists(p): z = np.load(p); return z["a"], z["b"], z["c"]
    n = 128; pf = sum(ptile(n, 4 * 2 ** k, seed + k) * 0.5 ** k for k in range(4)); pf = (pf - pf.min()) / (pf.max() - pf.min())
    wf = worley(n, 5, seed + 9) * .6 + worley(n, 10, seed + 10) * .28 + worley(n, 20, seed + 11) * .12
    a = np.clip((pf - (wf - 1) * 1.0) / 2.0, 0, 1); a = (a - np.percentile(a, 1)) / (np.percentile(a, 99) - np.percentile(a, 1)); a = np.clip(a, 0, 1).astype(np.float32)
    m = 64; b = (worley(m, 4, seed + 20) * .55 + worley(m, 8, seed + 21) * .3 + worley(m, 16, seed + 22) * .15).astype(np.float32)
    c = sum(ptile(1024, 6 * 2 ** k, seed + 30 + k, False) * 0.55 ** k for k in range(6)); c = np.clip((c - np.percentile(c, 1)) / (np.percentile(c, 99) - np.percentile(c, 1)), 0, 1).astype(np.float32)
    np.savez(p, a=a, b=b, c=c); return a, b, c
@nb.njit(fastmath=True, inline="always")
def tri(v, x, y, z):
    n = v.shape[0]; x *= n; y *= n; z *= n; i = math.floor(x); j = math.floor(y); k = math.floor(z); fx = x - i; fy = y - j; fz = z - k; m = n - 1
    i0 = int(i) & m; j0 = int(j) & m; k0 = int(k) & m; i1 = (i0 + 1) & m; j1 = (j0 + 1) & m; k1 = (k0 + 1) & m
    a = (v[i0, j0, k0] * (1 - fz) + v[i0, j0, k1] * fz) * (1 - fy) + (v[i0, j1, k0] * (1 - fz) + v[i0, j1, k1] * fz) * fy
    b = (v[i1, j0, k0] * (1 - fz) + v[i1, j0, k1] * fz) * (1 - fy) + (v[i1, j1, k0] * (1 - fz) + v[i1, j1, k1] * fz) * fy
    return a * (1 - fx) + b * fx
@nb.njit(fastmath=True, inline="always")
def bil(v, x, y):
    n = v.shape[0]; x *= n; y *= n; i = math.floor(x); j = math.floor(y); fx = x - i; fy = y - j; m = n - 1; i0 = int(i) & m; j0 = int(j) & m; i1 = (i0 + 1) & m; j1 = (j0 + 1) & m
    return (v[i0, j0] * (1 - fy) + v[i0, j1] * fy) * (1 - fx) + (v[i1, j0] * (1 - fy) + v[i1, j1] * fy) * fx
B0, T0 = 1.1, 4.6
@nb.njit(fastmath=True, inline="always")
def dens(A, B, C, x, y, z, cover, fine):
    """Cloud density (1/km) at x, y (km) and altitude z."""
    if z < B0 or z > T0: return 0.0
    c = bil(C, x / 300.0 + .13, y / 300.0 + .37); c2 = bil(C, x / 61.0 + .71, y / 61.0 + .2); cv = c * .62 + c2 * .38 + cover
    top = B0 + .55 + max(0.0, min(1.0, (cv - .42) * 2.2)) * (T0 - B0 - .6); h = (z - B0) / (top - B0)
    if h >= 1.0 or cv < .18: return 0.0
    g = min(1.0, h * 9.0) * min(1.0, (1.0 - h) * 2.4); s = tri(A, x / 13.0, y / 13.0, z / 13.0) * .72 + tri(A, x / 4.6 + .3, y / 4.6 + .6, z / 4.6) * .28
    q = 1.0 - cv * .95; d = (s * (.55 + .45 * g) * (g ** .35) - q) / max(.08, 1.0 - q)
    if d <= 0.0: return 0.0
    if fine:
        e = tri(B, x / 1.7, y / 1.7, z / 1.7) * .62 + tri(B, x / .47 + .2, y / .47, z / .47) * .38; e = (1 - e) * (.42 - .18 * h); d = (d - e) / (1 - e)
        if d <= 0.0: return 0.0
    return min(1.0, d * 3.2) * 26.0
@nb.njit(parallel=True, fastmath=True)
def march(W, H, row0, ww, alt, sx, sy, sz, sun, amb, haze, sea, A, B, C, cover, seed, hz_len):
    out = np.zeros((H, ww, 3), np.float32)
    for r in nb.prange(H):
        np.random.seed(seed + r)
        el = math.radians(10.0 - (r + row0 + .5) * 360.0 / W); ce = math.cos(el); se = math.sin(el); cz = RE + alt
        for i in range(ww):
            az = (i + .5) / W * 2 * math.pi; dx = ce * math.cos(az); dy = ce * math.sin(az); dz = se
            def_hit = 0.0; b = cz * dz
            def_t0 = -1.0; disc = b * b - (cz * cz - (RE + T0) ** 2)       # into the cloud layer
            if disc <= 0: continue
            sq = math.sqrt(disc)
            if alt > T0:
                t0 = -b - sq
                if t0 < 0: continue
                t1 = -b + sq
            else: t0 = 0.0; t1 = -b + sq
            dg = b * b - (cz * cz - RE * RE); hit = False
            if dg > 0:
                tg = -b - math.sqrt(dg)
                if tg > 0: t1 = min(t1, tg); hit = True
            mu = dx * sx + dy * sy + dz * sz; T = 1.0; cr = cg = cb = 0.0; dist = 0.0; wt = 0.0
            t = t0 + np.random.random() * max(.03, t0 * .0022); far = 420.0
            while t < t1 and T > .012 and t < far:
                st = max(.035, t * .0022); x = dx * t; y = dy * t; zz = cz + dz * t; R = math.sqrt(x * x + y * y + zz * zz); z = R - RE; d = dens(A, B, C, x, y, z, cover, False)
                if d <= 0.0: t += st * 2.2; continue
                d = dens(A, B, C, x, y, z, cover, True)
                if d > 0.0:
                    tau = 0.0; ls = .05; l = ls * (.4 + np.random.random() * .6); k = 0                 # light from the sun through the cloud
                    while k < 7:
                        px = x + sx * l; py = y + sy * l; pz = z + sz * l + (l * l) / (2 * RE); dd = dens(A, B, C, px, py, pz, cover, k < 4); tau += dd * ls; ls *= 1.75; l += ls; k += 1
                        if tau > 60: break
                    L = 0.0; a_ = 1.0; b_ = 1.0; c_ = 1.0
                    for o in range(5):                                                                    # many bounces inside the cloud, approximated in octaves
                        g1 = .8 * c_; g2 = -.25 * c_; ph = .7 * (1 - g1 * g1) / (1 + g1 * g1 - 2 * g1 * mu) ** 1.5 + .3 * (1 - g2 * g2) / (1 + g2 * g2 - 2 * g2 * mu) ** 1.5
                        L += a_ * math.exp(-tau * b_) * ph; a_ *= .58; b_ *= .34; c_ *= .5
                    h = max(0.0, min(1.0, (z - B0) / 2.6)); am = .38 + .62 * h; ex = math.exp(-d * st); w = T * (1 - ex)
                    cr += w * (L * sun[0] + am * amb[0]); cg += w * (L * sun[1] + am * amb[1]); cb += w * (L * sun[2] + am * amb[2]); dist += w * t; wt += w; T *= ex
                t += st
            if hit:                                                                                       # the sea below: deep blue, a soft sun glitter, dimmed under clouds
                x = dx * t1; y = dy * t1; tau = 0.0
                for k in range(6): q = (B0 + (k + .5) * .5) / max(.12, sz); tau += dens(A, B, C, x + sx * q, y + sy * q, B0 + (k + .5) * .5, cover, False) * .5
                sh = .25 + .75 * math.exp(-tau * .25); nx = -dx; hx = sx - dx; hy = sy - dy; hz = sz - dz; hn = math.sqrt(hx * hx + hy * hy + hz * hz); nh = hz / hn; gl = math.exp(-(1 - nh * nh) / (nh * nh) / .045) * 1.3 * sh
                fr = .03 + .97 * (1 - max(0.0, -dz)) ** 5 * .6; n_ = (.8 + .4 * bil(C, x / 9.0, y / 9.0))
                s0 = sea[0] * sh * n_ + fr * haze[0] * .5 + gl * sun[0]; s1 = sea[1] * sh * n_ + fr * haze[1] * .5 + gl * sun[1]; s2 = sea[2] * sh * n_ + fr * haze[2] * .5 + gl * sun[2]
                cr += T * s0; cg += T * s1; cb += T * s2; dist += T * t1; wt += T; T = 0.0
            if wt > 0:                                                                                    # air between us and it
                dm = dist / wt; f = 1 - math.exp(-dm / hz_len);  a = wt; fr_ = f * f; cr = cr * (1 - f) + haze[0] * (.35 * f + .65 * fr_) * a; cg = cg * (1 - f * 1.02) + haze[1] * (.6 * f + .4 * fr_) * a; cb = cb * (1 - f * .96) + haze[2] * f * a
            out[r, i, 0] = cr; out[r, i, 1] = cg; out[r, i, 2] = cb
            if T > 0 and t0 >= 0: out[r, i, 0] += T * haze[0]; out[r, i, 1] += T * haze[1]; out[r, i, 2] += T * haze[2]
    return out
MOOD = {"day": dict(sun=(1.0, .95, .86), amb=(.20, .27, .40), haze=(.46, .60, .82), sea=(.010, .036, .082), hl=115.0),
        "gold": dict(sun=(1.25, .72, .38), amb=(.17, .20, .33), haze=(.80, .55, .43), sea=(.010, .030, .070), hl=125.0),
        "night": dict(sun=(.30, .38, .55), amb=(.045, .062, .11), haze=(.055, .08, .15), sea=(.002, .004, .010), hl=120.0)}
if __name__ == "__main__":
    name, alt, se, W = sys.argv[1], float(sys.argv[2]), math.radians(float(sys.argv[3])), int(sys.argv[4]); cover = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0; seed = int(sys.argv[6]) if len(sys.argv) > 6 else 1; M = MOOD[sys.argv[7] if len(sys.argv) > 7 else "day"]
    nb.set_num_threads(int(os.environ.get("NT", "4"))); A, B, C = volumes(seed); H = int(W * 100 / 360); t = time.time(); arr = lambda k: np.array(M[k], np.float64)
    cr = [float(v) for v in os.environ.get("CROP", "0,1,0,1").split(",")]   # a test crop: azimuth 0..1, elevation 0..1
    im = march(W, int(H * (cr[3] - cr[2])), int(H * cr[2]), int(W * cr[1]), alt, math.cos(se), 0.0, math.sin(se), arr("sun"), arr("amb"), arr("haze"), arr("sea"), A, B, C, cover, 5, M["hl"])
    print(name, im.shape, round(time.time() - t, 1), "s max", im.max(), "mean", im.mean((0, 1)), flush=True); os.makedirs("assets/pano", exist_ok=True)
    im = cv2.bilateralFilter(im, 5, .12, 1.2) if W > 3000 else im
    cv2.imwrite(f"assets/pano/{name}.jpg", np.clip(np.sqrt(im[..., ::-1] / 2.0) * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
