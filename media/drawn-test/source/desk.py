#!/usr/bin/env python3
"""Rig ONE drawn picture so it lives: blinks, a head that turns, a writing hand, breathing, steam, light, dust, camera.
   python3 desk.py out.mp4            whole clip (with sound)
   python3 desk.py --still 3.9 a.png  one frame
   python3 desk.py --plates dir       the cleaned layers, to look for holes"""
import sys, os, subprocess, wave
from multiprocessing import Pool
import numpy as np, cv2
cv2.setNumThreads(1)
W, H, FPS, DUR = 1920, 1080, 30, 9.0
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = cv2.imread(os.path.join(HERE, '../pictures/desk.png'))
X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
rng = np.random.default_rng(7)

def sm(a, b, t):
    k = np.clip((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)
def poly(pts, blur=0.8, grow=0):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(pts) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    if grow: m = cv2.dilate(m, np.ones((2 * grow + 1,) * 2, np.uint8))
    m = m.astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), blur) if blur else m
def gauss(cx, cy, sx, sy): return np.exp(-((X - cx) / sx) ** 2 / 2 - ((Y - cy) / sy) ** 2 / 2)

# ---------------------------------------------------------------- layers cut from the picture
HC, HR = (975.5, 270.0), (205.0, 206.5)                       # head disc, ink line included
head_m = np.clip((1 - np.sqrt(((X - HC[0]) / HR[0]) ** 2 + ((Y - HC[1]) / HR[1]) ** 2)) * 205 + .5, 0, 1)
HAND = [(645, 636), (652, 627), (664, 624), (672, 634), (735, 744), (758, 751), (775, 763), (780, 780), (783, 810), (774, 817),
        (783, 843), (788, 873), (757, 851), (749, 838), (737, 849), (722, 851), (710, 859), (692, 860), (672, 873), (645, 869),
        (619, 862), (597, 849), (560, 846), (545, 825), (538, 795), (544, 762), (566, 738), (600, 726), (640, 729), (647, 734), (680, 723), (684, 709)]
hand_m = poly(HAND, .9, 1)
EYES = [((930.5, 355.0), 24), ((1036.0, 383.0), 24)]          # centre, lean in degrees
MOUTH = (962, 418)

