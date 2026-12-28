"""The evening desk: lamp, notebook with his own notes, laptop with our diamond mark, mug, shelves, window. All made here."""
import os; from room import *
DZ = .690
LAMP = np.array([-.62, -.50, 1.235]); BULB = LAMP + (.035, -.01, -.045); AIM = np.array([-.02, -.46, DZ])
def notes(path):
    w, h = 1400, 980; C = np.full((h, w, 3), hexc('#fbf3df'), np.float32); ink = hexc('#3a3f5e'); r = np.random.default_rng(6); f = cv2.FONT_HERSHEY_SCRIPT_SIMPLEX
    for y in range(120, h - 40, 52): cv2.line(C, (50, y), (w - 50, y), hexc('#d5dbe0'), 2, cv2.LINE_AA)
    L = ('Big idea', '1. start small', '2. draw it first', '3. test, then fix', 'keep it simple', 'why does it work?', 'ask one more time', 'try again at 8 pm'); Rr = ('Plan', 'story  >  sketch', 'sketch  >  build', 'build  >  show', '', '', '', 'done by Friday!')
    for x0, T in ((70, L), (760, Rr)):
        for i, t in enumerate(T): m = np.zeros((h, w), np.uint8); cv2.putText(m, t, (x0, 112 + i * 104), f, 2.5 if i == 0 else 1.9, 255, 6 if i == 0 else 4, cv2.LINE_AA); m = np.float32(m)[..., None] / 255; C[:] = C * (1 - m) + np.float32(ink if i else hexc('#c4533a')) * m
    for i, v in enumerate((60, 95, 80, 140, 190, 240)): cv2.rectangle(C, (800 + i * 78, 800 - v), (850 + i * 78, 800), hexc(('#e4a33d', '#3f8f8a')[i % 2]), -1); cv2.rectangle(C, (800 + i * 78, 800 - v), (850 + i * 78, 800), ink, 4, cv2.LINE_AA)
    cv2.line(C, (770, 802), (1290, 802), ink, 5, cv2.LINE_AA); cv2.ellipse(C, (210, 122), (170, 16), -2, 0, 330, hexc('#e4a33d'), 5, cv2.LINE_AA)
    C[:, w // 2 - 46:w // 2 + 46] *= 1 - .20 * np.exp(-(np.linspace(-2.2, 2.2, 92)) ** 2)[None, :, None]; cv2.imwrite(path, np.uint8(np.clip(C[..., ::-1], 0, 1) * 255))
def study(tmp):
    g = Geo(); W1 = '#e6d3b6'; WD, WD2 = '#a5683f', '#7c4a30'
    for i in range(12): g.box((0, 1.2 - i * .26, -.03), (14, .255, .06), tuple(np.array(hexc('#9a6440')) * (1 + .03 * (-1) ** i)))
    g.box((1.5, 1.32, 1.4), (10, .08, 3.0), W1); g.box((1.5, 1.27, .08), (10, .05, .16), '#f1e6d0')
    # window on the left with the evening town
    c = np.array([-.98, 1.27, 1.52]); img = os.path.join(tmp, 'sky2.png'); sky(img); w, h = .50, .62
    mesh('sky2', [c + (-w, 0, -h), c + (w, 0, -h), c + (w, 0, h), c + (-w, 0, h)], [(0, 1, 2, 3)], (0, 0, 0), None, (1, 0, 0), False, img, [(.12, .0), (.92, .0), (.92, .99), (.12, .99)])
    for i, (dx, dz, a, b) in enumerate(((0, h, w + .06, .045), (0, -h, w + .10, .055), (-w, 0, .045, h + .04), (w, 0, .045, h + .04), (0, 0, .018, h), (0, .05, w, .018))): g.box(c + (dx, -.02 - .006 * i, dz), (2 * a, .07, 2 * b), '#f6ecd8')
    for sd in (-1, 1):                                                                                             # curtains
        x = np.linspace(0, 1, 40); P = np.array([[c[0] + sd * (w + .02 + .24 * k), 1.20 + .022 * np.sin(k * 32), 0] for k in x]); V = np.concatenate([P + (0, 0, z) for z in (2.32, 1.6, .82)]); g.add(V, grid_faces(3, 40, False), '#d9764a', smooth=True)
    g.cyl(c + (-w - .34, -.09, h + .19), c + (w + .34, -.09, h + .19), .016, '#7c4a30')
    # shelf unit on the right
    x0, x1 = .72, 2.4
    for x in (x0, x1): g.box((x, 1.14, 1.2), (.05, .30, 2.4), WD)
    g.box(((x0 + x1) / 2, 1.27, 1.2), (x1 - x0, .02, 2.4), '#5a3526')
    for k, z in enumerate((.30, .70, 1.10, 1.50, 1.90)): g.box(((x0 + x1) / 2, 1.14, z), (x1 - x0, .30, .035), WD if k % 2 else '#96603b')
    for a, b, z in ((.76, 1.24, .315), (1.50, 2.36, .315), (.76, 2.36, .715), (.76, 1.12, 1.115), (1.44, 2.36, 1.115), (1.02, 2.36, 1.515), (.76, 1.6, 1.915)): books(g, a, b, 1.10, z, .30, .19)
    def pot(p, k=1.):                                                                                              # small round-leaved plant
        g.lathe([(0, 0), (.050 * k, 0), (.066 * k, .085 * k), (.058 * k, .085 * k), (.054 * k, .070 * k), (0, .070 * k)], p, '#f0ead8')
        for i in range(11):
            q = i * 2.4; e = np.array([np.cos(q), np.sin(q), 0]); L = (.10 + .05 * (i % 3)) * k; t = np.linspace(0, 1, 10)[:, None]; P = np.array(p) + (0, 0, .07 * k) + e * L * .75 * t + np.array([0, 0, 1]) * L * (1.35 * t - .45 * t * t); g.tube(P, np.interp(t[:, 0], [0, .35, .7, 1], [.004, .008, .026, 0]) * k, ('#4f9a62', '#3c7f58', '#74b35f')[i % 3], up=e + (0, 0, .5), M=10, rb=.004 * k)
    pot((1.27, 1.06, 1.12)); pot((.88, 1.06, 1.52), .9)
    g.box((1.38, 1.06, .42), (.17, .02, .21), '#d9a441', rx=-.12); g.box((1.38, 1.048, .42), (.13, .01, .17), '#8fc0c9', rx=-.12)
    # pinned notes over the desk
    for x, z, a, col in ((-.02, 1.90, .06, '#ffd66b'), (.19, 1.94, -.05, '#f39a7c'), (.40, 1.88, .04, '#9fd3c7'), (.08, 1.70, -.04, '#f6ecd8'), (.32, 1.68, .07, '#ffd66b')):
        g.box((x, 1.272, z), (.15, .008, .15), col, ry=a); g.cyl((x, 1.268, z + .058), (x, 1.245, z + .058), .009, '#c4533a')
        for j in range(3): g.box((x - .012 * (j % 2), 1.265, z + .02 - j * .030), (.10 - .02 * (j % 2), .004, .005), '#6a5a55', ry=a)
    # chair back
    for x in (-.25, .25): g.tube([(x, .27, .30), (x, .30, .7), (x * 1.02, .345, 1.0)], .022, WD2)
    x = np.linspace(-.27, .27, 14); g.tube(np.c_[x, .33 + .03 * (1 - (x / .27) ** 2), np.full(14, .94)], .018, WD, up=(0, 0, 1), rb=.085, sq=4); g.tube(np.c_[x, .30 + .03 * (1 - (x / .27) ** 2), np.full(14, .68)], .016, WD, up=(0, 0, 1), rb=.045, sq=4); g.box((0, .05, .42), (.50, .46, .05), WD)
    # desk
    for i in range(6): g.box((.10, -.20 - i * .178, DZ - .022), (2.7, .176, .044), tuple(np.array(hexc('#c68550')) * (1 + .035 * (-1) ** i)))
    for i in range(26): x, y = R.uniform(-1.1, 1.3), -.13 - R.uniform(0, 1.0); q = np.linspace(0, R.uniform(.15, .4), 12); g.tube(np.c_[x + q, y + .006 * np.sin(q * 14 + i), np.full(12, DZ + .0004)], .0016, '#a4663a', rb=.0006, M=6)
    # notebook: cover, page block, curved pages
    o = np.array([0, -.47, DZ]); g.box(o + (0, 0, .004), (.50, .355, .008), '#8c3f36')
    img = os.path.join(tmp, 'notes.png'); notes(img); n = 40; X = np.linspace(-.236, .236, n); zz = lambda x: .012 + .020 * np.sin(np.clip(np.abs(x) / .236, 0, 1) ** .55 * np.pi * .80); pts = [[(x, y, zz(x)) for x in X] for y in (-.165, .165)]
    mesh('pages', np.array(pts).reshape(-1, 3) + o, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], (0, 0, 0), None, (0, 0, 0), True, img, [((n - 1 - i) / (n - 1), v) for v in (1., 0.) for i in range(n)])
    for y in (-.166, .166): V = [(x, y, z) for z in (.008, None) for x in X]; V = [(x, y, zz(x) - .0004 if z is None else z) for x, y, z in V]; g.add(np.array(V) + o, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], '#e3d6b8')
    for sd in (-1, 1): g.box(o + (sd * .236, 0, .5 * (.008 + zz(.236))), (.002, .33, zz(.236) - .008), '#e3d6b8')
    # mug
    m = np.array([-.42, -.70, DZ]); g.lathe([(0, 0), (.040, 0), (.046, .006), (.047, .100), (.041, .100), (.040, .082), (0, .082)], m, '#f6ecd8'); g.lathe([(0, 0), (.0395, 0), (.0395, .0015), (0, .0016)], m + (0, 0, .0825), '#6b3f2a'); a = np.linspace(-1.35, 1.35, 16); g.tube(m + np.c_[-.045 - .032 * np.cos(a), 0 * a, .052 + .034 * np.sin(a)], .0075, '#f6ecd8', up=(0, 1, 0)); g.lathe([(.0475, 0), (.0482, 0), (.0482, .018), (.0475, .018)], m + (0, 0, .045), '#d9764a')
    # laptop: base towards him, lid leaning away, our diamond on the back
    c = np.array([.56, -.60, DZ]); y = .62; rx = np.array([np.cos(y), np.sin(y), 0]); ry = np.array([-np.sin(y), np.cos(y), 0]); uz = np.array([0, 0, 1.]); P = lambda a, b, z=0.: c + rx * a + ry * b + uz * z
    def slab(col, a0, a1, b0, b1, z0, z1, f_=P, **k): V = [f_(a, b, z) for a in (a0, a1) for b in (b0, b1) for z in (z0, z1)]; g.add(V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], col, **k)
    slab('#cfd3d8', -.175, .175, -.12, .12, .004, .018); slab('#3a3f4e', -.155, .155, -.085, .035, .018, .0195)
    for i in range(13):
        for j in range(5): slab('#565c6e', -.152 + i * .0236, -.131 + i * .0236, -.081 + j * .0232, -.061 + j * .0232, .0195, .0225)
    slab('#b9bec5', -.05, .05, .048, .108, .018, .0188); tl = np.deg2rad(18); Q = lambda a, b, z=0.: P(a, -.12 - b * np.sin(tl) - z * np.cos(tl), .016 + b * np.cos(tl) - z * np.sin(tl)); slab('#c3c8ce', -.175, .175, 0, .232, 0, .009, Q); slab('#bfe6f2', -.166, .166, .008, .222, -.0012, 0, Q, prp=(.9, 0, 0))
    g.add([Q(*q, .0105) for q in ((0, .150), (.024, .116), (0, .082), (-.024, .116))], [(0, 1, 2, 3)], '#ffffff', prp=(1, 0, 0))
    # lamp: base, two arms, shade
    b = np.array([-.80, -.34, DZ]); g.lathe([(0, 0), (.088, 0), (.090, .012), (.080, .024), (.02, .032), (0, .032)], b, '#d9a441', prp=(0, .9, 0)); j1 = b + (-.06, .03, .33); j2 = LAMP + (-.045, .03, .085)
    for a_, e_ in ((b + (0, 0, .03), j1), (j1, j2)): d = nrm(np.cross(e_ - a_, (0, 1, 0))) * .011; g.cyl(a_ + d, e_ + d, .0065, '#8c6a2c'); g.cyl(a_ - d, e_ - d, .0065, '#8c6a2c')
    for p in (j1, j2): g.cyl(p + (0, -.018, 0), p + (0, .018, 0), .020, '#d9a441', prp=(0, .9, 0))
    ax = nrm(AIM - LAMP); prof = ((-.075, .0), (-.075, .026), (-.045, .040), (.005, .088), (.055, .112), (.062, .112), (.052, .104), (.0, .078), (-.03, .030)); a = np.linspace(0, 2 * np.pi, 34, endpoint=False); s1 = nrm(np.cross(ax, (0, 1, 0))); s2 = np.cross(ax, s1); V = [LAMP + ax * z + (s1 * np.cos(q) + s2 * np.sin(q)) * r for z, r in prof for q in a]; F = grid_faces(len(prof), 34); col = [hexc('#2f6f86') if i // 34 < 5 else hexc('#ffe9b0') for i in range(len(F))]
    g.add(V, F, '#2f6f86', smooth=True); g.c[-len(F):] = col; g.p[-len(F):] = [(0, 0, 0) if i // 34 < 5 else (.8, 0, 0) for i in range(len(F))]; q = np.linspace(-np.pi / 2, np.pi / 2, 14); g.lathe([(.036 * np.cos(t), .036 * np.sin(t)) for t in q], LAMP + ax * .030, '#fffbe6', prp=(1, 0, 0))
    lamps = [(LAMP + ax * .16, (1.0, .74, .40), .42, .34), (P(0, .1, .16), (.55, .85, 1.0), .22, .45), ((-1.0, .9, 1.5), (.50, .45, .95), .6, .18)]
    g.build('study'); return lamps
