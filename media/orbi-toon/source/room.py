"""The hero's night workshop: shelves, desk, telescope, round window with a big moon. All shapes and the sky are made here."""
import os
from toon import *
R = np.random.default_rng(21)
class Geo:
    def __init__(s): s.V, s.F, s.c, s.l, s.p, s.s, s.n = [], [], [], [], [], [], 0
    def add(s, V, F, col, lid=None, prp=(0, 0, 0), smooth=False):
        col = hexc(col) if isinstance(col, str) else col; lid = lid or newlid(); V = np.asarray(V, float); s.V.append(V); s.F += [tuple(int(i) + s.n for i in f) for f in F]; s.n += len(V); k = len(F); s.c += [col] * k; s.l += [lid] * k; s.p += [prp] * k; s.s += [smooth] * k
    def box(s, c, d, col, rz=0., rx=0., ry=0., **k):
        q = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * np.asarray(d, float)
        for a, i, j in ((rx, 1, 2), (ry, 2, 0), (rz, 0, 1)):
            if a: u, v = q[:, i].copy(), q[:, j].copy(); q[:, i], q[:, j] = u * np.cos(a) - v * np.sin(a), u * np.sin(a) + v * np.cos(a)
        s.add(q + np.asarray(c, float), [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], col, **k)
    def tube(s, P, r, col, up=(0, 0, 1), M=16, rb=None, sq=2., closed=False, **k): s.add(tube(P, r, rb, up, M, sq, closed), tube_faces(len(P), M, closed), col, smooth=True, **k)
    def cyl(s, a, b, r0, col, r1=None, M=16, **k):
        a, b = np.asarray(a, float), np.asarray(b, float); r1 = r0 if r1 is None else r1; d = nrm(b - a); up = (0, 0, 1) if abs(d[2]) < .9 else (0, 1, 0); P = [a, a, b, b]
        P = np.array([a - d * 1e-4, a, b, b + d * 1e-4]); s.add(tube(P, [0, r0, r1, 0], None, up, M), tube_faces(4, M), col, smooth=False, **k)
    def lathe(s, prof, c, col, M=28, **k): c = np.asarray(c, float); P = np.array([[c[0], c[1], c[2] + z] for r, z in prof]) + np.c_[np.zeros((len(prof), 2)), np.arange(len(prof)) * 1e-6]; a = np.linspace(0, 2 * np.pi, M, endpoint=False); V = np.array([[c[0] + r * np.cos(t), c[1] + r * np.sin(t), c[2] + z] for r, z in prof for t in a]); s.add(V, [f[::-1] for f in grid_faces(len(prof), M)], col, smooth=True, **k)
    def build(s, name): return mesh(name, np.concatenate(s.V), s.F, np.array(s.c), np.array(s.l), np.array(s.p), np.array(s.s))

