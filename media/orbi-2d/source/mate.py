"""Our 2D character, drawn as vector shapes (skia) at any size: round white head, dot eyes, charcoal hoodie with a small teal diamond.
Origin = neck. Units: head radius 100. Everything is numbers, so any acting is code."""
import skia, math, numpy as np
P = skia.Paint
def col(h, a=1., m=(1, 1, 1)): h = h.lstrip('#'); r = [min(1, int(h[i:i + 2], 16) / 255 * k) for i, k in zip((0, 2, 4), m)]; return skia.Color4f(*r, a)
def path(*seg, close=True):
    p = skia.Path(); p.moveTo(*seg[0])
    for q in seg[1:]: (p.lineTo if len(q) == 2 else p.quadTo if len(q) == 4 else p.cubicTo)(*q)
    if close: p.close()
    return p
def oval(cx, cy, rx, ry): p = skia.Path(); p.addOval(skia.Rect.MakeLTRB(cx - rx, cy - ry, cx + rx, cy + ry)); return p
def rrect(x, y, w, h, r): p = skia.Path(); p.addRoundRect(skia.Rect.MakeXYWH(x, y, w, h), r, r); return p
def smooth(pts, close=True):
    """closed or open curve through points"""
    n = len(pts); p = skia.Path(); g = (lambda i: pts[i % n]) if close else (lambda i: pts[max(0, min(n - 1, i))]); p.moveTo(*pts[0])
    for i in range(n if close else n - 1): a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2); p.cubicTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, *c)
    if close: p.close()
    return p
def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)
def back(t): t = max(0., min(1., t)); return 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2
def key(t, *k):
    """key(t, (time, value), ...) eased between the times; values may be numbers or tuples"""
    if t <= k[0][0]: return k[0][1]
    for (a, u), (b, v) in zip(k, k[1:]):
        if t <= b: f = ease((t - a) / max(1e-6, b - a)); return tuple(x + (y - x) * f for x, y in zip(u, v)) if isinstance(u, (tuple, list)) else u + (v - u) * f
    return k[-1][1]
def ik(a, b, l1, l2, bend):
    dx, dy = b[0] - a[0], b[1] - a[1]; d = max(1e-3, math.hypot(dx, dy)); m = min(d, (l1 + l2) * .999); m = max(m, abs(l1 - l2) + 1); q = math.acos(max(-1, min(1, (l1 * l1 + m * m - l2 * l2) / (2 * l1 * m)))); r = math.atan2(dy, dx) + bend * q; return (a[0] + l1 * math.cos(r), a[1] + l1 * math.sin(r)), (a[0] + dx * m / d, a[1] + dy * m / d)
# hands: palm at the origin, fingers towards +x, thumb on -y side. (root x, root y, angle, length, half width) per finger, thumb last
HANDS = {'rest': [(20, -15, 8, 25, 8.6), (25, -4, 2, 30, 8.8), (24, 8, -3, 28, 8.6), (18, 18, -8, 21, 8), (-4, -20, -42, 25, 8.6)],
         'open': [(20, -16, -20, 32, 8.4), (25, -5, -5, 36, 8.6), (23, 8, 10, 33, 8.4), (15, 18, 27, 26, 7.8), (-6, -19, -72, 28, 8.6)],
         'point': [(18, -13, 0, 44, 8.6), (22, 0, 96, 6, 9), (18, 9, 100, 5, 9), (12, 16, 110, 4, 8.4), (2, -10, 52, 20, 8.6)],
         'fist': [(20, -13, 80, 7, 9.4), (23, -2, 88, 7, 9.6), (20, 9, 95, 6, 9.2), (13, 17, 105, 4, 8.6), (2, -14, 40, 22, 8.6)],
         'pen': [(20, -10, 28, 22, 8.6), (20, 0, 36, 20, 8.8), (16, 10, 46, 16, 8.6), (9, 17, 58, 12, 8), (0, -10, 20, 26, 8.6)],
         'thumb': [(20, -8, 86, 6, 9.4), (23, 2, 90, 6, 9.6), (20, 12, 95, 5, 9.2), (13, 19, 105, 4, 8.6), (2, -14, -92, 32, 9.4)]}
