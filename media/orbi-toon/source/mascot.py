"""Our own simple character: white head with a soft diamond shape, dot eyes, a small tuft of hair and glasses, in a hoodie. Fully built and moved by code."""
from hero import *
HW, HH, HD, PW = .372, .430, .335, 1.42                                     # head half width / height / depth, PW 2 = ball, 1 = diamond
_z = np.linspace(-1, 1, 400); _r = (1 - np.abs(_z) ** PW) ** (1 / 1.72); _k = np.exp(-(np.arange(-30, 31) / 11.) ** 2 / 2); _r = np.convolve(np.pad(_r, 30), _k / _k.sum(), 'valid') * np.sqrt(np.clip((1 - np.abs(_z)) / .05, 0, 1))
def rad(z): return np.interp(np.asarray(z) / HH, _z, _r)
def mfront(x, z, lift=0.):
    k = rad(z); q = np.clip(np.abs(x) / np.maximum(k * HW, 1e-4), 0, .995); return np.stack(np.broadcast_arrays(x, -k * HD * np.sqrt(1 - q * q) - lift, z), -1)
CFG = dict(BOY, skin='#fbf8f1', hair='#3b2a25', brow='#2b2230', jacket='#2f8f8a', jacket2='#236f70', shirt='#fbf8f1', trousers='#3c4258', shoe='#f0e6d2', sole='#e0a63c', frame='#2b2230', cord='#f3e3c0', style='boy')
class Mascot(Hero):
    AR = 1.16; HK = .485; HO = (0, .04, HH - .09)
    def __init__(s, cfg=CFG):
        s.c = {k: hexc(v) if str(v).startswith('#') else v for k, v in cfg.items()}; s.o = {}; s.hl = []; c = s.c; s.skin = newlid(); s.hp = (0, 0, .9)
        zs = -HH * np.cos(np.linspace(0, np.pi, 60)); th = np.linspace(0, 2 * np.pi, 80, endpoint=False); k = rad(zs)[:, None]
        s.head('face', np.stack(np.broadcast_arrays(HW * k * np.sin(th), -HD * k * np.cos(th), zs[:, None]), -1).reshape(-1, 3), grid_faces(60, 80), c['skin'], s.skin)
        for e in 'LR':
            s.strip('eye' + e, (.085, .065, .10), 30, 5); s.strip('hi' + e, (1, 1, 1), 16, 4, prp=(1, 0, .9)); s.strip('brow' + e, c['brow'], 24, 3)
        s.strip('mouth', (.33, .09, .12), 34, 5); s.strip('tongue', (.90, .45, .43), 26, 4); s.strip('lip', (.13, .08, .11), 34, 3)
        s.tuft(); s.glasses(); s.body(); s.hoodie()
        for k in ('jacket', 'hem', 'zipL', 'zipR', 'collar', 'scarf', 'scarf2', 'tail1', 'tail2', 'belt', 'buckle', 'torso', 'cuffL', 'cuffR', 'bandL', 'bandR', 'pockL', 'pockR'):
            s.o[k].hide_render = True
    def sets(s, k, x, lo, hi, lift):
        n, m = s.o[k]['n'], s.o[k]['m']; hi = np.maximum(hi, lo); f = np.linspace(0, 1, m)[None]; z = lo[:, None] * (1 - f) + hi[:, None] * f; setv(s.o[k], mfront(np.repeat(x[:, None], m, 1), z, lift).reshape(-1, 3))
    def face(s, blinkL=0., blinkR=0., look=(0, 0), wide=0., browup=0., browtilt=0., mouth=0., mw=1., smile=.5, happy=0., **k):
        EX, EZ = .128, -.045
        for e, sd in (('L', 1), ('R', -1)):
            b = blinkL if e == 'L' else blinkR; cx, cz = sd * EX + look[0] * .042, EZ + look[1] * .035; q = np.sin(np.linspace(-np.pi / 2, np.pi / 2, 30)); W = .031 * (1 + .12 * wide) * (1 + .35 * b); H = .058 * (1 + .18 * wide) * (1 - b) + .0065 * b; h = H * np.sqrt(np.maximum(0, 1 - q * q)); arc = .022 * (happy + .35) * b * (1 - q * q)
            s.sets('eye' + e, cx + W * q, cz + arc - h, cz + arc + h, .004); q = np.sin(np.linspace(-np.pi / 2, np.pi / 2, 16)); h = .0145 * np.sqrt(np.maximum(0, 1 - q * q)) * (1 - b) ** .5 * (b < .6); s.sets('hi' + e, cx - .010 + .0105 * q, cz + H * .42 - h, cz + H * .42 + h, .0055)
            w = np.linspace(-1, 1, 24); zb = EZ + .148 + .030 * browup + .012 * (1 - w * w) - (.012 + .05 * browtilt) * -w * 1.; T = .0082 * np.sqrt(np.maximum(.0, 1 - w ** 4)); s.sets('brow' + e, sd * (EX + .048 * w), zb - T, zb + T, .004)
        MZ, w = -.205, np.linspace(-1, 1, 34); W = .058 * mw; cv = .022 * smile * (w * w - .4); op = .070 * mouth; top = MZ + cv; bot = top - op * np.sqrt(np.maximum(0, 1 - np.abs(w) ** 2.4)); x = W * w
        s.sets('mouth', x, bot, top, .003); q = np.linspace(-1, 1, 26); yb = np.interp(q * .62 * W, x, bot); s.sets('tongue', q * .62 * W, yb, np.minimum(yb + op * .45 * np.sqrt(np.maximum(0, 1 - q * q)), np.interp(q * .62 * W, x, top)), .004)
        T = .0062 * np.sqrt(np.maximum(.03, 1 - w ** 4)); s.sets('lip', x * 1.03, top - T * .6, top + T * .6, .005)
    def tuft(s):
        i = 0
        for x0, x1, z1, x2, y2, z2, w in ((-.05, -.13, .500, -.215, -.10, .455, .040), (-.025, -.075, .555, -.150, -.12, .565, .046), (.0, .0, .580, -.020, -.15, .640, .052), (.025, .08, .570, .125, -.12, .605, .050), (.05, .15, .510, .225, -.09, .490, .042), (.01, .03, .535, .070, .10, .560, .045)):
            s.lock(f'tuft{i}', [(x0, .0, .375), (x0 * 1.5, -.05, .47), (x1, -.08, z1), (x2, y2, z2)], w, th=.62, up=(0, -1, 0), spike=True); i += 1
        th = np.linspace(0, 2 * np.pi, 48, endpoint=False); z = np.linspace(.335, HH, 10); k = rad(z)[:, None]; lim = .355 + .020 * np.sin(5 * th + .6); Z = np.maximum(z[:, None], lim[None]); k = rad(Z) * 1.0
        s.head('cap', np.stack([(HW * k + .008) * np.sin(th), -(HD * k + .008) * np.cos(th), Z + .006], -1).reshape(-1, 3), grid_faces(10, 48), s.c['hair'], None)
    def glasses(s):
        c = s.c; a = np.linspace(0, 2 * np.pi, 48, endpoint=False); lid = newlid()
        for sd in (-1, 1):
            R = .092; x = sd * .128 + R * 1.10 * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .86; z = -.045 + R * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .86; P = mfront(x, z, .030); P[:, 1] = P[:, 1] * .45 + (P[:, 1].min()) * .55
            s.head(f'rim{sd}', tube(P, .0105, .0105, up=(0, 1, 0), M=10, closed=True), tube_faces(48, 10, True), c['frame'], lid)
            b = P[np.argmax(sd * P[:, 0])]; zt = np.linspace(0, 1, 14)[:, None]; E = np.array([sd * (HW * .985), .06, .0]); T = b * (1 - zt) + E * zt; T[:, 0] += sd * .018 * np.sin(np.pi * zt[:, 0]); s.head(f'arm{sd}', tube(T, .0085, .0085, up=(0, 0, 1), M=8), tube_faces(14, 8), c['frame'], lid)
            for j, (x0, w) in enumerate(((.030, .014), (.054, .006))):                       # thin glass glint
                q = [(x0, .050), (x0 + w, .050), (x0 + w - .040, -.004), (x0 - .040, -.004)]; V = [(sd * .128 + u_, P[:, 1].mean() - .004, -.045 + v_ + .012) for u_, v_ in q]; s.head(f'gl{sd}{j}', V, [(0, 1, 2, 3)], (.80, .90, .96), s.skin, (.6, 0, 0), False)
        x = np.linspace(-.030, .030, 9); P = mfront(x, -.030 + .012 * (1 - (x / .030) ** 2), .034); s.head('nosebr', tube(P, .009, .009, up=(0, 0, 1), M=8), tube_faces(9, 8), c['frame'], lid)
    def hoodie(s):
        c = s.c; J, J2 = c['jacket'], c['jacket2']; hl = newlid()
        s.part('hood_body', 34, J, 44); s.part('hem2', 44, J2, 12, True); s.part('hoodA', 48, J, 18, True); s.part('hoodB', 48, J2, 14, True); s.part('pocket', 16, tuple(np.array(J) * 1.05), 22)
        for e in 'LR': s.part('rib' + e, 8, J2, 20); s.part('cord' + e, 16, c['cord'], 8); s.part('tip' + e, 6, c['frame'], 8)
    def extra(s, surf, W, D, u, f, l, nb, tl, tf, C, hyaw, hpitch, hroll, t):
        q = np.linspace(0, 1, 34); th = np.linspace(0, 2 * np.pi, 44, endpoint=False); off = np.interp(q, [0, .03, .12, .4, .7, .9, 1], [-.02, .020, .046, .040, .030, .022, .010])[:, None] + .0055 * np.sin(q[:, None] * 26 + 2.1 * np.sin(th)) * np.sin(np.pi * q)[:, None]
        V = surf(th[None], np.repeat(q[:, None], 44, 1), off); V[0] = C[0]; V[-1] = C[-1]; setv(s.o['hood_body'], V.reshape(-1, 3))
        a = np.linspace(0, 2 * np.pi, 44, endpoint=False); s.T('hem2', surf(a, np.full(44, .025), .022), .015, .026, up=u, sq=3, closed=True)
        a = np.linspace(0, 2 * np.pi, 48, endpoint=False); bk = .5 - .5 * np.cos(a)                                     # 0 front .. 1 back: the hood lies in a thick roll behind the neck
        P = nb + tl(1) * ((.108 + .030 * bk) * np.sin(a))[:, None] + tf(1) * ((.100 + .012 * bk) * np.cos(a) - .030 * bk)[:, None] + u * (-.062 + .075 * np.sqrt(bk) + .012 * bk)[:, None]
        s.T('hoodA', P, .022 + .034 * bk ** .7 + .003 * np.sin(6 * a), .030 + .040 * bk, up=u, sq=2.4, closed=True); P2 = nb + tl(1) * (.078 * np.sin(a))[:, None] + tf(1) * (.076 * np.cos(a))[:, None] + u * (-.052 + .070 * np.sqrt(bk))[:, None]; s.T('hoodB', P2, .014, .022, up=u, sq=2.4, closed=True)
        z = np.linspace(.07, .36, 16); y = np.linspace(-1, 1, 16); s.T('pocket', [surf(0., np.array(.215 + .125 * v), .047 - .012 * v * v) for v in y], np.interp(y, [-1, -.94, -.2, .94, 1], [0, .118, .112, .070, 0]), np.interp(y, [-1, -.9, .9, 1], [0, .010, .010, 0]), up=f, sq=6)
        for e, sg in (('L', 1), ('R', -1)):
            w = .010 * np.sin(t * 2.2 + sg); z = np.linspace(.88, .56, 16); P = np.array([surf(np.array(sg * (.36 - .02 * np.sin(v * 9))), np.array(v), .034 + .010 * np.sin((.88 - v) * 9)) for v in z]) + l * w * np.linspace(0, 1, 16)[:, None]; s.T('cord' + e, P, .0055, up=f); s.T('tip' + e, P[-1] + (P[-1] - P[-3]) * np.linspace(-.2, 1.2, 6)[:, None], .0075 * np.array([0, 1, 1, 1, 1, 0]), up=f)
            M = s.o['arm' + e]['M']; R = np.empty(len(s.o['arm' + e].data.vertices) * 3); s.o['arm' + e].data.vertices.foreach_get('co', R); R = R.reshape(-1, M, 3).mean(1); d = nrm(R[-2] - R[-6]); s.T('rib' + e, R[-2] + d * np.linspace(-.030, .030, 8)[:, None], np.array([0, .050, .051, .050, .049, .048, .046, 0]), up=f)
        hb = nb + u * .040 + f * .018; k = s.HK; M4 = Matrix.Translation(hb) @ Matrix(np.r_[np.c_[l, -f, u, np.zeros(3)], [[0, 0, 0, 1]]].tolist()) @ Euler((hpitch, hroll, hyaw), 'XYZ').to_matrix().to_4x4() @ Matrix.Scale(k, 4) @ Matrix.Translation(s.HO)
        for o in s.hl: o.matrix_world = M4
        s.M = M4