WIN = np.array([1.02, 2.36, 1.86]); WR = 1.12
LAMPS = []
def sky(path):
    n = 1400; y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n; r = np.random.default_rng(3); g = lambda *k: [np.float32(hexc(q)) for q in k]
    a, b, c, d = g('#0e1440', '#2b2a72', '#6a4a9c', '#e58a8f'); k = y[..., None]
    C = a + (b - a) * sstep(.0, .45, k) + (c - b) * sstep(.40, .75, k) + (d - c) * sstep(.72, 1.0, k)
    st = np.zeros((n, n), np.float32)
    for _ in range(420):
        px, py = r.random(2); q = r.random(); cv2.circle(st, (int(px * n * 16), int(py ** 1.3 * n * .8 * 16)), int((.8 + 2.6 * q ** 5) * 16), float(.35 + .65 * q), -1, cv2.LINE_AA, 4)
    C += st[..., None] * np.float32([1, .97, .88]); mx, my, mr = .60, .36, .185; dm = np.hypot(x - mx, y - my)
    C += np.float32([.95, .85, .70]) * (np.exp(-np.maximum(0, dm - mr) / .055) * .42)[..., None]; m = sstep(mr + .001, mr - .001, dm)[..., None]
    M = np.zeros((n, n, 3), np.float32) + np.float32(hexc('#fff3cf')); sh = sstep(mr * .93, mr * .99, np.hypot(x - mx - .035, y - my + .02))[..., None]; M = M * (1 - sh * .16)
    for px, py, q in ((-.06, -.05, .042), (.05, .03, .055), (-.02, .085, .03), (.075, -.075, .024), (-.10, .04, .022), (.01, -.11, .02), (.10, .06, .018)): e = np.hypot(x - mx - px, y - my - py); M = M * (1 - .13 * sstep(q + .001, q - .001, e)[..., None]) + .05 * (sstep(q + .006, q + .004, e) * (1 - sstep(q + .001, q - .001, e)) * (x > mx + px))[..., None]
    C = C * (1 - m) + M * m
    for cy, amp, col, sc in ((.70, .035, '#8d62ac', 5), (.79, .03, '#b8739f', 7), (.86, .028, '#f0a593', 9)):                # drawn cloud banks
        e = np.zeros((n, n), np.float32)
        for i in range(26): cv2.circle(e, (int(r.random() * n), int((cy + .03 + r.normal() * .010) * n)), int((.02 + r.random() * .045) * n), 1., -1, cv2.LINE_AA)
        e[int((cy + .035) * n):] = 1; C = C * (1 - e[..., None]) + np.float32(hexc(col)) * e[..., None]
    xx = 0
    while xx < n:                                                                                                       # roofs of the town
        w = int(r.integers(50, 120)); h = int(r.integers(90, 230)); cv2.rectangle(C, (xx, n - h), (xx + w, n), hexc('#2a2358'), -1)
        if r.random() < .6: cv2.fillPoly(C, [np.array([[xx - 8, n - h], [xx + w // 2, n - h - 60], [xx + w + 8, n - h]])], hexc('#352a68'), cv2.LINE_AA)
        for i in range(xx + 14, xx + w - 14, 26):
            for j in range(n - h + 22, n - 10, 34):
                if r.random() < .42: cv2.rectangle(C, (i, j), (i + 11, j + 16), hexc('#ffd27a'), -1)
        xx += w + int(r.integers(-6, 12))
    cv2.imwrite(path, (np.clip(C, 0, 1)[..., ::-1] * 255).astype(np.uint8))

BOOKS = ['#b8493c', '#d98a3d', '#e4c069', '#5d8a6a', '#3f6f86', '#4a4f86', '#8b5a86', '#c9b79a', '#7d3f3a', '#2f5a5f', '#e0d3b8', '#a86a3c']
def books(g, x0, x1, y, z, hmax, d=.20):
    x = x0 + .01
    while x < x1 - .05:
        q = R.random()
        if q < .09 and x < x1 - .30:                                                    # a lying stack
            w, zz = R.uniform(.20, .26), z
            for _ in range(R.integers(2, 5)): h = R.uniform(.03, .05); g.box((x + w / 2, y, zz + h / 2), (w * R.uniform(.85, 1), d, h), BOOKS[R.integers(12)], rz=R.uniform(-.06, .06)); zz += h
            x += w + .02
        elif q < .15 and x < x1 - .2:                                                   # a small jar or ball
            r = R.uniform(.045, .07); a = np.linspace(-np.pi / 2, np.pi / 2, 12); g.lathe([(r * np.cos(t), r + r * np.sin(t)) for t in a], (x + r + .02, y - .03, z), BOOKS[R.integers(12)]); x += 2 * r + .05
        else:
            w, h, c = R.uniform(.026, .062), hmax * R.uniform(.62, .97), BOOKS[R.integers(12)]; t = R.uniform(.10, .2) if q > .93 and x < x1 - .15 else 0; l = newlid(); x += t * h * .5
            g.box((x + w / 2, y + R.uniform(0, .02), z + h / 2 * np.cos(t)), (w, d, h), c, ry=-t, lid=l)
            if R.random() < .6 and not t: zz = z + h * R.uniform(.70, .85); g.box((x + w / 2, y - .012, zz), (w * 1.02, d, .010), '#e6c777', lid=l); g.box((x + w / 2, y - .012, zz - .03), (w * 1.02, d, .006), '#e6c777', lid=l)
            x += w + .003 + t * h * .5

def room(tmp):
    g = Geo(); W1, W2, WD, WD2 = '#3d5f73', '#365568', '#8d5638', '#6e4029'
    for i in range(16):                                                                                                 # floor boards
        y = -3.6 + i * .40; x = -5.2 + R.uniform(-.8, 0)
        while x < 5.4: w = R.uniform(1.3, 2.4); k = R.uniform(.90, 1.06); g.box((x + w / 2, y, -.03), (w - .008, .392, .06), tuple(np.array(hexc('#a8683f')) * k)); x += w
    g.box((0, 2.46, 2.0), (11, .10, 4.4), W1)
    for i in range(-14, 15): g.box((i * .36, 2.40, .55), (.34, .03, 1.02), tuple(np.array(hexc('#6e4a3a')) * R.uniform(.93, 1.05)))          # panelling
    g.box((0, 2.385, 1.09), (11, .06, .07), WD); g.box((0, 2.385, .06), (11, .06, .12), WD2)
    # round window
    a = np.linspace(0, 2 * np.pi, 72, endpoint=False); ci = lambda r, y: np.c_[WIN[0] + r * np.cos(a), np.full(72, y), WIN[2] + r * np.sin(a)]
    g.tube(ci(WR + .055, 2.34), .085, WD, up=(0, 1, 0), rb=.07, sq=4, closed=True); g.tube(ci(WR - .03, 2.33), .022, '#d9a441', up=(0, 1, 0), closed=True, prp=(0, .9, 0))
    g.box(WIN + (0, -.03, 0), (.045, .05, 2 * WR), WD); g.box(WIN + (0, -.03, 0), (2 * WR, .05, .045), WD); g.tube(ci(.42, 2.33), .022, WD, up=(0, 1, 0), closed=True)
    img = os.path.join(tmp, 'sky.png'); sky(img); q = np.linspace(0, 2 * np.pi, 80, endpoint=False); V = np.r_[[[WIN[0], 2.352, WIN[2]]], np.c_[WIN[0] + WR * np.cos(q), np.full(80, 2.352), WIN[2] + WR * np.sin(q)]]; uv = np.c_[(V[:, 0] - WIN[0]) / WR / 2 + .5, (V[:, 2] - WIN[2]) / WR / 2 + .5]
    mesh('sky', V, [(0, i + 1, (i + 1) % 80 + 1) for i in range(80)], (0, 0, 0), None, (1, 0, 0), False, img, uv)
    # shelves left, one narrow right
    for x0, x1 in ((-4.6, -2.45), (-2.40, -.42), (2.62, 4.4)):
        for x in (x0, x1): g.box((x, 2.18, 1.72), (.05, .36, 3.44), WD)
        for k, z in enumerate((.04, .52, .98, 1.42, 1.84, 2.28, 2.74, 3.2)):
            g.box(((x0 + x1) / 2, 2.18, z), (x1 - x0, .36, .04), WD2 if k % 2 else WD)
            if z < 3.1: books(g, x0 + .03, x1 - .03, 2.12, z + .02, .36)
        g.box(((x0 + x1) / 2, 2.35, 1.7), (x1 - x0, .02, 3.4), '#40291f')
    # ladder
    for dx in (-.19, .19): g.cyl((-1.45 + dx, 1.35, 0), (-1.45 + dx, 1.98, 3.3), .024, '#c98d55')
    for i in range(1, 11): t = i / 11; g.cyl((-1.64, 1.35 + .63 * t, 3.3 * t), (-1.26, 1.35 + .63 * t, 3.3 * t), .016, '#c98d55')
    # desk
    g.box((-3.0, 1.15, .80), (1.7, .72, .055), '#9c6240')
    for x in (-3.76, -2.24):
        for y in (.86, 1.44): g.box((x, y, .39), (.07, .07, .78), WD2)
    g.box((-2.55, .85, .66), (.52, .06, .20), WD); g.lathe([(0, 0), (.018, .0), (.018, .02), (0, .03)], (-2.55, .81, .65), '#d9a441', M=10)
    for i, (c, w) in enumerate((('#3f6f86', .30), ('#b8493c', .27), ('#e4c069', .24))): g.box((-3.45, 1.15, .85 + i * .05), (w, .21, .048), c, rz=.2 - i * .17)
    g.box((-2.85, 1.02, .831), (.36, .26, .006), '#efe6d0', rz=.15); g.box((-2.72, 1.10, .836), (.30, .22, .006), '#e2ecec', rz=-.22)
    g.lathe([(0, 0), (.05, 0), (.052, .10), (.046, .10), (.044, .02), (0, .02)], (-2.42, 1.0, .83), '#d96c4b')
    b = np.array([-3.12, 1.25, .83]); g.lathe([(0, 0), (.10, 0), (.10, .02), (.03, .035), (0, .036)], b, '#2f7f78'); g.cyl(b + (0, 0, .03), b + (-.10, 0, .30), .012, '#d9a441'); g.cyl(b + (-.10, 0, .30), b + (.10, -.05, .52), .012, '#d9a441'); h = b + (.13, -.06, .50)
    g.lathe([(.03, .09), (.05, .08), (.115, -.02), (.120, -.03), (.108, -.026), (.04, .06)], h, '#2f7f78'); g.lathe([(0, -.05), (.03, -.04), (.036, -.01), (.02, .02), (0, .03)], h, '#fff0c0', prp=(1, 0, 0)); LAMPS.append((h + (0, -.05, -.06), (1.0, .62, .30), .75, .95))
    # telescope
    o = np.array([2.02, 1.25, 0]); hd = o + (0, 0, 1.15)
    for q in (.3, 2.4, 4.5): g.cyl(o + (.36 * np.cos(q), .36 * np.sin(q), 0), hd + (.05 * np.cos(q), .05 * np.sin(q), 0), .030, '#8d5638', .024)
    g.lathe([(0, 0), (.08, 0), (.08, .05), (.05, .07), (.05, .13), (0, .13)], hd, '#d9a441', prp=(0, .95, 0)); d = nrm(np.array([-.50, .72, .52])); c = hd + (0, 0, .20)
    for t0, t1, r, col in ((-.52, -.30, .050, '#d9a441'), (-.30, .02, .072, '#2d4b63'), (.02, .06, .088, '#d9a441'), (.06, .62, .095, '#2d4b63'), (.62, .74, .112, '#d9a441')): g.cyl(c + d * t0, c + d * t1, r, col, M=26, prp=(0, .95 if col == '#d9a441' else 0, 0))
    g.cyl(c - d * .52, c - d * .60, .036, '#3a2a24')
    # globe, crates, plant, rug, bulbs
    o = np.array([3.0, .75, 0]); g.box(o + (0, 0, .24), (.62, .52, .48), '#a9764a', rz=.2)
    for z in (.10, .24, .38): g.box(o + (0, 0, z), (.64, .54, .018), '#7c5233', rz=.2)
    q = np.linspace(-np.pi / 2, np.pi / 2, 20); g.lathe([(0, 0), (.10, 0), (.10, .02), (.02, .04), (.02, .10), (0, .1)], o + (0, 0, .48), '#8d5638'); g.lathe([(.17 * np.cos(t), .17 * np.sin(t)) for t in q], o + (0, 0, .75), '#4d9fb0')
    a = np.linspace(0, 2 * np.pi, 40, endpoint=False); g.tube(o + (0, 0, .75) + np.c_[.195 * np.cos(a), 0 * a, .195 * np.sin(a)], .010, '#d9a441', up=(0, 1, 0), closed=True)
    for px, py, sc in ((-4.15, .35, 1.15), (3.75, .2, 1.0)):
        g.lathe([(0, 0), (.15 * sc, 0), (.20 * sc, .30 * sc), (.22 * sc, .30 * sc), (.22 * sc, .34 * sc), (.17 * sc, .34 * sc), (.16 * sc, .28 * sc), (0, .28 * sc)], (px, py, 0), '#c4633f')
        for i in range(15):
            q = i * 2.4; L = R.uniform(.55, .95) * sc; e = np.array([np.cos(q), np.sin(q), 0]); P0 = np.array([px, py, .3 * sc]); t = np.linspace(0, 1, 14)[:, None]; sp = R.uniform(.35, .75); P = P0 + e * L * sp * t ** 1.3 + np.array([0, 0, 1]) * L * (1.25 * t - .62 * t * t * (sp + .5)); w = np.interp(t[:, 0], [0, .25, .6, 1], [.010, .018, .070, 0]) * sc
            g.tube(P, w, ['#4f8a58', '#3f7a56', '#6aa45e'][i % 3], up=e + (0, 0, .4), M=10, rb=w * .12 + .001)
    for r_, z, col in ((1.55, .004, '#8e3a3f'), (1.42, .008, '#e3c48d'), (1.34, .012, '#b04a44'), (.78, .016, '#e3c48d'), (.72, .020, '#3e6f78'), (.30, .024, '#e3c48d')): a = np.linspace(0, 2 * np.pi, 72, endpoint=False); g.add(np.r_[[[.05, .25, z]], np.c_[.05 + r_ * np.cos(a), .25 + r_ * .80 * np.sin(a), np.full(72, z)]], [(0, i + 1, (i + 1) % 72 + 1) for i in range(72)], col)
    for y in (.9, 2.2): g.box((0, y, 3.42), (11, .16, .18), WD2)
    x = np.linspace(-4.4, 4.4, 90); z = 3.05 - .22 * np.abs(np.sin(x * 1.05)) ** 1.0 * -1 - .30 * (1 - np.abs(np.cos(x * 1.05))); g.tube(np.c_[x, np.full(90, .82), z], .007, '#33241f', M=6)
    for i, xb in enumerate(np.linspace(-4.1, 4.1, 15)):
        zb = np.interp(xb, x, z); g.cyl((xb, .82, zb), (xb, .82, zb - .035), .014, '#33241f', M=8); q = np.linspace(-np.pi / 2, np.pi / 2, 10); g.lathe([(.032 * np.cos(t), .032 * np.sin(t)) for t in q], (xb, .82, zb - .062), '#ffe2a0', M=14, prp=(1, 0, 0))
        if i % 3 == 1: LAMPS.append(((xb, .7, zb - .1), (1.0, .66, .34), .85, .30))
    # pictures on the wall
    g.box((2.38, 2.38, 2.95), (.34, .03, .44), '#d9a441'); g.box((2.38, 2.362, 2.95), (.27, .03, .37), '#e9dcc0'); g.box((2.38, 2.35, 2.90), (.14, .03, .16), '#c4633f')
    LAMPS.append((WIN + (-.1, -.55, .0), (.42, .52, 1.0), 1.0, .55)); return g.build('room')
def near():
    """things close to the lens, out of focus"""
    g = Geo()
    for i, (c, w) in enumerate((('#3f6f86', .52), ('#d98a3d', .46), ('#7d3f3a', .50), ('#e0d3b8', .40))): g.box((1.62, -1.75, .30 + i * .075), (w, .34, .072), c, rz=.25 - i * .13)
    g.box((1.62, -1.75, .13), (.8, .6, .26), '#6e4029'); return g.build('near')