def clean():
    base = SRC.copy()
    steam = poly([(238, 676), (240, 600), (238, 540), (300, 535), (335, 590), (325, 640), (300, 678)], 0)
    g = cv2.cvtColor(SRC, cv2.COLOR_BGR2GRAY).astype(np.float32)
    # steam: pale strands over dark books -> take them out
    hi = g - cv2.GaussianBlur(cv2.erode(g, np.ones((19, 19))), (0, 0), 6)
    sm_m = ((hi > 7) & (steam > 0)).astype(np.uint8) * 255
    # (the books lie flat, so each row is filled straight across from its own left and right)
    hole = cv2.dilate(sm_m, np.ones((9, 9))) > 0
    for y in range(530, 675):
        xs = np.where(hole[y, 225:350])[0] + 225
        if len(xs):
            ok = np.setdiff1d(np.arange(205, 375), xs)
            for c in range(3): base[y, xs, c] = np.interp(xs, ok, SRC[y, ok, c])
    # body plate: head taken away
    hd = cv2.dilate(head_m, np.ones((9, 9)))
    body = cv2.inpaint(base, (hd > 0).astype(np.uint8) * 255, 4, cv2.INPAINT_TELEA).astype(np.float32)
    P = body.copy()                                                      # what the head hides: hood, band, neck, ear pad
    def put(pts, col, blur=1.0):
        nonlocal P
        m = poly(pts, blur)[..., None]; P = P * (1 - m) + np.array(col, np.float32) * m
    def ink(pts, w):
        nonlocal P
        m = np.zeros((H, W), np.uint8); cv2.polylines(m, [np.round(np.array(pts) * 16).astype(np.int32)], False, 255, w, cv2.LINE_AA, 4)
        m = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), .8)[..., None]; P = P * (1 - m) + np.array([14, 18, 26.]) * m
    s = lambda x, y: np.median(SRC[y - 3:y + 4, x - 3:x + 4].reshape(-1, 3), 0)
    top = [(762, 336), (790, 327), (830, 318), (900, 309), (975, 306), (1050, 318), (1105, 352), (1140, 398)]
    put(top + [(1135, 440), (1090, 470), (850, 470), (790, 400), (762, 372)], s(738, 372))
    put([(768, 343), (800, 335), (860, 325), (975, 322), (1060, 335), (1110, 375), (1125, 420), (1090, 470), (850, 470), (800, 420), (776, 372)], s(752, 392) * .8)
    ink(top, 4)
    ink([(787, 396), (791, 372), (802, 350), (822, 335), (850, 326)], 13)
    put([(806, 402), (815, 392), (850, 380), (1000, 380), (1020, 450), (1003, 492), (860, 492), (838, 440), (812, 430)], s(885, 505))
    put([(822, 434), (829, 428), (838, 425.5), (848, 425.5), (857, 429), (865, 436), (871, 446), (876, 458), (879, 472), (880, 490), (850, 500)], s(858, 470))
    hdm = cv2.GaussianBlur((hd > .02).astype(np.float32), (0, 0), 1.2)[..., None]
    body = np.clip(body * (1 - hdm) + P * hdm, 0, 255).astype(np.uint8)
    # page + hoodie under the writing hand
    hm = (cv2.dilate(hand_m, np.ones((5, 5))) > .02)
    hm |= poly([(640, 860), (700, 850), (812, 852), (812, 872), (780, 880), (640, 884)], 0) > 0      # its shadow, redrawn live
    page = body.copy()
    page = cv2.inpaint(page, hm.astype(np.uint8) * 255, 4, cv2.INPAINT_TELEA)
    pg = poly([(500, 853), (740, 838), (800, 838), (858, 848), (905, 905), (640, 905), (520, 900)], 3)[..., None]
    ref = np.zeros_like(SRC, np.float32); ref[:] = 0
    # smooth page colour: a plane fitted to the unmarked page
    sel = (poly([(520, 870), (850, 860), (960, 950), (600, 985)], 0) > 0) & (g > 170) & ~hm
    A = np.c_[X[sel], Y[sel], np.ones(sel.sum())]
    for c in range(3):
        k, *_ = np.linalg.lstsq(A, body[..., c][sel].astype(np.float32), rcond=None)
        ref[..., c] = k[0] * X + k[1] * Y + k[2]
    under = (hm.astype(np.float32) * (Y > 838))[..., None]
    under = cv2.GaussianBlur(under, (0, 0), 3)[..., None] * pg
    page = page * (1 - under) + ref * under
    # the line being written: remove, keep as ink that comes back with the pencil
    ln = poly([(726, 892), (726, 872), (862, 862), (862, 880)], 0) > 0
    lnf = cv2.GaussianBlur(ln.astype(np.float32), (0, 0), 3)[..., None]
    page = page * (1 - lnf) + ref * lnf
    # behind the hand: hoodie hem, a strip of desk, the far edge of the page, two creases
    hs = cv2.GaussianBlur(hm.astype(np.float32), (0, 0), 1.0)[..., None]
    edge = [(497, 852), (600, 849), (680, 842), (740, 838), (800, 838), (858, 850)]
    P = page.astype(np.float32)
    put([(600, 814), (800, 814)] + edge[:0:-1], s(830, 826))
    ink([(600, 813), (805, 813)], 4); ink(edge[1:], 3)
    ink([(691, 598), (686, 632), (680, 655), (667, 678), (637, 721)], 3); ink([(671, 598), (676, 630), (680, 650)], 2)
    page = page * (1 - hs) + P * hs
    # face without features
    fm = np.zeros((H, W), np.uint8)
    for (cx, cy), a in EYES: cv2.ellipse(fm, (int(cx), int(cy)), (22, 35), a, 0, 360, 255, -1)
    cv2.ellipse(fm, MOUTH, (24, 16), 15, 0, 360, 255, -1)
    face = cv2.inpaint(SRC, fm, 6, cv2.INPAINT_TELEA).astype(np.float32)
    soft = cv2.GaussianBlur(face, (0, 0), 9); fmf = cv2.GaussianBlur(fm.astype(np.float32) / 255, (0, 0), 3)[..., None]
    face = face * (1 - fmf) + soft * fmf
    return page.astype(np.float32), face, ref