class Mate:
    INK = '#1d1a22'; HOOD, HOOD2, HOOD3 = '#4a4850', '#35333f', '#626069'; WHITE, WSH = '#fbf8f2', '#cfcbdc'; JEAN, JEAN2 = '#3f5674', '#2d3f5a'; GEM, GEM2 = '#35b6aa', '#1f8580'; CORD = '#8d8a94'
    def __init__(s, tint=(1, 1, 1), light=(-1, -1), rim='#ffd89a', rimk=.0, lw=6.): s.tint, s.light, s.rim, s.rimk, s.lw = tint, light, rim, rimk, lw
    def f(s, h, a=1.): return P(AntiAlias=True, Color4f=col(h, a, s.tint))
    def ink(s, w=None, h=None, a=1.): return P(AntiAlias=True, Color4f=col(h or s.INK, a), Style=P.kStroke_Style, StrokeWidth=w or s.lw, StrokeCap=P.kRound_Cap, StrokeJoin=P.kRound_Join)
    def shape(s, c, p, fill, shade=None, off=16, lw=None, rim=True):
        c.drawPath(p, s.f(fill)); lx, ly = s.light
        if shade or s.rimk:
            c.save(); c.clipPath(p, True)
            if shade: c.save(); q = skia.Path(p); q.offset(lx * off, ly * off * .7); c.clipPath(q, skia.ClipOp.kDifference, True); c.drawPath(p, s.f(shade)); c.restore()
            if s.rimk and rim: q = skia.Path(p); q.offset(-lx * 9, -ly * 7); c.clipPath(q, skia.ClipOp.kDifference, True); c.drawPath(p, P(AntiAlias=True, Color4f=col(s.rim, s.rimk)))
            c.restore()
        if lw != 0: c.drawPath(p, s.ink(lw))
    # -------------------------------------------------------------- parts
    def limb(s, c, a, k, b, w0, w1, fill, shade, wr=True, out=0):
        """tapered tube a -> k -> b with a soft corner; returns the end direction"""
        a, k, b = map(np.array, (a, k, b)); t = np.linspace(0, 1, 61)[:, None]; q = .78; m1, m2 = a + (k - a) * q, b + (k - b) * q; C = np.where(t < .5, a + (m1 - a) * np.clip(t / .38, 0, 1), m2 + (b - m2) * np.clip((t - .62) / .38, 0, 1)); mid = (t > .38) & (t < .62); u = (t - .38) / .24; C = np.where(mid, (1 - u) ** 2 * m1 + 2 * u * (1 - u) * k + u * u * m2, C)
        T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-6; N = np.c_[-T[:, 1], T[:, 0]]; W = (w0 + (w1 - w0) * t) + 3.5 * np.exp(-((t - .5) / .13) ** 2); dC = np.gradient(C, axis=0); L, R = [(X := C + g * N * W)[np.einsum('ij,ij->i', np.gradient(X, axis=0), dC) > 0] for g in (1, -1)]; q = np.linspace(0, np.pi, 15)[1:-1, None]; cap = C[0] - N[0] * w0 * np.cos(q) - T[0] * w0 * np.sin(q); al = [tuple(x) for x in np.r_[L, R[::-1], cap]]; p = path(*al); s.shape(c, p, fill, shade, 13, 0 if out else None)
        if out:                                                               # a sleeve: the inner shoulder stays open, so it melts into the body
            A, B = (L, R) if (N[8] @ np.array([out, -.35])) > 0 else (R, L); cp = cap[::-1] if A is R else cap; o = [tuple(x) for x in np.r_[cp[4:], A, B[::-1][:int(len(B) * .72)]]]; c.drawPath(path(*o, close=False), s.ink())
        if wr:
            cr = (k - a)[0] * (b - k)[1] - (k - a)[1] * (b - k)[0]; sg = 1 if cr > 0 else -1; i = N[30] * sg
            for d, l in ((-9, .95), (7, .70)): z = C[30] + T[30] * d; e = z + i * w0 * .92; c.drawPath(path(tuple(e), (*(z + i * w0 * .35 + T[30] * d * .9), *(z - i * w0 * (l - .75) + T[30] * d * 2.0)), close=False), s.ink(s.lw * .62))
        return math.degrees(math.atan2(*T[-1][::-1]))
    def hand(s, c, x, y, rot, kind='rest', flip=1, k=1., pen=False):
        c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k * flip); F = HANDS[kind]; lx, ly = s.light
        ps = [path((-14, -12), (-6, -23, 6, -22), (20, -23, 26, -10), (30, 6, 22, 19), (10, 27, -4, 22), (-14, 18, -14, 12))]; caps = []
        for fx, fy, a, l, w in F: a = math.radians(a); q = skia.Path(); q.moveTo(fx, fy); q.lineTo(fx + l * math.cos(a), fy + l * math.sin(a)); caps.append((q, w))
        for p in ps: c.drawPath(p, s.ink(s.lw * 2 / k))
        for q, w in caps: c.drawPath(q, s.ink(w * 2 + s.lw * 2 / k))
        cl = s.f(s.WHITE)
        for p in ps: c.drawPath(p, cl)
        for q, w in caps[:4]: c.drawPath(q, P(AntiAlias=True, Color4f=col(s.WHITE, 1, s.tint), Style=P.kStroke_Style, StrokeWidth=w * 2, StrokeCap=P.kRound_Cap))
        r = math.radians(-rot); vx, vy = lx * math.cos(r) - ly * math.sin(r), (lx * math.sin(r) + ly * math.cos(r)) * flip; c.save(); c.clipPath(ps[0], True); q = skia.Path(ps[0]); q.offset(vx * 7, vy * 7); c.clipPath(q, skia.ClipOp.kDifference, True); c.drawPath(ps[0], s.f(s.WSH)); c.restore()
        for (a, _), (b, _), i in zip(caps, caps[1:4], range(3)):                                       # lines between fingers
            fa, fb = F[i], F[i + 1]; m = ((fa[0] + fb[0]) / 2 - 4, (fa[1] + fb[1]) / 2); an = math.radians((fa[2] + fb[2]) / 2); l = min(fa[3], fb[3]) * .92 + 4; c.drawPath(path(m, (m[0] + l * math.cos(an), m[1] + l * math.sin(an)), close=False), s.ink(s.lw * .62 / k))
        if pen: c.save(); c.translate(47, 14); c.rotate(50); s.shape(c, rrect(-104, -5.5, 92, 11, 3), '#e0a23c', '#b57a24', 4, s.lw * .7 / k); s.shape(c, rrect(-112, -5.5, 14, 11, 4), '#d9606a', None, 0, s.lw * .7 / k); s.shape(c, path((-14, -5.5), (2, 0), (-14, 5.5)), '#f3dcb0', None, 0, s.lw * .7 / k); c.restore()
        q, w = caps[4]; c.save(); c.drawPath(q, s.ink(w * 2 + s.lw * 1.3 / k)); c.drawPath(ps[0], cl) if kind in ('rest', 'open', 'thumb') else None; c.drawPath(q, P(AntiAlias=True, Color4f=col(s.WHITE, 1, s.tint), Style=P.kStroke_Style, StrokeWidth=w * 2, StrokeCap=P.kRound_Cap)); c.restore()
        if kind in ('rest', 'open', 'thumb'):
            for i in range(3): fa, fb = F[i], F[i + 1]; m = ((fa[0] + fb[0]) / 2 + 2, (fa[1] + fb[1]) / 2); an = math.radians((fa[2] + fb[2]) / 2); l = min(fa[3], fb[3]) * .85; c.drawPath(path(m, (m[0] + l * math.cos(an), m[1] + l * math.sin(an)), close=False), s.ink(s.lw * .62 / k))
        c.restore()
    def arm(s, c, sd, tgt, hand='rest', rot=None, bend=None, pen=False, l=(112, 104), sh=None, shadow=0):
        """sd -1 = left of the picture"""
        a = sh or (sd * 88, 66); e, w = ik(a, tgt, *l, bend if bend is not None else (1 if sd < 0 else -1)); an = math.atan2(w[1] - e[1], w[0] - e[0]); h = rot if rot is not None else math.degrees(an); d = np.array([math.cos(an), math.sin(an)]); W = np.array(w); H = W + d * 6 + np.array([math.cos(math.radians(h)), math.sin(math.radians(h))]) * 20
        if shadow: c.save(); c.translate(10, 26); c.drawPath(path(tuple(e), tuple(H + (H - W)), close=False), P(AntiAlias=True, Color4f=col('#2a1420', shadow), Style=P.kStroke_Style, StrokeWidth=62, StrokeCap=P.kRound_Cap, MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 11))); c.restore()
        s.hand(c, *H, h, hand, -sd if hand in ('rest', 'pen') else sd, 1.02, pen); s.limb(c, a, e, w, 36, 27, s.HOOD, s.HOOD2, True, sd)
        c.save(); c.translate(*W); c.rotate(math.degrees(an)); s.shape(c, rrect(-13, -28, 23, 56, 10), s.HOOD2, None, 0, s.lw * .9)
        for y in (-14, 0, 14): c.drawLine(-7, y, 4, y, s.ink(s.lw * .4))
        c.restore()
    def torso(s, c, L=235, swing=0., breathe=0., sit=False):
        b = breathe * 3; s.shape(c, path((-50, 14), (-112, 22, -126, 74), (-136, 150, -112, L), (0, L + 22, 112, L), (136, 150, 126, 74), (112, 22, 50, 14)), s.HOOD, s.HOOD2, 26); by = L - 4
        s.shape(c, path((-70, by - 88), (0, by - 98, 70, by - 88), (92, by - 26), (90, by + 2), (0, by + 14, -90, by + 2), (-92, by - 26)), s.HOOD, None, 0, s.lw * .75)
        for sd in (-1, 1): c.drawPath(path((sd * 66, by - 78), (sd * 72, by - 48, sd * 84, by - 26), close=False), s.ink(s.lw * .45))
        c.save(); c.translate(56, 122); p = path((0, -15), (13, 0), (0, 15), (-13, 0)); s.shape(c, p, s.GEM, s.GEM2, 9, s.lw * .7); c.restore()
        s.shape(c, path((-112, 20 - b), (-122, -46, -62, -74, 0, -74), (62, -74, 122, -46, 112, 20 - b), (100, 62, 34, 82, 0, 104), (-34, 82, -100, 62, -112, 20 - b)), s.HOOD, s.HOOD2, 20)
        c.drawPath(path((-74, -8), (-60, 40, -20, 56, 0, 76), (20, 56, 60, 40, 74, -8), (0, -60, -74, -8)), s.f('#26242e')); c.drawPath(path((-46, 0), (-34, 34, 0, 58), (34, 34, 46, 0)), s.f(s.WHITE)); c.drawPath(path((-46, -4), (0, 46, 46, -4), (0, -20, -46, -4)), s.f(s.WSH)); c.drawPath(path((-46, 0), (-34, 34, 0, 58), (34, 34, 46, 0), close=False), s.ink(s.lw * .8)); c.drawPath(path((-74, -8), (-60, 40, -20, 56, 0, 76), (20, 56, 60, 40, 74, -8), close=False), s.ink())
        for sd in (-1, 1):
            x, y = sd * 27, 78; e = (x + sd * 4 + swing * 16, y + 78); q = path((x, y), (x + sd * 3 + swing * 3, y + 40, *e), close=False); c.drawPath(q, s.ink(13)); c.drawPath(q, s.ink(5.5, s.CORD)); c.save(); c.translate(*e); c.rotate(-swing * 12); s.shape(c, rrect(-5, -2, 10, 19, 4), '#2a2832', None, 0, s.lw * .6); c.restore(); c.drawCircle(x, y, 5.5, s.f('#d8d4de')); c.drawCircle(x, y, 5.5, s.ink(s.lw * .55))
    def head(s, c, x=0, y=-92, rot=0, look=(0, 0), blink=0., brow=0., tilt=0., mouth=0., wide=0., smile=1., sq=0., r=100, eye=1.):
        c.save(); c.translate(x, y + r); c.rotate(rot); c.scale(1 + sq, 1 - sq); c.translate(0, -r); p = oval(0, 0, r * .985, r); s.shape(c, p, s.WHITE, s.WSH, 20); lx, ly = look; fx = lambda u, v: (r * math.sin(max(-1.35, min(1.35, u / r * 1.02 + lx * .62))) * math.sqrt(max(.05, 1 - (v / r) ** 2 * .55)), v); dk = s.f('#17141b'); yy = 20 + ly * 26
        for sd in (-1, 1):
            ex, ey = fx(sd * 37, yy); w = 8.6 * eye * max(.45, math.cos(math.asin(max(-1, min(1, ex / r))))) ** .7; h = 15.5 * eye
            if blink > .72: c.drawPath(path((ex - 11, ey), (ex, ey + 7, ex + 11, ey), close=False), s.ink(5.6))
            else: c.drawPath(oval(ex, ey, w * (1 + blink * .25), h * (1 - blink)), dk)
            if abs(brow) > .02: bx, bz = fx(sd * 38, yy - 34 - brow * 9); c.drawPath(path((bx - 14, bz + (sd * -tilt) * 7 + 2), (bx, bz - 5, bx + 14, bz + (sd * tilt) * 7 + 2), close=False), s.ink(6.4 * min(1, abs(brow) * 3)))
        mx, my = fx(0, yy + 36); W = (17 + 5 * wide) * max(.55, math.cos(math.asin(max(-1, min(1, mx / r)))))
        if mouth < .06: c.drawPath(path((mx - W, my - 2), (mx, my + 9 * smile, mx + W, my - 2), close=False), s.ink(5.2))
        else:
            o = 7 + 22 * mouth; W *= 1.0 - .28 * mouth * (1 - wide); q = path((mx - W, my - 3), (mx, my - 3 + 4 * smile, mx + W, my - 3), (mx + W * .9, my - 3 + o, mx, my - 3 + o), (mx - W * .9, my - 3 + o, mx - W, my - 3)); c.drawPath(q, s.f('#5c1f2b')); c.save(); c.clipPath(q, True); c.drawPath(oval(mx, my + o + 1, W * .8, o * .5), s.f('#e0707a')); c.restore(); c.drawPath(q, s.ink(4.8))
        c.restore()
    def legs(s, c, hip, feet, face=1, front=.6):
        """feet: ((x, y, toe angle), ...) far leg first"""
        for i, (x, y, a) in enumerate(feet):
            h = (hip[0] + (-34 if i == 0 else 34) * front, hip[1]); k, an = ik(h, (x, y - 26), 88, 84, -face); d = s.JEAN2 if i == 0 else s.JEAN; c.save(); c.translate(x, y - 26); c.rotate(a); f = face; s.shape(c, path((-24 * f, -4), (-30 * f, 26), (46 * f, 26), (52 * f, 8, 30 * f, 0), (12 * f, -6, 8 * f, -14), (-20 * f, -14)), s.WHITE, s.WSH, 8); c.drawPath(path((-30 * f, 18), (49 * f, 18), close=False), s.ink(s.lw * .6)); c.drawPath(path((12 * f, -4), (20 * f, 4), close=False), s.ink(s.lw * .5)); c.drawPath(path((20 * f, -2), (28 * f, 6), close=False), s.ink(s.lw * .5)); c.restore(); s.limb(c, h, k, an, 40, 29, d, s.JEAN2 if i else '#24344c', True)
