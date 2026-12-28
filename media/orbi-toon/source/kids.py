"""Our own cast of friendly cartoon people: shaped faces (cheeks, jaw, pointed chin), real skin tones, big eyes, brows, nose, ears, laid-over hair, glasses.
One class, everything set by numbers, so a new person = one line in CAST."""
from mascot import *
Z0 = [-.405, -.396, -.372, -.325, -.255, -.165, -.05, .08, .20, .30, .385, .445]
W0 = [0, .058, .112, .180, .252, .306, .330, .334, .322, .278, .180, 0]
F0 = [-.215, -.252, -.276, -.290, -.298, -.302, -.300, -.306, -.292, -.232, -.130, .0]
B0 = [-.20, -.14, -.05, .06, .15, .23, .29, .325, .305, .240, .135, .02]
def P_(**k): return dict(skin='#e2a57c', hair='#54402c', iris='#6f7d88', jaw=1., wide=1., chin=0., eye=1., brow=1., nose=1., specs=None, frame='#2b2230', style='sweep', jacket='#2f8f8a', jacket2='#236f70', cord='#f3e3c0', trousers='#3c4258', shoe='#f0e6d2', sole='#e0a63c', shirt='#f3ead6', smile=1., freck=0) | k
CAST = [
    P_(),
    P_(skin='#f3c6a2', hair='#a4502c', iris='#4f8f5a', jaw=.90, chin=.012, style='quiff', specs='round', frame='#3a2a4a', jacket='#e0913a', jacket2='#b96a24', freck=1, brow=.9),
    P_(skin='#9a6240', hair='#2a201f', iris='#6a4326', wide=1.03, jaw=1.05, style='curly', specs='square', frame='#d9a441', jacket='#5a5fae', jacket2='#41468a', nose=1.18, brow=1.15),
    P_(skin='#f0bd98', hair='#3a2a3c', iris='#7a5a9a', jaw=.88, wide=.98, chin=.008, eye=1.08, style='bob', specs='round', frame='#c4533a', jacket='#d9606a', jacket2='#aa3f4c', brow=.72, nose=.85),
    P_(skin='#d9a074', hair='#b98242', iris='#3f7fa8', jaw=1.14, chin=-.004, style='crop', specs='rect', frame='#2b2230', jacket='#4a5468', jacket2='#343c4e', eye=.94, brow=1.2)]