PAGE, FACE, REF = clean()
HANDL = SRC.astype(np.float32)
_far = np.clip((np.abs(HANDL - REF).max(2) - 34) / 30, 0, 1)                  # no page colour round the pencil tip
hand_m = np.where((X > 733) & (Y > 838), hand_m * _far, hand_m).astype(np.float32)
_wx = [738.]; _wy = [0.]                                                     # his handwriting: one uneven zigzag, with word gaps
while _wx[-1] < 860: _wx.append(_wx[-1] + rng.uniform(2.2, 5.2)); _wy.append((1 if len(_wx) % 2 else -1) * rng.uniform(1.2, 6.2))
WR = np.zeros((H, W), np.uint8)
for a, b, c, d in zip(_wx, _wy, _wx[1:], _wy[1:]):
    if not (768 < a < 774 or 812 < a < 818):
        cv2.line(WR, (int(a * 16), int((881 - (a - 745) * .075 + b) * 16)), (int(c * 16), int((881 - (c - 745) * .075 + d) * 16)), 255, 1, cv2.LINE_AA, 4)
WR = cv2.GaussianBlur(WR.astype(np.float32) / 255, (0, 0), .6) * 1.25

# ---------------------------------------------------------------- the performance
BL = [1.15, 3.02, 4.75, 6.35, 8.2]
def act(t):
    p = {}
    look = sm(3.0, 3.35, t) - sm(5.9, 6.45, t)                                # to the laptop and back
    p['look'] = look; p['happy'] = sm(3.6, 3.9, t) - sm(6.0, 6.6, t)
    p['ping'] = np.exp(-max(0, t - 2.8) * 1.3) * (t > 2.8)
    p['blink'] = max(np.exp(-((t - b) / .055) ** 2) for b in BL)
    breath = np.sin(2 * np.pi * t / 3.4)
    p['breath'] = breath
    w = sm(.0, .25, t) - sm(2.65, 2.95, t) + sm(6.6, 6.9, t)                  # writing on / off
    prog = (np.clip(t, 0, 2.75) + np.clip(t - 6.7, 0, 9) ) / 5.05             # how far along the line
    word = np.sin(2 * np.pi * t * 1.25)
    p['hx'] = -34 + 82 * prog + w * (2.6 * np.sin(2 * np.pi * 5.1 * t) + 2 * word)
    p['hy'] = 7 - 8 * prog + w * (2.6 * np.sin(2 * np.pi * 5.1 * t + 1.1) + 1.2 * np.sin(2 * np.pi * 7.9 * t)) - 7 * look
    p['ha'] = w * 1.0 * np.sin(2 * np.pi * 5.1 * t + .5) - 2.5 * look
    p['tip'] = 787 - 34 + 82 * prog; p['write'] = w
    # head: follows the line, bobs on the breath, turns late and settles (overshoot)
    settle = np.exp(-max(0, t - 3.25) * 5) * np.sin(max(0, t - 3.25) * 13) * (t > 3.25)
    p['rot'] = -.9 + 1.5 * prog + .5 * np.sin(t * 1.7) + 3.4 * look + 1.0 * settle
    p['dx'] = -2 + 4 * prog + 6 * look; p['dy'] = -1.8 * breath - 7 * look + 1.2 * w * np.sin(t * 8)
    p['fx'] = -5 + 9 * prog + 62 * look; p['fy'] = 2 * np.sin(t * 2.1) - 34 * look
    p['cam'] = sm(-2, DUR + 2, t)
    return p

