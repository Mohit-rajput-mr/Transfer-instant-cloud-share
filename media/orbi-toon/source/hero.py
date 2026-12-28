"""Our own anime hero, built from curves: shaped face (cheekbones, jaw, pointed chin), drawn eyes, hair locks, hexagon goggles.
Head space: x = the hero's left, -y = forward, z = up; about 0.85 high, scaled by HS."""
import numpy as np, bpy
from toon import *
from mathutils import Matrix, Euler
HS = .44
I = np.interp
ZK = [-.388, -.378, -.350, -.30, -.22, -.12, 0, .12, .24, .33, .40, .445]
WK = [0, .052, .108, .172, .234, .274, .292, .302, .292, .245, .155, 0]          # half width
FK = [-.225, -.262, -.285, -.292, -.292, -.290, -.284, -.300, -.285, -.225, -.125, .0]  # front line
BK = [-.20, -.14, -.06, .04, .12, .20, .27, .305, .285, .225, .13, .02]            # back line
SK = [2, 2, 2.0, 2.1, 2.3, 2.5, 2.6, 2.4, 2.2, 2.1, 2, 2]                          # squareness: gives the cheek / jaw its edge
_zz = np.linspace(ZK[0], ZK[-1], 200)
def _sm(K, g=5): v = I(_zz, ZK, K); k = np.exp(-(np.arange(-15, 16) / g) ** 2 / 2); k /= k.sum(); return np.convolve(np.pad(v, 15, 'edge'), k, 'valid')
_W, _F, _B, _S = _sm(WK, 4), _sm(FK, 5), _sm(BK, 5), _sm(SK)
_W *= np.sqrt(np.clip((_zz - ZK[0]) / .012, 0, 1)) * np.sqrt(np.clip((ZK[-1] - _zz) / .03, 0, 1))
def prof(z): return [np.interp(z, _zz, k) for k in (_W, _F, _B, _S)]
def nose(x, z): return .040 * np.exp(-(x / .020) ** 2) * np.interp(z, [-.175, -.158, -.145, -.05, .02], [0, .75, 1, .12, 0])
def front(x, z, lift=0.):
    w, f, b, s = prof(z); c = f * .35 + b * .65 if False else (f + b) / 2; q = np.clip(np.abs(x) / np.maximum(w, 1e-4), 0, .999)
    return np.stack(np.broadcast_arrays(x, c - (c - f) * (1 - q ** s) ** (1 / s) - nose(x, z) - lift, z), -1)
def shell(th, z, grow=0.):                                                     # th: 0 = front, +90 = hero's left
    w, f, b, s = prof(z); c = (f + b) / 2; d = (b - f) / 2; e = 2 / s
    sx, cy = np.sin(th), np.cos(th); x = np.sign(sx) * np.abs(sx) ** e * (w + grow); y = c - np.sign(cy) * np.abs(cy) ** e * (d + grow)
    return np.stack(np.broadcast_arrays(x, y - np.where(cy > 0, nose(x, z), 0), z), -1)
def bez(ps, n):
    t = np.linspace(0, 1, n)[:, None]; ps = [np.asarray(p, float)[None] for p in ps]
    while len(ps) > 1: ps = [a * (1 - t) + b * t for a, b in zip(ps, ps[1:])]
    return ps[0]

BOY = dict(skin='#f3c19c', blush='#ec9a80', hair='#27304f', hair2='#e8743a', iris='#1f9aa0', iris2='#8df0df', brow='#1c2238', jacket='#d9572b', jacket2='#8f3420', shirt='#2b3350', trousers='#4b5647', shoe='#f0e6d2', sole='#c84f2a', strap='#5a3a2a', brass='#e0a63c', lens='#58bff2', scarf='#1f8f8c', style='boy')
GIRL = dict(BOY, hair='#d9d3ea', hair2='#e2557a', iris='#8a4fd0', iris2='#f2a6ff', brow='#8d84ad', jacket='#2f6f8f', jacket2='#1d4560', scarf='#f2b33d', trousers='#3a3450', shirt='#f0ead8', lens='#ff6f8d', brass='#c9ced8', strap='#3b3550', style='girl')

