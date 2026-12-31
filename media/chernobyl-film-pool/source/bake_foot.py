# Sculpts the lava shapes as distance fields (numpy) and saves them as meshes in sculpt/*.npz (committed; the farm only loads them).
#   /tmp/bv/bin/python bake_foot.py            needs scikit-image (only here, not on the farm)
import numpy as np
def lattice(seed): return np.random.RandomState(seed).rand(64, 64, 64).astype(np.float32)
def noise(p, f, seed):
    """Smooth value noise in -1..1 at points p (list of 3 arrays), frequency f."""
    g = lattice(seed); q = [np.asarray(c, np.float32) * f + 17.3 * (i + 1) for i, c in enumerate(p)]; i0 = [np.floor(c).astype(np.int32) for c in q]; w = [c - i for c, i in zip(q, i0)]; w = [c * c * (3 - 2 * c) for c in w]; o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + g[(i0[0] + a) & 63, (i0[1] + b) & 63, (i0[2] + c) & 63] * (w[0] if a else 1 - w[0]) * (w[1] if b else 1 - w[1]) * (w[2] if c else 1 - w[2])
    return o * 2 - 1
def ridged(p, f, seed): return 1 - 2 * np.abs(noise(p, f, seed))
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def ell(p, c, r): q = [(x - a) / b for x, a, b in zip(p, c, r)]; n = np.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2); return (n - 1) * min(r)
def caps(p, a, b, ra, rb):
    d = [y - x for x, y in zip(a, b)]; L = sum(v * v for v in d); t = np.clip(sum((x - q) * v for x, q, v in zip(p, a, d)) / L, 0, 1); return np.sqrt(sum((x - q - v * t) ** 2 for x, q, v in zip(p, a, d))) - (ra + (rb - ra) * t)
def grid(lo, hi, h): return np.meshgrid(*[np.arange(a, b, h, dtype=np.float32) for a, b in zip(lo, hi)], indexing="ij")
def save(name, d, lo, h):
    from skimage.measure import marching_cubes
    v, f, n, _ = marching_cubes(d, 0.0); v = v * h + np.array(lo); np.savez_compressed(f"sculpt/{name}.npz", v=np.round(v * 1000).astype(np.int16), f=f[:, ::-1].astype(np.int32)); print(name, len(v), "verts", len(f), "faces", v.min(0), v.max(0))
def foot(h=.012):
    lo, hi = (-1.75, -1.75, -.04), (1.75, .30, 2.55); X, Y, Z = grid(lo, hi, h); P = (X, Y, Z); rs = np.random.RandomState(4)
    W = (X + .16 * noise(P, 1.5, 1) + .045 * noise(P, 5, 2), Y + .09 * noise(P, 2.0, 3) + .035 * noise(P, 5, 4), Z + .06 * noise(P, 2.6, 5))
    d = ell(W, (0, -.30, .42), (.98, .70, .72))                                         # the heavy body against the wall
    d = smin(d, ell(W, (.14, -.14, .98), (.80, .52, .62)), .22); d = smin(d, caps(W, (.26, .02, 1.3), (.38, .14, 2.6), .36, .20), .26)   # the column it poured down in
    d = smin(d, ell(W, (-.55, -.15, .75), (.48, .38, .42)), .20)
    for i in range(46):                                                                 # single streams: down the body, then out over the floor like toes
        a = np.radians(rs.uniform(178, 362)); r0 = rs.uniform(.15, .42); r1 = rs.uniform(.86, 1.12); z0 = rs.uniform(.70, 1.45); r0 = r0 * 1.45; x0, y0 = .12 + r0 * np.cos(a), -.12 + r0 * np.sin(a) * .8; xm, ym = .04 + .80 * np.cos(a), -.26 + .66 * np.sin(a); x1, y1 = r1 * 1.12 * np.cos(a), -.26 + r1 * .92 * np.sin(a); s = rs.uniform(.045, .10)
        q = smin(caps(W, (x0, y0, z0), (xm, ym, rs.uniform(.30, .52)), s * .8, s), caps(W, (xm, ym, .40), (x1, y1, .03), s, s * rs.uniform(1.1, 1.7)), .10); d = smin(d, q, .075)
    for i in range(16): a = np.radians(rs.uniform(180, 360)); r = rs.uniform(1.0, 1.35); d = smin(d, ell(W, (r * 1.05 * np.cos(a), -.26 + r * .88 * np.sin(a), .0), (rs.uniform(.16, .34), rs.uniform(.12, .26), rs.uniform(.06, .13))), .10)   # pools at the foot
    th = np.arctan2(Y + .22, X); R = np.sqrt(X ** 2 + (Y + .22) ** 2); bend = .30 * noise((X * 1, Y * 1, Z), 1.6, 31) + .10 * noise(P, 4.2, 32); C = (np.cos(th + bend), np.sin(th + bend), Z * .55 + R * .45)   # wrinkles run down the body and out along the floor
    fold = ridged(C, 5.5, 11); fine = ridged(C, 13, 12); crepe = ridged((np.cos(th), np.sin(th), Z * 1.3 + R), 24, 13)
    d = d - .050 * np.clip(fold, -.5, 1) - .020 * np.clip(fine, -.6, 1) - .008 * crepe
    rings = np.sin(Z * 34 + 5 * noise(P, 2.0, 14) + 3 * noise(P, 6, 15)); d = d - .013 * rings * np.clip(1.5 - Z, 0, 1)                      # slow, thick coils
    d = d - .010 * noise(P, 21, 16) - .006 * noise(P, 44, 17)
    pits = np.clip(noise(P, 13, 18) - .60, 0, 1); d = d + .06 * pits                                                                          # burst gas bubbles
    save("foot", np.maximum(d, -(Z + .03)), lo, h)
def cold(h=.012):
    """The same lava seen elsewhere: a flat, wrinkled flow, 3 x 3 m, used on the floors of the rooms above (tiles by rotation)."""
    lo, hi = (-1.6, -1.6, -.05), (1.6, 1.6, .5); X, Y, Z = grid(lo, hi, h); P = (X, Y, Z); r = np.sqrt(X ** 2 + Y ** 2); t = .20 + .09 * noise((X, Y, X * 0), 1.4, 21) + .03 * ridged((X, Y, X * 0), 4, 22)
    ropes = np.sin(26 * (Y + .30 * noise((X, Y, X * 0), 1.3, 23) - .35 * X ** 2)); t = t + .022 * ropes * (.5 + .5 * noise((X, Y, X * 0), 1.0, 24)) + .012 * ridged((X, Y, X * 0), 11, 25) + .006 * noise((X, Y, X * 0), 30, 26)
    edge = 1.36 + .16 * noise((X / (r + .01), Y / (r + .01), X * 0), 1.8, 27); k = np.clip((edge - r) / .32, 0, 1); d = (Z - t * np.sqrt(k)) * .7; d = np.where(r > edge, np.maximum(d, (r - edge) * .5 + .002), d); save("flow", np.maximum(d, -(Z + .04)), lo, h)
if __name__ == '__main__':
    import sys; [dict(foot=foot, flow=cold)[k]() for k in (sys.argv[1:] or ('foot', 'flow'))]