class Kid(Mascot):
    HK = .47; HO = (0, .10, .335)
    def __init__(s, cfg):
        s.p = cfg; s.c = {k: hexc(v) if str(v).startswith('#') else v for k, v in cfg.items()}; s.c['brass'] = hexc('#d9a441'); s.c['strap'] = hexc('#5a3a2a'); s.c['scarf'] = s.c['jacket']; s.o = {}; s.hl = []; c = s.c; s.skin = newlid(); s.hp = (0, 0, .9)
        Z = np.array(Z0); Z = Z - cfg['chin'] * np.clip(-Z / .4, 0, 1) * 2; jw = np.interp(Z0, [-.40, -.32, -.16, .05], [cfg['jaw'] ** .6, cfg['jaw'], cfg['jaw'] ** .5, 1]); s.zz = np.linspace(Z[0], Z[-1], 240)
        def sm(K, g): v = np.interp(s.zz, Z, K); k = np.exp(-(np.arange(-20, 21) / g) ** 2 / 2); return np.convolve(np.pad(v, 20, 'edge'), k / k.sum(), 'valid')
        s.tab = [sm(np.array(W0) * jw * cfg['wide'], 5), sm(F0, 6), sm(B0, 6)]; s.tab[0] *= np.sqrt(np.clip((s.zz - Z[0]) / .014, 0, 1)) * np.sqrt(np.clip((Z[-1] - s.zz) / .035, 0, 1)); s.Z = Z
        zs = Z[0] + (Z[-1] - Z[0]) * (1 - np.cos(np.linspace(0, np.pi, 60))) / 2; th = np.linspace(0, 2 * np.pi, 80, endpoint=False); s.head('face', s.S(th[None], zs[:, None]).reshape(-1, 3), grid_faces(60, 80), c['skin'], s.skin); dk = tuple(np.array(c['skin']) * (.80, .70, .66)); s.dk = dk
        for sd in (-1, 1):                                                         # ears with an inner fold
            w = s.prof(-.06)[0]; t = np.linspace(0, 1, 16); P = np.c_[sd * (w - .012 + .058 * np.sin(np.pi * t) ** .8 + .012 * t), .03 + .05 * t, -.175 + .215 * t]; q = np.sin(np.pi * np.clip(t, .001, .999)) ** .5; s.head(f'ear{sd}', tube(P, .058 * q, .030 * q, up=(sd, -.9, 0), M=18), tube_faces(16, 18), c['skin'], s.skin)
            P2 = P[2:-2] + np.array([sd * .012, -.030, .004]); q = np.sin(np.linspace(.05, np.pi - .05, 12)) ** .7; s.head(f'earin{sd}', tube(P2, .026 * q, .010 * q, up=(sd * .4, -1, 0), M=12), tube_faces(12, 12), dk, s.skin)
        for e in 'LR':
            s.strip('white' + e, (.99, .985, .975), prp=(.30, 0, .9)); s.strip('wsh' + e, (.76, .76, .84), m=3); s.strip('iris' + e, tuple(np.array(c['iris']) * .50)); s.strip('irisb' + e, c['iris']); s.strip('irisc' + e, tuple(np.clip(np.array(c['iris']) * 1.1 + .22, 0, 1)), prp=(.25, 0, .9)); s.strip('pup' + e, (.06, .045, .07)); s.strip('hiA' + e, (1, 1, 1), prp=(1, 0, .9)); s.strip('hiB' + e, (1, 1, 1), prp=(1, 0, .9))
            s.strip('lash' + e, (.13, .07, .07), 40, 3); s.strip('low' + e, tuple(np.array(dk) * .55), 26, 3); s.strip('crease' + e, tuple(np.array(dk) * .78), 26, 3); s.strip('brow' + e, tuple(np.array(c['hair']) * .72), 30, 4); s.strip('blush' + e, tuple(np.array(c['skin']) * (1.0, .86, .84)), 26, 4)
            for j in range(3 * cfg['freck']): s.strip(f'fr{e}{j}', tuple(np.array(c['skin']) * (.82, .66, .58)), 10, 3)
        s.strip('nosesh', tuple(np.array(c['skin']) * (.90, .78, .74)), 30, 4); s.strip('nosel', tuple(np.array(dk) * .62), 34, 3); s.strip('mouth', (.42, .09, .11), 34, 5); s.strip('teeth', (.985, .97, .94), 34, 3); s.strip('tongue', (.88, .38, .38), 26, 4); s.strip('lip', (.30, .12, .11), 40, 3); s.strip('under', tuple(np.array(dk) * .72), 20, 3)
        s.hairdo(cfg['style'])
        if cfg['specs']: s.specs(cfg['specs'])
        s.body(); s.hoodie()
        for k in ('jacket', 'hem', 'zipL', 'zipR', 'collar', 'scarf', 'scarf2', 'tail1', 'tail2', 'belt', 'buckle', 'torso', 'cuffL', 'cuffR', 'bandL', 'bandR', 'pockL', 'pockR'): s.o[k].hide_render = True
    def prof(s, z): return [np.interp(z, s.zz, k) for k in s.tab]
    def S(s, th, z, lift=0.):
        w, f, b = s.prof(z); c, d = (f + b) / 2, (b - f) / 2; e = 2 / 2.3; sx, cy = np.sin(th), np.cos(th); x = np.sign(sx) * np.abs(sx) ** e * (w + lift); return np.stack(np.broadcast_arrays(x, c - np.sign(cy) * np.abs(cy) ** e * (d + lift) - np.where(cy > 0, s.nos(x, z), 0), z), -1)
    def nos(s, x, z): return .032 * np.exp(-(x / .034) ** 2) * np.interp(z, [-.165, -.14, -.115, -.02], [0, .9, 1, 0])
    def front(s, x, z, lift=0.):
        w, f, b = s.prof(z); c, d = (f + b) / 2, (b - f) / 2; q = np.clip(np.abs(x) / np.maximum(w, 1e-4), 0, .998); return np.stack(np.broadcast_arrays(x, c - d * (1 - q ** 2.3) ** (1 / 2.3) - s.nos(x, z) - lift, z), -1)
    def sets(s, k, x, lo, hi, lift):
        n, m = s.o[k]['n'], s.o[k]['m']; hi = np.maximum(hi, lo); f = np.linspace(0, 1, m)[None]; z = lo[:, None] * (1 - f) + hi[:, None] * f; setv(s.o[k], s.front(np.repeat(x[:, None], m, 1), z, lift).reshape(-1, 3))
    def face(s, blinkL=0., blinkR=0., look=(0, 0), wide=0., happy=0., browup=0., browtilt=0., mouth=0., mw=1., smile=.7, **_):
        p = s.p; EX, EZ, A = .138, -.028, .076 * p['eye']; g = p['style'] == 'bob'; q30 = np.sin(np.linspace(-np.pi / 2, np.pi / 2, 26))
        for e, sd in (('L', 1), ('R', -1)):
            bl = blinkL if e == 'L' else blinkR; H = .073 * p['eye'] * (1 + .18 * wide); X = lambda u: sd * (EX + A * u)
            up = lambda u: EZ + H * np.maximum(0, 1 - np.abs(u) ** 2.25) ** .80; lo = lambda u: EZ - .062 * p['eye'] * np.maximum(0, 1 - np.abs(u) ** 2.25) ** .80 + .034 * happy * (1 - u * u); shut = lambda u: EZ - .022 + (.036 * happy - .012) * (1 - u * u)
            U = lambda u: up(u) * (1 - bl) + shut(u) * bl; L = lambda u: np.minimum(lo(u) * (1 - bl) + shut(u) * bl, U(u)); u = q30
            s.sets('white' + e, X(u), L(u), U(u), .002); s.sets('wsh' + e, X(u), np.maximum(L(u), U(u) - .015), U(u), .0026)
            ix, iz = (-.010 + look[0] * .030 * sd), EZ + .002 + look[1] * .022
            def disc(k, cx, cz, r, lift, z1=None):
                x = cx + r * u; h = r * np.sqrt(np.maximum(0, 1 - u * u)); uu = np.clip(x / A, -1, 1); l, t = cz - h, cz + h
                if z1 is not None: t = np.minimum(t, z1(u))
                s.sets(k + e, sd * (EX + A * uu), np.clip(l, L(uu), U(uu)), np.clip(t, L(uu), U(uu)), lift)
            r = .0500 * p['eye']; disc('iris', ix, iz, r, .004); disc('irisb', ix, iz, r * .87, .0048); disc('irisc', ix, iz - .004, r * .74, .0056, lambda q: iz - .010 - .010 * (1 - q * q)); disc('pup', ix, iz, r * .52, .0064); disc('hiA', ix - .015 * sd, iz + .017, .0135, .0072); disc('hiB', ix + .017 * sd, iz - .019, .0065, .0072)
            v = np.linspace(-1.02, 1.04 + .12 * g, 40); vv = np.clip(v, -1, 1); T = (.0070 + .0050 * np.clip(vv, 0, 1) + .003 * g) * np.clip((v + 1.02) / .2, 0, 1) * np.clip((1.04 + .12 * g - v) / .14, 0, 1); zb = U(vv) + np.clip(v - 1, 0, 1) * .10; s.sets('lash' + e, X(v), zb - T * .4, zb + T, .008)
            w = np.linspace(-.85, .92, 26); s.sets('low' + e, X(w), L(w) - .0042 * np.sin((w + .85) / 1.77 * np.pi), L(w) + .0004, .0076); w = np.linspace(-.80, 1.06, 26); zc = up(np.clip(w * .92, -1, 1)) + .017 + .003 * w; s.sets('crease' + e, X(w), zc, zc + .0052 * np.sin((w + .80) / 1.86 * np.pi), .003)
            w = np.linspace(-1, 1, 30); zb = EZ + .132 * (.9 + .1 * p['eye']) + .030 * browup + .026 * (1 - w * w) - .012 * w - .030 * np.clip(w - .3, 0, 1) - .045 * browtilt * -w; T = .0165 * p['brow'] * np.interp(w, [-1, -.93, -.2, .5, 1], [.55, .92, 1, .72, .02]); s.sets('brow' + e, sd * (EX + .004 + .094 * w), zb - T, zb + T, .006)
            w = np.linspace(-1, 1, 26); h = .030 * np.sqrt(np.maximum(0, 1 - w * w)); s.sets('blush' + e, sd * (.205 + .046 * w), -.150 - h, -.150 + h, .0012)
            for j in range(3 * p['freck']): w = np.linspace(-1, 1, 10); h = .0055 * np.sqrt(np.maximum(0, 1 - w * w)); s.sets(f'fr{e}{j}', sd * (.090 + .032 * j + .0055 * w), -.128 - .014 * (j % 2) - h, -.128 - .014 * (j % 2) + h, .0018)
        k = p['nose']; w = np.linspace(-1, 1, 30); base = lambda w: -.150 - .010 * np.cos(np.clip(w * 1.5, -1, 1) * np.pi / 2) ** .8 + .012 * np.abs(w) ** 3; s.sets('nosesh', .044 * k * w, base(w), np.maximum(base(w), -.150 + .034 * k * np.sqrt(np.maximum(0, 1 - w * w))), .002)
        w = np.linspace(-1.05, 1.05, 34); b = np.where(np.abs(w) < .52, -.152 - .0125 * np.sqrt(np.maximum(0, 1 - (w / .52) ** 2)), -.151 - .0085 * np.sqrt(np.maximum(0, 1 - ((np.abs(w) - .77) / .28) ** 2))); T = .0036 * np.clip((1.05 - np.abs(w)) / .15, .1, 1); s.sets('nosel', .044 * k * w, b - T, b + T, .0035)
        MZ, w = -.228, np.linspace(-1, 1, 34); W = .088 * mw; cv = .034 * smile * (w * w - .45); op = .092 * mouth; top = MZ + cv; bot = top - op * np.sqrt(np.maximum(0, 1 - np.abs(w) ** 2.2)); x = W * w
        s.sets('mouth', x, bot, top, .003); s.sets('teeth', x * .93, np.maximum(np.interp(x * .93, x, bot), np.interp(x * .93, x, top) - .030 * min(1, mouth * 2)), np.interp(x * .93, x, top), .004); q = np.linspace(-1, 1, 26); yb = np.interp(q * .66 * W, x, bot); s.sets('tongue', q * .66 * W, yb, np.minimum(yb + op * .42 * np.sqrt(np.maximum(0, 1 - q * q)), np.interp(q * .66 * W, x, top)), .0042)
        w = np.linspace(-1.12, 1.12, 40); T = .0058 * np.clip((1.12 - np.abs(w)) / .2, .05, 1); z = MZ + .034 * smile * (w * w - .45); s.sets('lip', W * w, z - T * .5, z + T, .0052); q = np.linspace(-1, 1, 20); ub = MZ - .015 * smile - op - .022; s.sets('under', q * .030, ub - .008 * (1 - q * q) - .003 * np.sqrt(1 - q * q), ub - .008 * (1 - q * q) + .002 * np.sqrt(1 - q * q), .002)
    # ---------------------------------------------------------------- hair, laid along the skull
    def lay(s, a0, z0, a1, z1, w, l0=.03, lm=.075, l1=.022, th=.42, tip=None, spike=True):
        a0, a1 = np.deg2rad(a0), np.deg2rad(a1); t = np.array([0, .30, .72, 1.]); L = np.array([l0, lm, lm, l1]); zt = z0 + (z1 - z0) * t ** 1.35; P = s.S(a0 + (a1 - a0) * t, zt, 0) ; c = np.array([0, .02, .05]); N = nrm(P - c); P = P + N * L[:, None]
        if tip is not None: P[-1] = P[-1] + np.array(tip)
        s.lock(f'lock{len(s.hl)}', P, w, th=th, up=nrm(N[1] + N[2]), spike=spike)
    def cap(s, line, lift=.030, dark=.86):
        """scalp layer: line = hairline height by angle (deg, 0 = forehead)"""
        th = np.linspace(-np.pi, np.pi, 72, endpoint=False); lim = np.interp(np.rad2deg(th), *zip(*sorted(line))); z = np.linspace(-.26, s.Z[-1], 40); Z = np.maximum(z[:, None], lim[None]); V = s.S(th[None], Z, lift); V[..., 2] += lift * .9 * sstep(.25, .44, Z); s.head('scalp', V.reshape(-1, 3), grid_faces(40, 72), tuple(np.array(s.c['hair']) * dark), None)
    LINE = [(-180, -.20), (-120, -.12), (-100, .02), (-86, -.07), (-74, .02), (-56, .15), (-25, .22), (0, .235), (25, .22), (56, .15), (74, .02), (86, -.07), (100, .02), (120, -.12), (180, -.20)]
    def back(s, z=-.21, w=.085):
        for a in (-172, -146, -120, 120, 146, 172): s.lay(a * .92, .36, a, z + .05 * (abs(a) < 130), w, th=.36)
        s.lay(160, .40, 180, z, w, th=.36)
    def hairdo(s, k):
        if k == 'sweep':
            s.cap(s.LINE); s.back()
            for a0, z0, a1, z1, w in ((-58, .30, -88, -.05, .062), (-52, .34, -72, .045, .058), (62, .34, 88, -.06, .066), (56, .36, 74, .04, .062)): s.lay(a0, z0, a1, z1, w)
            for a0, z0, a1, z1, w, lm in ((-62, .33, -57, .10, .050, .055), (-46, .375, -36, .135, .058, .065), (-44, .39, -8, .165, .070, .08), (-46, .40, 20, .185, .078, .09), (-52, .41, 46, .165, .084, .10), (-62, .415, 66, .115, .084, .105)): s.lay(a0, z0, a1, z1, w, lm=lm)
            s.lay(-100, .415, 98, .25, .098, lm=.12, l1=.055, tip=(.03, 0, -.02)); s.lay(-140, .40, 122, .27, .098, lm=.12, l1=.07, tip=(.04, .02, 0))
            for x0, x1, z1, y1, w in ((-.10, .06, .545, -.02, .050), (-.04, .17, .535, -.06, .046)): s.lock(f'lock{len(s.hl)}', [(x0, .02, .43), (x0 + .02, .0, .51), (x0 + .08, y1, z1 + .02), (x1 + .06, y1, z1 - .03)], w, th=.40, up=(0, -.5, 1), spike=True)
        if k == 'quiff':
            s.cap(s.LINE); s.back()
            for sd in (-1, 1): s.lay(sd * 58, .32, sd * 88, -.05, .062); s.lay(sd * 70, .33, sd * 104, .03, .066); s.lay(sd * 48, .33, sd * 70, .06, .056)
            for i, (x0, x1, z1, y1, w) in enumerate(((-.20, -.30, .50, -.20, .066), (-.14, -.17, .575, -.27, .076), (-.06, -.045, .625, -.30, .084), (.03, .10, .635, -.28, .084), (.12, .23, .585, -.23, .078), (.19, .335, .495, -.16, .068))): f = s.front(np.array(x0), np.array(.235)); s.lock(f'lock{len(s.hl)}', [f + (0, .03, -.01), f + (0, -.075, .10), (x0 * .9 + .02, -.27, .47), (x1, y1, z1)], w, th=.62, up=(0, -1, .3), spike=True)
            for a, x1, y1, z1, w in ((-60, -.22, .0, .54, .09), (0, .0, .0, .60, .10), (60, .26, .02, .53, .09), (180, .05, .19, .55, .10)): b = s.S(np.deg2rad(a), .36, -.02); s.lock(f'lock{len(s.hl)}', [b, b * .9 + (0, 0, .10), np.array([x1 * .8, y1, z1 - .04]), (x1 + .05, y1 + .03, z1)], w, th=.62, up=(0, -.4, 1), spike=True)
        if k == 'curly':
            s.cap(s.LINE, .034); r = np.random.default_rng(3); n = 0; pts = []
            for z, m, a_ in ((.205, 11, 74), (.29, 13, 128), (.37, 11, 180), (.43, 6, 180), (.10, 0, 0)):
                for a in np.linspace(-a_, a_, m, endpoint=a_ < 180) if m else (): pts.append((a, z + r.uniform(-.012, .012), r.uniform(.070, .090)))
            for sd in (-1, 1): pts += [(sd * 80, .11, .058), (sd * 86, .02, .048), (sd * 104, .13, .070), (sd * 108, .22, .080), (sd * 126, .02, .075), (sd * 130, .13, .085), (sd * 150, -.06, .080), (sd * 155, .05, .085), (sd * 172, .16, .085), (sd * 172, -.12, .075)]
            t = np.linspace(0, 1, 16)
            for a, z, R_ in pts:
                q = s.S(np.deg2rad(a), min(z, .425), .035 if z < .4 else .05); N = nrm(q - (0, .02, .02)); T1 = nrm(np.cross(N, (0, .3, 1))); T2 = np.cross(N, T1); ph = r.uniform(0, 6.28); d = T1 * np.cos(ph) + T2 * np.sin(ph); k_ = np.sin(np.pi * np.clip(t, .0, 1)) ** .5; P = q + d * (R_ * (2 * t - 1))[:, None]; pr = np.zeros((16 * 20, 3)); pr[:, 2] = .9; aa = np.tile(np.arange(20) / 20, 16); tt = np.repeat(t, 20); pr[:, 1] = np.where((np.abs(aa - .25) < .10 * np.sin(np.pi * tt)) & (np.abs(tt - .42) < .16), .56, 0); s.head(f'curl{n}', tube(P, R_ * k_ * 1.02, R_ * .82 * k_, up=N, M=20), tube_faces(16, 20), s.c['hair'], None, pr); n += 1
        if k == 'bob':
            s.cap(s.LINE, .034)
            for a in (-178, -154, -130, -108, 108, 130, 154, 178): s.lay(a * .9, .39, a, -.30 + .03 * (abs(a) > 150), .100, l0=.03, lm=.105, l1=.045, th=.42, spike=False)
            for sd in (-1, 1): s.lay(sd * 40, .39, sd * 84, -.33, .082, lm=.110, l1=.050, spike=False, tip=(-sd * .02, -.05, 0)); s.lay(sd * 60, .40, sd * 98, -.31, .090, lm=.115, l1=.055, spike=False)
            for a0, a1, z1, w in ((-14, -52, .10, .060), (-9, -36, .125, .062), (-4, -18, .14, .064), (2, 0, .145, .064), (7, 18, .14, .064), (11, 36, .125, .062), (16, 52, .10, .060)): s.lay(a0, .415, a1, z1, w, lm=.080, l1=.026)
            for a in (-150, -100, -50, 50, 100, 150): s.lay(a * .3, .44, a, .20, .115, lm=.105, l1=.07, spike=False)
        if k == 'crop':
            s.cap(s.LINE, .024, .84); s.back(-.19, .075)
            for a0, a1, z1, w in ((-70, -98, .10, .070), (70, 98, .10, .070), (-64, -84, .02, .056), (64, 84, .02, .056)): s.lay(a0, .31, a1, z1, w, lm=.045)
            for a, x1, y1, z1, w in ((-75, -.16, .0, .455, .10), (-20, .02, -.05, .50, .11), (60, .24, .0, .455, .10), (180, .10, .14, .47, .11)): b = s.S(np.deg2rad(a), .35, -.02); s.lock(f'lock{len(s.hl)}', [b, b * .92 + (0, 0, .07), np.array([x1 * .6, y1, z1 + .01]), (x1 + .06, y1 + .02, z1)], w, th=.5, up=(0, -.3, 1), spike=True)
            for i, (x0, x1, z1, y1, w) in enumerate(((-.22, -.235, .435, -.20, .062), (-.155, -.120, .485, -.245, .070), (-.075, -.010, .515, -.265, .076), (.01, .105, .515, -.255, .076), (.095, .215, .475, -.225, .072), (.17, .310, .405, -.17, .062))): f = s.front(np.array(x0), np.array(.225)); s.lock(f'lock{len(s.hl)}', [f + (0, .03, -.01), f + (0, -.055, .08), (x0 * .85 + x1 * .15, -.225, z1 - .035), (x1, y1 + .05, z1)], w, th=.55, up=(0, -1, .5), spike=True)
            for sd in (-1, 1): s.lay(sd * 74, .28, sd * 86, -.03, .050, lm=.040, l1=.018)
    def specs(s, k):
        c = s.c; a = np.linspace(0, 2 * np.pi, 56, endpoint=False); lid = newlid(); R, asp, e, T = dict(round=(.098, 1.0, 1.0, .0085), square=(.094, 1.06, .62, .0085), rect=(.102, .74, .52, .0095))[k]; cx, cz = .140, -.030; pw = lambda v: np.sign(v) * np.abs(v) ** e; no = lambda o: setattr(o, 'visible_shadow', False)
        Y = s.front(np.array(.10), np.array(cz), .052)[1]
        for sd in (-1, 1):
            x, z = sd * cx + R * 1.06 * pw(np.cos(a)), cz + R * asp * pw(np.sin(a)); P = np.stack([x, Y + .55 * np.clip(np.abs(x) - .13, 0, 1) ** 1.5 * 1.8, z], 1); no(s.head(f'rim{sd}', tube(P, T, T, up=(0, 1, 0), M=10, closed=True), tube_faces(56, 10, True), c['frame'], lid)); b = P[np.argmax(sd * P[:, 0])] + (0, 0, .02)
            E = s.S(np.deg2rad(sd * np.linspace(66, 92, 12)), np.linspace(-.012, .012, 12), .014); Q = np.concatenate([b[None], b[None] * .5 + E[:1] * .5, E]); no(s.head(f'arm{sd}', tube(Q, T * .85, T * .85, up=(0, 0, 1), M=8), tube_faces(14, 8), c['frame'], lid))
            for j, (x0, w) in enumerate(((.052, .013), (.074, .006))):
                h = R * asp; V = [(sd * cx + u_, Y - .003, cz + v_) for u_, v_ in ((x0, h * .62), (x0 + w, h * .62), (x0 + w - .034, h * .12), (x0 - .034, h * .12))]; no(s.head(f'gl{sd}{j}', V, [(0, 1, 2, 3)], (.96, .98, 1), s.skin, (.8, 0, 0), False))
        g = cx - R * 1.06; x = np.linspace(-g, g, 11); P = np.c_[x, np.full(11, Y - .004), cz + .012 + .014 * (1 - (x / g) ** 2)]; no(s.head('nosebr', tube(P, T, T, up=(0, 1, 0), M=8), tube_faces(11, 8), c['frame'], lid))