LAMP = np.exp(-(((X - 330) / 620) ** 2 + ((Y - 330) / 520) ** 2)); LAP = np.exp(-(((X - 1600) / 420) ** 2 + ((Y - 690) / 330) ** 2))
BULB = gauss(300, 178, 70, 48)
BODYW = np.clip(gauss(905, 640, 330, 190) * 1.25, 0, 1)
DEPTH = cv2.GaussianBlur(np.maximum(poly([(405, 830), (450, 640), (650, 440), (780, 330), (1150, 400), (1390, 800), (1390, 1080), (0, 1080), (0, 815)], 0) * .55,
                                    poly([(1290, 860), (1740, 430), (1920, 430), (1920, 1010), (1600, 1010)], 0)), (0, 0), 46)
SLEEVE = np.clip(1 - np.hypot((X - 575) / 175, (Y - 775) / 115), 0, 1); SLEEVE = SLEEVE ** .8 * np.clip((852 - Y) / 14, 0, 1)
STR = [gauss(863, 0, 16, 1e9) * np.clip((Y - 585) / 160, 0, 1.05) ** 1.4 * (Y < 772), gauss(981, 0, 16, 1e9) * np.clip((Y - 585) / 160, 0, 1.05) ** 1.4 * (Y < 772)]
DUST = np.c_[rng.uniform(60, 900, 60), rng.uniform(200, 800, 60), rng.uniform(.6, 1.9, 60), rng.uniform(0, 6.3, 60), rng.uniform(4, 13, 60)]

def aff(img, m, rot, cx, cy, dx, dy, s=1.):
    M = cv2.getRotationMatrix2D((cx, cy), -rot, s); M[0, 2] += dx; M[1, 2] += dy
    pre = np.dstack([img * m[..., None], m]).astype(np.float32)
    return cv2.warpAffine(pre, M, (W, H), flags=cv2.INTER_CUBIC, borderValue=0)
def over(a, l, k=1.): return a * (1 - np.clip(l[..., 3:], 0, 1) * k) + l[..., :3] * k
def aapoly(pts, r=0): return poly(pts, .7)

def face_layer(p):
    f = FACE.copy(); fx, fy = p['fx'], p['fy']
    for i, ((cx, cy), lean) in enumerate(EYES):
        ex, ey = cx + fx * (.96 if i else 1.06), cy + fy
        wide = 1 + .10 * p['happy']; sx = 14.2 * (1 - .10 * p['look'] * i); sy = 28.5 * wide
        a = np.deg2rad(lean - 14 * p['look'])
        u = (X - ex) * np.cos(a) + (Y - ey) * np.sin(a); v = -(X - ex) * np.sin(a) + (Y - ey) * np.cos(a)
        op = 1 - p['blink']
        vy = v + 3 * (1 - op)
        if op > .16:
            d = 1 - np.sqrt((u / sx) ** 2 + (vy / (sy * op)) ** 2); m = np.clip(d * min(sx, sy * op) + .5, 0, 1)[..., None]
            f = f * (1 - m) + np.array([6, 7, 10.]) * m
            gl = np.clip((1 - np.sqrt(((u - 1.5) / 6.6) ** 2 + ((v + 17 * wide * op) / (8.2 * op)) ** 2)) * 6 + .5, 0, 1)[..., None] * m
            c = np.array([222, 226, 228.]) * (1 - .25 * p['look']) + np.array([255, 222, 170.]) * .25 * p['look']
            f = f * (1 - gl) + c * gl
        else:                                                             # closed: a soft ink curve
            q = v - 2 - (u / 15) ** 2 * -5
            m = (np.clip(2.6 - np.abs(q), 0, 1) * np.clip(16 - np.abs(u), 0, 1))[..., None]
            f = f * (1 - m) + np.array([22, 28, 40.]) * m
    mx, my = MOUTH[0] + fx * 1.02, MOUTH[1] + fy; a = np.deg2rad(14 - 9 * p['look'])
    u = (X - mx) * np.cos(a) + (Y - my) * np.sin(a); v = -(X - mx) * np.sin(a) + (Y - my) * np.cos(a)
    hp = p['happy']; w = 15 + 7 * hp; dp = 6.5 + 5 * hp
    top = dp * .5 - dp * (u / w) ** 2
    if hp > .25:                                                          # opens into a grin
        o = 13 * sm(.25, 1, hp); lo = top + o * np.clip(1 - (u / w) ** 2, 0, 1) ** .5; up = top * .25 - 1
        m = (np.clip(v - up + .5, 0, 1) * np.clip(lo - v + .5, 0, 1) * np.clip(w - np.abs(u), 0, 1))[..., None]
        f = f * (1 - m) + np.array([34, 30, 74.]) * m
        tg = m * np.clip(1.2 - np.hypot(u / 11, (v - lo.max() + 2) / 6)[..., None], 0, 1).clip(0, 1); f = f * (1 - tg) + np.array([96, 98, 214.]) * tg
        q = np.minimum(np.abs(v - up), np.abs(v - lo))
    else: q = np.abs(v - top)
    m = (np.clip(2.2 - q, 0, 1) * np.clip(w + .6 - np.abs(u), 0, 1))[..., None]
    f = f * (1 - m) + np.array([30, 38, 58.]) * m
    return f