class Hero:
    N1 = 22
    def __init__(s, cfg=BOY):
        s.c = {k: hexc(v) if str(v).startswith('#') else v for k, v in cfg.items()}; s.o = {}; s.hl = []; c = s.c
        s.skin = newlid(); s.hp = (0, 0, .9)
        zs = ZK[0] + (ZK[-1] - ZK[0]) * (1 - np.cos(np.linspace(0, np.pi, 56))) / 2; th = np.linspace(0, 2 * np.pi, 72, endpoint=False)
        s.head('face', shell(th[None], zs[:, None]).reshape(-1, 3), grid_faces(56, 72), c['skin'], s.skin)
        for sd in (-1, 1):                                                     # ears
            P = bez([(sd * .285, .03, -.13), (sd * .33, .07, -.05), (sd * .335, .10, .05), (sd * .29, .06, .06)], 12); w = np.sin(np.linspace(0.05, 3.09, 12)) ** .6
            s.head(f'ear{sd}', tube(P, .022 * w + .002, .050 * w + .002, up=(0, 1, 0), M=14), tube_faces(12, 14), c['skin'], s.skin)
        s.features(); s.hair(); s.goggles(); s.body()
    # -------------------------------------------------- helpers
    def head(s, k, V, F, col, lid=None, prp=None, smooth=True):
        o = s.o[k] = mesh(k, V, F, col, lid, s.hp if prp is None else prp, smooth); s.hl.append(o); return o
    def strip(s, k, col, n=26, m=5, lid='skin', prp=None):
        s.head(k, np.random.rand(n * m, 3) * .01, grid_faces(n, m, False), col, s.skin if lid == 'skin' else lid, prp); s.o[k]['n'], s.o[k]['m'] = n, m
    def sets(s, k, x, lo, hi, lift):
        n, m = s.o[k]['n'], s.o[k]['m']; hi = np.maximum(hi, lo); f = np.linspace(0, 1, m)[None]; z = lo[:, None] * (1 - f) + hi[:, None] * f
        setv(s.o[k], front(np.repeat(x[:, None], m, 1), z, lift).reshape(-1, 3))
    # -------------------------------------------------- face
    def features(s):
        c = s.c
        for e in 'LR':
            s.strip('white' + e, (.985, .975, .97), prp=(.35, 0, .9)); s.strip('wsh' + e, (.70, .70, .84), m=3); s.strip('iris' + e, tuple(np.array(c['iris']) * .55)); s.strip('irisb' + e, c['iris']); s.strip('irisc' + e, c['iris2'], prp=(.5, 0, .9))
            s.strip('pup' + e, (.05, .04, .09)); s.strip('hiA' + e, (1, 1, 1), prp=(1, 0, .9)); s.strip('hiB' + e, (1, 1, 1), prp=(1, 0, .9))
            s.strip('lash' + e, (.07, .05, .10), 40, 3); s.strip('low' + e, (.32, .16, .16), 26, 3); s.strip('crease' + e, tuple(np.array(c['skin']) * (.66, .52, .5)), 26, 3)
            s.strip('brow' + e, c['brow'], 26, 3); s.strip('blush' + e, c['blush'], 26, 4)
        s.strip('mouth', (.36, .08, .12), 34, 5); s.strip('teeth', (.98, .96, .93), 34, 3); s.strip('tongue', (.90, .42, .42), 26, 4); s.strip('lip', (.30, .11, .12), 34, 3); s.strip('under', tuple(np.array(c['skin']) * (.72, .55, .52)), 20, 3)
    def face(s, blinkL=0., blinkR=0., look=(0, 0), wide=0., happy=0., browup=0., browtilt=0., mouth=0., mw=1., smile=.5, iris=1.):
        girl = s.c['style'] == 'girl'; EX, EZ, A = .130, -.052, .080
        for e, sd in (('L', 1), ('R', -1)):
            bl = blinkL if e == 'L' else blinkR; u = np.linspace(-1, 1, 26)          # u: -1 inner corner, +1 outer corner
            H = .083 * (1 + .22 * wide)
            up = lambda u: EZ + H * (1 - np.abs(u * .96 + .10) ** 2.3) * 1.02 + .012 * u - .004
            lo = lambda u: EZ - .058 * (1 - np.abs(u * .97 - .08) ** 2.6) + .012 * u + .042 * happy * (1 - u * u)
            shut = lambda u: EZ - .036 + .012 * u + (.034 * happy - .010) * (1 - u * u)
            U = lambda u: np.maximum(up(u) * (1 - bl) + shut(u) * bl, 0 * u - 9); L = lambda u: np.minimum(lo(u) * (1 - bl) + shut(u) * bl, U(u))
            X = lambda u: sd * (EX + A * u)
            s.sets('white' + e, X(u), L(u), U(u), .002); s.sets('wsh' + e, X(u), np.maximum(L(u), U(u) - .022), U(u), .0026)
            ix, iz = look[0] * .034 * sd - .06 * 0, EZ + .004 + look[1] * .022; a, b = .050 * iris, .070 * iris
            def disc(k, cx, cz, ra, rb, lift, z0=None, z1=None, n=26):
                q = np.sin(np.linspace(-np.pi / 2, np.pi / 2, n)); x = cx + ra * q; h = rb * np.sqrt(np.maximum(0, 1 - q * q)); uu = np.clip((x - 0) / A, -1, 1); l, t = cz - h, cz + h
                if z0 is not None: l = np.maximum(l, z0(q))
                if z1 is not None: t = np.minimum(t, z1(q))
                l, t = np.clip(l, L(uu), U(uu)), np.clip(t, L(uu), U(uu)); s.sets(k + e, sd * (EX + A * uu), l, t, lift)
            disc('iris', ix, iz, a, b, .0040); disc('irisb', ix, iz, a * .90, b * .90, .0048, z1=lambda q: iz + .012 - .02 * q * q); disc('irisc', ix, iz - .012, a * .70, b * .70, .0056, z1=lambda q: iz - .020 - .012 * (1 - q * q))
            disc('pup', ix, iz + .004, a * .46, b * .50, .0064); hx = -.021 * sd * 1.0
            disc('hiA', ix + hx, iz + .031, .0165, .020, .0072); disc('hiB', ix - hx * .9, iz - .034, .0085, .0095, .0072)
            v = np.linspace(-1.04, 1.16, 40); vv = np.clip(v, -1, 1); over = np.clip(v - 1, 0, 1); T = (.0125 + .0125 * np.clip(vv + .3, 0, 1.3)) * np.clip((v + 1.04) / .25, 0, 1) * np.clip((1.16 - v) / .16, 0, 1) * (1 + .15 * girl)
            zb = U(vv) - .002 + over * (.10 if girl else .06) * (1 - 1.4 * bl); s.sets('lash' + e, X(v), zb - T * .25, zb + T, .0082)
            w = np.linspace(-.35, .92, 26); s.sets('low' + e, X(w), L(w) - .0052 * np.sin((w + .35) / 1.27 * np.pi), L(w) + .0005, .0078)
            w = np.linspace(-.55, .85, 26); zc = U(w) + .026 + .004 * w; s.sets('crease' + e, X(w), zc, zc + .0042 * np.sin((w + .55) / 1.4 * np.pi) * (1 - bl), .0030)
            w = np.linspace(-1, 1, 26); zb = EZ + .150 + .034 * browup + .012 * (1 - w * w) + (.020 + .05 * browtilt) * w * (1 if w is not None else 1) - .030 * np.clip(w - .35, 0, 1); T = (.0175 if not girl else .012) * (1 - np.clip(w, -1, 1) * .55) * np.clip((1.0 - w) / .35, .06, 1) * np.clip((w + 1.03) / .08, 0, 1)
            s.sets('brow' + e, sd * (EX + .004 + .088 * w), zb - T / 2, zb + T / 2, .0095)
            w = np.linspace(-1, 1, 26); h = .017 * np.sqrt(np.maximum(0, 1 - w * w)); s.sets('blush' + e, sd * (.182 + .040 * w), -.156 - h + .01 * w, -.156 + h + .01 * w, .0012)
        MZ, w = -.250, np.linspace(-1, 1, 34); W = .060 * mw; cv = .020 * smile * (w * w - .35); op = .075 * mouth
        top = MZ + cv + .004 * mouth; bot = top - op * np.sqrt(np.maximum(0, 1 - np.abs(w) ** 2.4)); x = W * w
        s.sets('mouth', x, bot, top, .002); s.sets('teeth', x * .90, np.maximum(bot, top - .017 * min(1, mouth * 2.2)), top, .003)
        q = np.linspace(-1, 1, 26); yb = np.interp(q * .62 * W, x, bot); s.sets('tongue', q * .62 * W, yb, np.minimum(yb + op * .42 * np.sqrt(np.maximum(0, 1 - q * q)), np.interp(q * .62 * W, x, top)), .0032)
        T = .0062 * np.sqrt(np.maximum(0.02, 1 - w ** 4)); s.sets('lip', x * 1.04, top - T * .35, top + T * .65, .0042)
        q = np.linspace(-1, 1, 20); s.sets('under', q * .022, MZ - .034 - op * .9 - .0022 * (1 - q * q), MZ - .034 - op * .9 + .0016 * (1 - q * q), .0015)
    # -------------------------------------------------- hair
    def lock(s, k, pts, w, th=.45, col=None, up=(0, -1, 0), n=46, spike=False):
        M = 36; t = np.linspace(0, 1, n); P = bez(pts, n); prof_ = np.interp(t, [0, .2, .5, .8, 1], [.95, 1, .74, .34, 0.0]) if spike else np.interp(t, [0, .10, .38, .72, .92, 1], [.45, .72, 1, .68, .24, 0.0]); prof_ = np.convolve(np.pad(prof_, 3, 'edge'), np.ones(7) / 7, 'valid'); prof_[-1] = 0
        V = tube(P, w * prof_, w * th * prof_, up=up, M=M, sq=1.45)
        # painted shine: a band of tapering strokes across the outer side of the lock
        i, j = np.mgrid[0:n, 0:M]; tc, a = i / (n - 1), j / M; q = (a - .04) / .42; seed = len(s.hl) * 1.7; saw = lambda x: 2 * np.abs(x % 1 - .5)
        mid = (.36 if spike else .44) + .035 * np.sin(seed); hw = (.020 + .075 * saw(q * 2.5 + seed)) * np.clip(np.sin(np.clip(q, 0, 1) * np.pi), 0, 1) ** .5
        g = np.where((q > 0) & (q < 1), np.clip(.5 + 4 * (hw - np.abs(tc - mid)), 0, .6), 0); pr = np.dstack([0 * tc, g, 0 * tc + .9]).reshape(-1, 3); s.head(k, V, tube_faces(n, M), col or s.c['hair'], None, pr)
    def hair(s):
        c = s.c; zs = np.linspace(-.20, ZK[-1], 34); th = np.linspace(0, 2 * np.pi, 60, endpoint=False)      # scalp under the locks
        lim = np.interp(np.abs((th + np.pi) % (2 * np.pi) - np.pi), [0, .9, 1.35, 1.75, 2.2, 3.15], [.235, .19, .04, -.12, -.20, -.22])
        Z = np.maximum(zs[:, None], lim[None]); V = shell(th[None], Z, .028); V[..., 2] += .02 * (Z > .3); s.head('scalp', V.reshape(-1, 3), grid_faces(34, 60), tuple(np.array(c['hair']) * .8), None, (0, 0, .9))
        r = np.random.default_rng(4); i = 0
        def add(pts, w, **k):
            nonlocal i; s.lock(f'lock{i}', pts, w, **k); i += 1
        if c['style'] == 'boy':
            # fringe: swept to the hero's left, tips at brow height, one copper lock
            for x0, x1, x2, z2, w, hot in ((-.14, -.27, -.300, -.02, .052, 0), (-.10, -.21, -.225, .045, .060, 0), (-.05, -.11, -.120, .055, .066, 0), (.00, -.01, -.005, .030, .068, 0), (.05, .10, .125, .060, .066, 1), (.10, .20, .225, .040, .060, 0), (.14, .28, .305, -.03, .052, 0)):
                add([(x0, -.13, .43), (x1 * .85, -.36, .42), (x1, -.40, .20), (x2, -.315 + .25 * max(0, abs(x2) - .2), z2)], w, col=c['hair2'] if hot else None)
            for sd in (-1, 1):                                                                             # in front of the ears
                add([(sd * .24, -.10, .30), (sd * .355, -.17, .22), (sd * .335, -.16, .02), (sd * .285, -.185, -.13)], .046, up=(sd, 0, 0)); add([(sd * .25, .02, .30), (sd * .40, .0, .20), (sd * .375, .02, .0), (sd * .32, -.02, -.10)], .055, up=(sd, 0, 0))
            # crown and back: big swept spikes, larger towards the hero's left so the outline is lopsided on purpose
            for a, el, L, w in ((-168, -30, .28, .085), (168, -32, .30, .085), (-138, -16, .32, .09), (138, -16, .36, .09), (-108, 4, .32, .09), (110, 4, .40, .10), (180, -6, .42, .12), (-148, 16, .42, .12), (148, 14, .48, .12), (-92, 30, .34, .11), (90, 30, .44, .12), (180, 28, .50, .14), (-122, 44, .40, .125), (122, 42, .52, .14), (-62, 56, .32, .11), (60, 54, .44, .125), (168, 60, .50, .15), (-15, 68, .32, .115), (35, 70, .40, .12), (110, 74, .46, .14)):
                a, el = np.deg2rad(a), np.deg2rad(el); d = np.array([np.sin(a) * np.cos(el), -np.cos(a) * np.cos(el), np.sin(el)]); b = np.array([0, .02, .10]) + d * (.20, .22, .25); e1 = nrm(d * .30 + np.array([.62, .40, .16]))
                add([b, b + d * L * .42, b + d * L * .55 + e1 * L * .30, b + d * L * .52 + e1 * L * .82 + np.array([0, 0, -.05 * L])], w, th=.60, up=nrm(d + (0, 0, .2)), spike=True)
        else:
            for x0, x1, x2, z2, w, hot in ((-.12, -.25, -.285, -.02, .058, 0), (-.08, -.18, -.200, .035, .062, 0), (-.03, -.09, -.105, .040, .064, 0), (.02, .02, .000, .045, .064, 0), (.06, .11, .115, .035, .064, 0), (.10, .20, .215, .020, .060, 1), (.13, .27, .295, -.04, .056, 0)):
                add([(x0, -.13, .43), (x1 * .85, -.36, .42), (x1, -.40, .20), (x2, -.315 + .25 * max(0, abs(x2) - .2), z2)], w, col=c['hair2'] if hot else None)
            for sd in (-1, 1): add([(sd * .22, -.12, .34), (sd * .38, -.20, .22), (sd * .355, -.21, -.10), (sd * .27, -.25, -.40)], .060, up=(sd, -.4, 0))
            for a in np.linspace(-150, 150, 13):                                                           # sharp-cut bob, longer towards the front
                if abs(a) < 62: continue
                a_ = np.deg2rad(a); d = np.array([np.sin(a_), -np.cos(a_), 0]); q = np.interp(abs(a), [62, 100, 180], [-.36, -.32, -.24]); b = np.array([0, .02, 0])
                add([b + d * .16 + (0, 0, .42), b + d * .42 + (0, 0, .34), b + d * .43 + (0, 0, -.02), b + d * .30 + (0, 0, q)], .082, up=d, th=.40)
            add([(0, .16, .42), (0, .44, .34), (0, .44, 0), (0, .29, -.24)], .09, up=(0, 1, 0)); 
            for a in (-70, -25, 25, 70, 130, 180, -130): a_ = np.deg2rad(a); d = np.array([np.sin(a_), -np.cos(a_), 0]); add([(0, .03, .455), np.array([0, .03, .50]) + d * .16, np.array([0, .02, .44]) + d * .30, np.array([0, .02, .22]) + d * .385], .085, up=(0, 0, 1) if False else d, th=.35)
            add([(.02, .05, .46), (.05, .08, .56), (.12, .02, .60), (.20, -.02, .54)], .022, up=(0, 1, 0))      # one stubborn hair
    # -------------------------------------------------- hexagon goggles pushed up on the hair
    def goggles(s):
        c = s.c; a = np.linspace(0, 2 * np.pi, 64, endpoint=False); G = np.array([0, .015, .265]); tilt = np.deg2rad(-13); R = np.array([[1, 0, 0], [0, np.cos(tilt), -np.sin(tilt)], [0, np.sin(tilt), np.cos(tilt)]])
        P = np.c_[.345 * np.sin(a), .010 - .385 * np.cos(a), 0 * a] @ R.T + G; s.head('strap', tube(P, .012, .034, up=R @ (0, 0, 1), M=12, sq=4, closed=True), tube_faces(64, 12, True), c['strap'])
        for sd in (-1, 1):
            C = np.array([sd * .128, -.405, .015]); ang = sd * .30; rx = np.array([np.cos(ang), np.sin(ang), 0]); rz = np.array([0, .0, 1]); out = np.array([np.sin(ang), -np.cos(ang), 0])
            hx = lambda r, k=0.: np.array([C + rx * r * np.cos(q) + rz * r * .86 * np.sin(q) + out * k for q, r in ((q_, r * (.866 / np.cos((q_ + 1e-6) % (np.pi / 3) - np.pi / 6)) ** .92) for q_ in np.linspace(0, 2 * np.pi, 24, endpoint=False))]) @ R.T + G
            lidf = newlid(); n = 24
            ring = np.concatenate([hx(.118, -.03), hx(.128, .012), hx(.120, .034), hx(.096, .036), hx(.092, .016)]); s.head(f'gog{sd}', ring, grid_faces(5, n), c['brass'], lidf, (0, 1, .9), False)
            pt = np.concatenate([hx(.093, .018), hx(.05, .026), hx(.001, .028)]); s.head(f'lens{sd}', pt, grid_faces(3, n), c['lens'], None, (.30, 1, .9))
            def shine(k, x0, x1, w):                                                                       # drawn glass glints
                q = [(x0, .060), (x0 + w, .060), (x1 + w, -.050), (x1, -.050)]; s.head(k, np.array([C + rx * x + rz * z + out * .034 for x, z in q]) @ R.T + G, [(0, 1, 2, 3)], (1, .97, .88), None, (1, 0, 0), False)
            shine(f'gl{sd}', .005, -.045, .022); shine(f'gm{sd}', .042, -.004, .009)
        P = bez([(-.022, -.425, .02), (0, -.445, .03), (.022, -.425, .02)], 8) @ R.T + G; s.head('bridge', tube(P, .016, .016, up=(0, 0, 1), M=10), tube_faces(8, 10), c['brass'], None, (0, 1, .9))
    # -------------------------------------------------- body
    def part(s, k, n, col, M=20, closed=False, prp=(0, 0, .9), lid=None, smooth=True):
        s.o[k] = mesh(k, np.random.rand(n * M, 3), tube_faces(n, M, closed), col, lid, prp, smooth); s.o[k]['M'] = M
    def body(s):
        c = s.c; n = s.N1; sk = s.skin
        s.part('torso', 30, c['shirt'], 40); s.part('jacket', 30, c['jacket'], 40); s.part('neck', 8, c['skin'], 20, lid=sk); s.part('hem', 40, c['jacket2'], 12, True); s.part('zipL', 14, c['brass'], 8); s.part('zipR', 14, c['brass'], 8); s.part('collar', 34, c['jacket2'], 12)
        s.part('scarf', 40, c['scarf'], 14, True); s.part('scarf2', 40, tuple(np.array(c['scarf']) * .9), 14, True); s.part('tail1', 18, c['scarf'], 12); s.part('tail2', 18, tuple(np.array(c['scarf']) * .92), 12); s.part('belt', 40, c['strap'], 12, True); s.part('buckle', 4, c['brass'], 12, prp=(0, 1, .9)); s.part('hips', 14, c['trousers'], 30, lid=(tl := newlid()))
        for e in 'LR':
            s.part('leg' + e, n + 6, c['trousers'], 24, lid=tl); s.part('fold' + e, 26, tuple(np.array(c['trousers']) * 1.25), 10, True); s.part('pock' + e, 6, tuple(np.array(c['trousers']) * 1.10), 16)
            s.part('arm' + e, n + 6, c['jacket'], 22); s.part('cuff' + e, 26, c['jacket2'], 10, True); s.part('band' + e, 26, c['shoe'], 10, True); s.part('shoe' + e, 20, c['shoe'], 24); s.part('sole' + e, 20, c['sole'], 24); s.part('sock' + e, 6, c['shirt'], 16); s.part('toe' + e, 9, c['sole'], 20)
            for i in range(3): s.part(f'lace{e}{i}', 8, c['jacket2'], 6)
            hl = newlid(); s.part('palm' + e, 12, c['skin'], 18, lid=hl)
            for i in range(5): s.part(f'fin{e}{i}', 11, c['skin'], 12, lid=hl)
    def T(s, k, P, ra, rb=None, up=(0, 0, 1), sq=2., closed=False): setv(s.o[k], tube(P, ra, rb, up, s.o[k]['M'], sq, closed))
    def hand(s, e, w, d, pn, curl, spread=.3, thumb=.4, sc=1.):
        """w wrist, d towards the fingers, pn where the palm looks, curl 0 open .. 1 fist (one value or five)"""
        d = nrm(d); pn = nrm(pn - d * np.dot(pn, d)); sd = np.cross(d, pn) * (1 if e == 'L' else -1); z = sc * .112; curl = np.broadcast_to(curl, 5)
        t = np.linspace(0, 1, 12); s.T('palm' + e, w + d * z * (t[:, None] * .86 - .08), z * np.interp(t, [0, .06, .3, .7, .93, 1], [.0, .24, .36, .42, .36, 0]), z * np.interp(t, [0, .06, .4, .9, 1], [0, .19, .20, .15, 0]), up=pn, sq=2.6)
        for i in range(5):
            if i == 0: b = w + d * z * .20 - sd * z * .30; dr = nrm(d * (.55 + .3 * curl[0]) - sd * (.95 - .6 * curl[0]) + pn * (.25 + .5 * curl[0])); L, r = z * .62, z * .118
            else:
                o = (i - 2.5) / 1.5; b = w + d * z * (.70 - .05 * abs(o)) + sd * z * .275 * o; dr = nrm(d + sd * o * spread * (1 - curl[i]) * .5); L, r = z * (.80, .88, .82, .66)[i - 1], z * .098
            P = [b]; q = dr; ax = nrm(np.cross(dr, pn))
            for k in range(10):
                a = curl[i] * (.30 if i else .12) * (1.25 if k in (2, 3, 6, 7) else .55); q = q * np.cos(a) + np.cross(ax, q) * np.sin(a); P.append(P[-1] + q * L / 10)
            g = np.array([0, .12, .25, .4, .55, .7, .82, .90, .955, .988, 1]); P = np.array(P); P = np.stack([np.interp(g, np.linspace(0, 1, 11), P[:, k]) for k in range(3)], 1); s.T(f'fin{e}{i}', P, r * np.array([.9, 1, 1, .97, .98, .97, .95, .86, .64, .34, 0]), up=pn)
    @staticmethod
    def ik(a, c, l1, l2, pole):
        v = c - a; d = min(np.linalg.norm(v), (l1 + l2) * .9995); u = nrm(v); x = (d * d + l1 * l1 - l2 * l2) / (2 * d); h = np.sqrt(max(0, l1 * l1 - x * x)); p = nrm(pole - u * np.dot(pole, u)); return a + u * x + p * h, a + u * d
    @staticmethod
    def limb(a, b, c, n, bend=.22):
        t = np.linspace(0, 1, 90); L = np.where(t[:, None] < .5, a + (b - a) * t[:, None] * 2, b + (c - b) * (t[:, None] * 2 - 1)); k = int(90 * bend) | 1; pad = np.concatenate([L[:1] + (L[:1] - L[1:2]) * np.arange(k // 2, 0, -1)[:, None], L, L[-1:] + (L[-1:] - L[-2:-1]) * np.arange(1, k // 2 + 1)[:, None]])
        S = np.stack([np.convolve(pad[:, i], np.ones(k) / k, 'valid') for i in range(3)], 1); return np.stack([np.interp(np.linspace(0, 1, n), t, S[:, i]) for i in range(3)], 1)
    def pose(s, pos=(0, 0), yaw=0., hip=.735, sway=0., lean=.0, side=0., twist=0., hyaw=0., hpitch=0., hroll=0., feet=None, hands=None, wind=(0, 0, 0), t=0., face={}):
        """feet / hands in body space (left, forward, up); hands = {e: dict(p, d, n, curl, pole)}"""
        cy, sy = np.cos(yaw), np.sin(yaw); f = np.array([sy, -cy, 0]); l = np.array([cy, sy, 0]); u = np.array([0, 0, 1.]); R0 = np.array([pos[0], pos[1], 0.]); W = lambda p: R0 + l * p[0] + f * p[1] + u * p[2]; D = lambda p: l * p[0] + f * p[1] + u * p[2]
        # spine: s = 0 jacket hem .. 1 neck
        hc = W((sway, 0, hip)); sp = np.linspace(0, 1, 30); an = lean * (.4 + 1.1 * sp); sb = side * (.3 + 1.1 * sp); stp = (f * np.sin(an)[:, None] + l * np.sin(sb)[:, None] + u * (np.cos(an) * np.cos(sb))[:, None]) * (.445 / 29); C = hc + u * .02 + np.concatenate([[np.zeros(3)], np.cumsum(stp[1:], 0)])
        cen = lambda q: np.stack([np.interp(q, sp, C[:, i]) for i in range(3)], -1); ct, st = np.cos(twist), np.sin(twist); tl, tf = (lambda q: nrm(l * np.cos(twist * q) - f * np.sin(twist * q))), (lambda q: nrm(f * np.cos(twist * q) + l * np.sin(twist * q)))
        RA = lambda q: np.interp(q, [0, .2, .5, .78, .90, .97, 1], [.148, .143, .152, .168, .148, .085, .062]); RB = lambda q: np.interp(q, [0, .2, .5, .78, .90, .97, 1], [.112, .106, .114, .116, .100, .070, .055])
        def surf(a, q, off=0.):                                                                            # a: 0 = front, + = hero's left
            a, q = np.broadcast_arrays(np.asarray(a, float), np.asarray(q, float)); L = np.array([tl(x) for x in q.ravel()]).reshape(q.shape + (3,)); F_ = np.array([tf(x) for x in q.ravel()]).reshape(q.shape + (3,)); return cen(q) + L * ((RA(q) + off) * np.sin(a))[..., None] + F_ * ((RB(q) + off) * np.cos(a))[..., None]
        M = 40; th = np.linspace(0, 2 * np.pi, M, endpoint=False); q = np.linspace(0, 1, 30); g = np.ones(30); g[0] = g[-1] = 0
        V = surf(th[None], q[:, None], 0); V[0] = C[0]; V[-1] = C[-1]; setv(s.o['torso'], V.reshape(-1, 3))
        # open jacket: same body, a little bigger, edges folded back at the front opening
        op = np.interp(q, [0, .25, .6, .85, 1], [.62, .50, .46, .52, .62])[:, None]; tt = np.linspace(0, 1, M)[None]; wob = .006 * np.sin(q[:, None] * 17 + tt * 9)
        ang = op + (2 * np.pi - 2 * op) * tt; off = .024 * np.sin(np.pi * np.clip(tt, 0, 1)) ** .25 + .010 * np.interp(q, [0, .12, .3], [1.5, .6, 0])[:, None] + wob * np.sin(np.pi * tt); V = surf(ang, np.repeat(q[:, None] * .97, M, 1), off); setv(s.o['jacket'], V.reshape(-1, 3))
        a = np.linspace(.60, 2 * np.pi - .60, 40); s.T('hem', surf(np.r_[a], np.full(40, .012), .032), np.r_[.004, np.full(38, .017), .004], np.r_[.004, np.full(38, .026), .004], up=u, sq=3)
        for k, sg in (('zipL', 1), ('zipR', -1)): z = np.linspace(.02, .86, 14); s.T(k, surf(sg * np.interp(z, [0, .25, .6, .85, 1], [.62, .50, .46, .52, .62]), z, .012), .006, .006, up=f)
        a = np.linspace(.50, 2 * np.pi - .50, 34); e_ = np.sin(np.linspace(0, np.pi, 34)) ** .4; s.T('collar', surf(a, np.full(34, .90), .012) + u * (.030 * e_)[:, None], .012 * e_ + .002, .040 * e_ + .002, up=u, sq=3)
        a = np.linspace(0, 2 * np.pi, 40, endpoint=False); nb, nd = C[-1], nrm(C[-1] - C[-3])
        for k, r, h, rr, ph in (('scarf', .094, -.012, .034, 0), ('scarf2', .082, .026, .029, 1.7)): s.T(k, nb + tl(1) * (r * np.sin(a))[:, None] + tf(1) * (r * .92 * np.cos(a))[:, None] + u * (h + .010 * np.cos(a * 1 + 2.6) + .004 * np.sin(3 * a + ph))[:, None], rr * (1 + .13 * np.sin(5 * a + ph)), rr * (1.05 + .1 * np.sin(4 * a + ph)), up=u, closed=True)
        w0 = np.asarray(wind, float)
        for k, sd, L, ph in (('tail1', .55, .34, 0), ('tail2', .95, .27, 1.3)):
            b = nb + tl(1) * .085 * np.sin(sd + 2.2) + tf(1) * .085 * np.cos(sd + 2.2) + u * -.02; P = [b]; dr = nrm(-f * .75 + l * .25 + u * -.35)
            for j in range(17): x = (j + 1) / 17; g_ = nrm(-f * .22 + l * .10 * sd - u + w0 * (1.2 + x) + l * .16 * np.sin(t * 5.2 - x * 4.2 + ph) + f * .10 * np.sin(t * 4.1 - x * 3.6 + ph)); dr = nrm(dr * (1 - min(1, x * 2.2)) + g_ * min(1, x * 2.2)); P.append(P[-1] + dr * L / 17)
            r = np.interp(np.linspace(0, 1, 18), [0, .1, .9, 1], [.026, .036, .046, .040]); r[-1] = .0; s.T(k, P, r, r * .22 + .002, up=f * .8 + l * .4, sq=3)
        s.T('neck', np.linspace(nb - u * .05, nb + u * .10 + f * .012, 8), .050)
        s.T('belt', hc + u * .030 + l * (.146 * np.sin(a))[:, None] + f * (.112 * np.cos(a))[:, None], .010, .018, up=u, sq=4, closed=True); s.T('buckle', np.linspace(hc + u * .030 + f * .110, hc + u * .030 + f * .130, 4), [0, .026, .024, 0], [0, .020, .018, 0], up=u, sq=5)
        x = np.linspace(0, 1, 14); s.T('hips', hc + u * (.045 - .165 * x)[:, None], np.interp(x, [0, .06, .5, .85, 1], [0, .136, .152, .13, 0]), np.interp(x, [0, .06, .5, .85, 1], [0, .102, .118, .10, 0]), up=f)
        feet = feet or {}; hands = hands or {}; n = s.N1
        for e, sg in (('L', 1), ('R', -1)):
            F = dict(p=(sg * .095, .0, 0), yaw=sg * .22, pitch=0., w=None); F.update(feet.get(e, {})); hp = hc + l * sg * .078 - u * .045
            fy = yaw + F['yaw'] if F['w'] is None else F['wyaw']; fd = np.array([np.sin(fy), -np.cos(fy), 0]); fl = np.array([np.cos(fy), np.sin(fy), 0]); cp, sp_ = np.cos(F['pitch']), np.sin(F['pitch']); fx = fd * cp + u * sp_; fu = u * cp - fd * sp_
            gp = np.asarray(F['w'], float) if F['w'] is not None else W(F['p']); ank = gp + fu * .088; kn, ank2 = s.ik(hp, ank, .335, .335, fd * .9 + f * .3 + l * sg * .10); G = lambda x, y, z: ank2 - fu * .088 + fx * x + fl * y + fu * z
            P = s.limb(hp, kn, ank2, n, .20); P = np.concatenate([[P[0] + u * .03] * 1, P, [P[-1]] * 1]); N_ = len(P); q = np.linspace(0, 1, N_); r = np.interp(q, [0, .04, .2, .48, .75, .97, 1], [0, .084, .086, .070, .068, .070, 0]) * (1 + .030 * np.sin(q * 46) * np.exp(-((q - .5) / .09) ** 2) + .05 * np.sin(q * 60) * np.exp(-((q - .93) / .07) ** 2))
            P = np.stack([np.interp(np.linspace(0, 1, n + 6), q, P[:, i]) for i in range(3)], 1); s.T('leg' + e, P, np.interp(np.linspace(0, 1, n + 6), q, r), up=f * .98 + l * .02)
            sh = nrm(P[-2] - P[-6]); b1 = nrm(np.cross(sh, l)); b2 = np.cross(sh, b1); a_ = np.linspace(0, 2 * np.pi, 26, endpoint=False); s.T('fold' + e, P[-2] + b1 * (.066 * np.cos(a_))[:, None] + b2 * (.066 * np.sin(a_))[:, None], .010, .020, up=sh, sq=3, closed=True)
            m = P[9]; ax = nrm(P[11] - P[7]); od = nrm(l * sg - ax * np.dot(l * sg, ax)); s.T('pock' + e, [m + od * x for x in (.03, .066, .086, .092, .092, .092)], [0, .040, .042, .039, .02, 0], [0, .052, .054, .051, .02, 0], up=ax, sq=5)
            # trainers
            x = np.linspace(-.070, .160, 20); q = np.linspace(0, 1, 20); ww = np.interp(q, [0, .04, .2, .5, .75, .92, 1], [0, .036, .045, .050, .058, .044, 0]); hh = np.interp(q, [0, .04, .25, .45, .65, .85, .96, 1], [0, .080, .098, .090, .062, .044, .030, 0])
            s.T('shoe' + e, [G(a, .004 * sg * np.sin(b * 3), .018 + h / 2) for a, b, h in zip(x, q, hh)], ww, hh / 2 + .004, up=fu, sq=2.5); s.T('sole' + e, [G(a * 1.05, .004 * sg * np.sin(b * 3), .015) for a, b in zip(x, q)], ww * 1.13 + (ww > 0) * .002, np.where(ww > 0, .0155, 0), up=fu, sq=5)
            s.T('toe' + e, [G(a, 0, .030) for a in np.linspace(.118, .163, 9)], np.interp(np.linspace(0, 1, 9), [0, .1, .6, 1], [0, .057, .046, 0]), np.interp(np.linspace(0, 1, 9), [0, .1, .6, 1], [0, .022, .018, 0]), up=fu, sq=2.6); s.T('sock' + e, np.linspace(ank2 - u * .01, ank2 + sh * -.06, 6), .046)
            for i in range(3): xx = .035 + i * .026; h = np.interp((xx + .07) / .23, q, hh); y_ = np.linspace(-1, 1, 8); s.T(f'lace{e}{i}', [G(xx + .003 * yy, yy * .030, .024 + h * (1 - .20 * yy * yy)) for yy in y_], .0045)
            # arms
            Hn = dict(p=(sg * .235, .055, .705), d=(sg * .05, .10, -1), n=(-sg, .15, 0), curl=.32, pole=(sg * .5, -1, -.25), spread=.3); Hn.update(hands.get(e, {})); so = cen(np.array(.80)) + tl(.8) * sg * .150 - u * .004; wr = W(Hn['p']) if 'w' not in Hn else np.asarray(Hn['w'], float)
            el, wr = s.ik(so, wr, .222, .212, D(Hn['pole'])); P = s.limb(so, el, wr, n, .20); P = np.concatenate([[so - tl(.8) * sg * .035], P, [P[-1]]]); q0 = np.linspace(0, 1, len(P)); q = np.linspace(0, 1, n + 6); P = np.stack([np.interp(q, q0, P[:, i]) for i in range(3)], 1)
            r = np.interp(q, [0, .03, .16, .5, .8, .97, 1], [0, .058, .071, .058, .056, .050, 0]) * (1 + .045 * np.sin(q * 52) * np.exp(-((q - .53) / .10) ** 2) + .05 * np.sin(q * 70) * np.exp(-((q - .9) / .06) ** 2)); s.T('arm' + e, P, r * s.AR, up=f * .9 + l * .1 + u * .2)
            sh = nrm(P[-2] - P[-6]); b1 = nrm(np.cross(sh, f * .8 + l * .6)); b2 = np.cross(sh, b1)
            for k, off_, rr, wd in (('cuff', 0, .044, .017), ('band', -.075, .054, .008)): s.T(k + e, P[-2] + sh * off_ + b1 * (rr * np.cos(a_))[:, None] + b2 * (rr * np.sin(a_))[:, None], .010 if k == 'cuff' else .006, wd, up=sh, sq=3, closed=True)
            s.hand(e, P[-1] + sh * .012, D(Hn['d']), D(Hn['n']), Hn['curl'], Hn['spread'])
        # head: looks where told, sits on the neck
        s.face(**face); hb = nb + u * .062 + f * .010; M4 = Matrix.Translation(hb) @ Matrix(np.r_[np.c_[l, -f, u, np.zeros(3)], [[0, 0, 0, 1]]].tolist()) @ Euler((hpitch, hroll, hyaw), 'ZXY' if False else 'XYZ').to_matrix().to_4x4() @ Matrix.Scale(HS, 4) @ Matrix.Translation((0, .10, .34))
        for o in s.hl: o.matrix_world = M4
        s.M = M4; s.extra(surf=surf, W=W, D=D, u=u, f=f, l=l, nb=nb, tl=tl, tf=tf, C=C, hyaw=hyaw, hpitch=hpitch, hroll=hroll, t=t); return M4
    AR = 1.; FK = 0.
    def extra(s, **k): pass