def frame(t):
    p = act(t); br = p['breath']
    # --- body plate: breath, sleeve that follows the hand, swinging cords
    fx = SLEEVE * p['hx'] * .92; fy = BODYW * -2.6 * br + SLEEVE * p['hy'] * .8
    for i, s in enumerate(STR): fx = fx + s * (3.2 * np.sin(t * 2.3 + i * .7) + 5 * p['look'] * np.sin(t * 6 + i))
    pg = PAGE.copy()
    # pencil line coming back as it is written
    ink = WR * np.clip(p['tip'] - 1 - X, 0, 1)
    pg = pg * (1 - .75 * ink[..., None]) + np.array([52, 62, 84.]) * .75 * ink[..., None]
    img = cv2.remap(pg.astype(np.float32), X - fx.astype(np.float32), Y - fy.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    # --- shadow of the hand on the page, then the hand
    sh = aff(np.zeros_like(SRC, np.float32), hand_m, p['ha'], 600, 800, p['hx'] + 17, p['hy'] + 13)[..., 3]
    sh = cv2.GaussianBlur(sh, (0, 0), 3) * poly([(500, 853), (740, 838), (800, 838), (858, 848), (1000, 960), (590, 990)], 2)
    img *= 1 - np.clip(sh, 0, 1)[..., None] * np.array([.40, .36, .30])
    img = over(img, aff(HANDL, hand_m, p['ha'], 600, 800, p['hx'], p['hy']))
    # --- steam
    st = np.zeros((H, W), np.float32); ys = np.arange(520, 684)
    for k, (x0, ph) in enumerate(((262, 0), (292, 2.4))):
        up = (690 - ys) / 170.
        cx = x0 + 17 * up ** .8 * np.sin(up * 6.2 - t * 1.9 + ph) + 7 * np.sin(up * 11 - t * 2.7 + ph) * up
        wd = 3 + 11 * up; al = np.sin(np.pi * np.clip(up, 0, 1)) ** .8 * (.55 + .45 * np.sin(up * 7 - t * 2.2 + ph * 2))
        st[520:684] += (al[:, None] * np.exp(-((X[520:684] - cx[:, None]) / wd[:, None]) ** 2)).astype(np.float32)
    img += cv2.GaussianBlur(st, (0, 0), 2)[..., None] * np.array([62, 84, 100.])
    # --- head
    lay = aff(face_layer(p), head_m, p['rot'], 960, 475, p['dx'], p['dy'])
    ns = cv2.GaussianBlur(cv2.warpAffine(lay[..., 3], np.float32([[1, 0, 0], [0, 1, 12]]), (W, H)), (0, 0), 7) * gauss(945, 490, 90, 45)
    img *= 1 - .22 * ns[..., None]
    img = over(img, lay)
    # --- light: bulb breathes, laptop picture changes, ping
    fl = .018 * np.sin(t * 7.3) + .014 * np.sin(t * 11.9 + 1) + .010 * np.sin(t * 23)
    img *= 1 + (LAMP * fl * 1.6)[..., None] * np.array([.7, .95, 1.1])
    img += (BULB * (10 + 260 * fl))[..., None] * np.array([.35, .75, 1.])
    lg = .05 * np.sin(t * 1.9) + .035 * np.sin(t * 5.1 + 2) + .55 * p['ping'] + .16 * p['look']
    img *= 1 + (LAP * lg)[..., None] * np.array([1.15, .75, .35])
    img += (LAP * (8 * p['look'] + 26 * p['ping']))[..., None] * np.array([1., .62, .2])
    # --- parallax + slow push in
    c = p['cam']; px = (c - .5) * 26 * DEPTH - (c - .5) * 9; z = 1.035 + .055 * c; ccx, ccy = 955 + 10 * c, 520 - 20 * c
    mx = (X - W / 2) / z + ccx - px; my = (Y - H / 2) / z + ccy + 2 * np.sin(t * .9)
    img = cv2.remap(np.clip(img, 0, 255).astype(np.float32), mx.astype(np.float32), my.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    # --- dust in the lamp light, only seen where it is lit
    d = np.zeros((H, W), np.float32)
    for x, y, r, ph, sp in DUST:
        xx = x + 26 * np.sin(t * .4 + ph) + sp * t * .5; yy = y - sp * t + 10 * np.sin(t * .7 + ph * 2)
        cv2.circle(d, (int(xx * 16), int(yy * 16)), int(r * 16), float(.35 + .35 * np.sin(t * 1.6 + ph)), -1, cv2.LINE_AA, 4)
    img += (cv2.GaussianBlur(d, (0, 0), 1.1) * LAMP)[..., None] * np.array([90, 165, 215.])
    vg = 1 - .17 * np.clip(np.hypot((X - 960) / 1150, (Y - 540) / 700) - .55, 0, 1)
    return np.clip(img * vg[..., None], 0, 255).astype(np.uint8)

def sound(path):
    sr = 48000; n = int(DUR * sr); t = np.arange(n) / sr; r = np.random.default_rng(3)
    def band(x, lo, hi):
        F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / sr); F *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4); return np.fft.irfft(F, len(x))
    a = band(r.standard_normal(n), 60, 420); a = a / a.std() * .006                                     # quiet room
    w = np.array([act(x)['write'] for x in t[::480]]); w = np.interp(t, t[::480], w)
    sp = np.abs(np.cos(2 * np.pi * 5.1 * t)) ** 1.5 * (.55 + .45 * np.sin(2 * np.pi * 1.25 * t) ** 2)    # louder when the pencil moves
    s = band(r.standard_normal(n), 1800, 6500); a += s / s.std() * .022 * sp * w
    for f, d, g in ((1174.7, 0, .05), (1568, .11, .05)):                                                # our own two-note chime
        k = np.maximum(0, t - 2.8 - d); a += g * np.sin(2 * np.pi * f * k) * np.exp(-k * 7) * (1 - np.exp(-k * 900)) * (t > 2.8 + d)
    fade = np.clip(t / .15, 0, 1) * np.clip((DUR - t) / .4, 0, 1)
    with wave.open(path, 'wb') as o: o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr); o.writeframes((np.clip(a * fade * 3.2, -1, 1) * 32767).astype('<i2').tobytes())

def job(i): return frame(i / FPS).tobytes()
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--still': cv2.imwrite(a[2], frame(float(a[1])))
    elif a[0] == '--plates':
        cv2.imwrite(a[1] + '/page.png', PAGE); cv2.imwrite(a[1] + '/face.png', FACE)
    else:
        sound(a[0] + '.wav')
        ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', a[0] + '.wav',
                               '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', a[0]], stdin=subprocess.PIPE)
        with Pool(max(1, os.cpu_count() - 1)) as pool:
            for b in pool.imap(job, range(int(DUR * FPS)), 2): ff.stdin.write(b)
        ff.stdin.close(); sys.exit(ff.wait())
