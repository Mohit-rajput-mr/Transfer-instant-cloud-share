"""python film.py frames a b rs samples   ·   python film.py still t out.png [rs]"""
import sys, json, os, time
from hero import *; import room
HERE = os.path.dirname(os.path.abspath(__file__)); FPS = float(os.environ.get('FILM_FPS', 24)); DUR = 11.8
VO = {l['key']: l for l in json.load(open(f'{HERE}/vo/lines.json'))['lines']}; AT = {'hi': 2.80, 'code': 5.10, 'go': 8.65}
LIP = json.load(open(f'{HERE}/vo/lips.json'))
def key(t, ks, ease=True):
    ks = sorted(ks, key=lambda k: k[0])
    if t <= ks[0][0]: return np.asarray(ks[0][1], float)
    for (a, u), (b, v) in zip(ks, ks[1:]):
        if t <= b: k = (t - a) / (b - a); k = k * k * (3 - 2 * k) if ease else k; return np.asarray(u, float) * (1 - k) + np.asarray(v, float) * k
    return np.asarray(ks[-1][1], float)
def spring(t, t0, a=1., f=2.6, d=5.): return a * np.exp(-d * (t - t0)) * np.sin(2 * np.pi * f * (t - t0)) if t > t0 else 0.
P2 = np.pi / 2
STEPS = {'L': [(-9, -2.52, .07, P2), (.80, -1.60, .07, P2), (1.60, -.68, .07, P2 - .05), (2.42, .115, .02, .32)], 'R': [(-.40, -2.98, -.07, P2), (.40, -2.06, -.07, P2), (1.20, -1.14, -.07, P2), (2.00, -.24, -.05, 1.0), (2.80, -.105, .03, -.20)]}
SW = .33
def foot(e, t):
    S = STEPS[e]
    for (ta, xa, ya, wa), (tb, xb, yb, wb) in zip(S, S[1:]):
        if t < tb - SW: p = -.55 * sstep(tb - SW - .15, tb - SW, t) + .30 * (1 - sstep(ta, ta + .09, t)) * (ta > 0 and ta < 2.2); x, y, w, z = xa, ya, wa, 0; break
        if t < tb: k = (t - tb + SW) / SW; q = k * k * (3 - 2 * k); x, y, w = xa + (xb - xa) * q, ya + (yb - ya) * q, wa + (wb - wa) * q; z = .085 * np.sin(np.pi * k) ** 1.1; p = -.55 * (1 - sstep(0, .55, k)) + .30 * sstep(.5, 1, k) * (tb < 2.2); break
    else: (ta, x, y, w) = S[-1]; z = p = 0
    return dict(w=(x, y, z + max(.13 * np.sin(-p), .07 * np.sin(p), 0)), wyaw=w, pitch=p)
def bodyx(t): return -2.75 + 1.15 * t if t < 1.9 else -.565 + 1.15 * min(t - 1.9, .98) - 1.15 / 1.96 * min(t - 1.9, .98) ** 2
def reach(t):
    """how high the hips can ride over the feet that stand on the floor"""
    H = .795
    for e in 'LR':
        f = foot(e, t); S_ = STEPS[e]
        if any(b[0] - SW + .02 < t < b[0] - .02 for b in S_[1:]): continue
        p = f['pitch']; ax = f['w'][0] - .088 * np.sin(p) * np.sin(f['wyaw']); az = f['w'][2] + .088 * np.cos(p); H = min(H, az + np.sqrt(max(.05, .660 ** 2 - (ax - bodyx(t) ) ** 2)) + .045)
    return H
HT = np.arange(-.3, 12.3, .01); _H = np.array([reach(t) for t in HT]); _H = np.convolve(np.pad(_H, 9, 'edge'), np.hanning(21)[1:-1] / np.hanning(21).sum(), 'valid')
def lip(t):
    for k, a in AT.items():
        i = (t - a) * LIP['fps']; m = LIP[k]
        if 0 <= i < len(m) - 1: j = int(i); f = i - j; return [m[j][q] * (1 - f) + m[j + 1][q] * f for q in (0, 1)]
    return [0, .5]
BL = [.9, 2.45, 4.35, 6.25, 8.35, 9.75]
def act(t):
    wk = 1 - sstep(1.9, 2.55, t); br = np.sin(2 * np.pi * t / 3.1); ph = 2 * np.pi * t / .8
    yaw = float(key(t, [(1.85, P2), (2.62, .10), (6.85, .10), (7.35, .34), (8.10, .32), (8.6, .06)]))
    sL, sR = -np.cos(ph), np.cos(ph)
    dn = lambda sg: dict(p=(sg * .245, .05, .715 + .004 * br), d=(sg * .06, .14, -1), n=(-sg, .15, 0), curl=.34, pole=(sg * .5, -1, -.25))
    def H(e, sg):
        ks = [(-1, dn(sg))]; s_ = sL if e == 'L' else sR
        if e == 'R': ks += [(2.55, dn(sg)), (2.95, dict(p=(-.33, .17, 1.20), d=(-.05, .1, 1), n=(.1, 1, 0), curl=.06, pole=(-.8, -.4, -.8))), (4.25, dict(p=(-.33, .17, 1.20), d=(-.05, .1, 1), n=(.1, 1, 0), curl=.06, pole=(-.8, -.4, -.8))), (4.75, dn(sg))]
        ks += [(5.05, dn(sg)), (5.42, dict(p=(sg * .13, .185, .99), d=(-sg * .85, .10, .35), n=(-.05 * sg, -1, .1), curl=.18, pole=(sg * 1, -.3, -.6))), (6.05, dict(p=(sg * .13, .185, .98), d=(-sg * .85, .10, .35), n=(-.05 * sg, -1, .1), curl=.18, pole=(sg * 1, -.3, -.6))), (6.42, dict(p=(sg * .35, .215, .93), d=(sg * .55, .75, .30), n=(-sg * .1, .1, 1), curl=.20, pole=(sg * .7, -.6, -.7))), (6.85, dict(p=(sg * .35, .21, .92), d=(sg * .55, .75, .28), n=(-sg * .1, .1, 1), curl=.22, pole=(sg * .7, -.6, -.7)))]
        if e == 'L': pt = dict(p=(.36, -.02, 1.27), d=(.50, -.62, .62), n=(.3, .5, -.8), curl=[.75, .02, .95, 1, 1], pole=(.8, -.2, -.8)); ks += [(7.30, pt), (8.05, pt)]
        else: ks += [(7.35, dn(sg)), (8.05, dn(sg))]
        ks += [(8.62, dict(p=(sg * .27, .24, .90), d=(sg * .35, .85, .15), n=(-sg * .05, .1, 1), curl=.20, pole=(sg * .7, -.7, -.7))), (9.15, dict(p=(sg * .37, .22, 1.00), d=(sg * .60, .65, .42), n=(-sg * .1, .15, 1), curl=.10, pole=(sg * .7, -.6, -.7))), (10.3, dict(p=(sg * .36, .22, .985), d=(sg * .60, .65, .40), n=(-sg * .1, .15, 1), curl=.12, pole=(sg * .7, -.6, -.7))), (10.95, dn(sg))]
        h = {k: key(t, [(a, np.broadcast_to(d[k], 5) if k == 'curl' else d[k]) for a, d in ks]) for k in ('p', 'd', 'n', 'curl', 'pole')}
        h['p'] = h['p'] + wk * np.array([0, .17 * s_, .055 * max(0, s_) + .01]); h['d'] = h['d'] + wk * np.array([0, .55 * s_ + .15, 0])
        if e == 'R': wv = sstep(2.85, 3.1, t) * (1 - sstep(4.0, 4.4, t)); w = np.sin(2 * np.pi * 2.3 * (t - 2.9)); h['p'] = h['p'] + wv * np.array([-.035 * w, 0, 0]); h['d'] = h['d'] + wv * np.array([-.42 * np.sin(2 * np.pi * 2.3 * (t - 2.9) - .7), 0, 0])
        tk = sstep(5, 5.3, t) * (1 - sstep(10.4, 10.9, t)); h['p'] = h['p'] + tk * np.array([0, 0, .012 * np.sin(t * 6.1 + sg)]); return h
    m, mw = lip(t); bl = max(np.exp(-((t - b) / .060) ** 4) for b in BL); wink = sstep(10.72, 10.80, t) * (1 - sstep(11.12, 11.24, t))
    land = sum(np.exp(-abs(t - k * .4) / .07) for k in range(6)) * wk
    hy = float(key(t, [(0, .0), (1.0, -.05), (1.75, -.10), (2.10, -.75), (2.62, -.02), (4.9, .04), (6.85, .02), (7.28, .52), (7.95, .48), (8.42, .0)]))
    hp = float(key(t, [(0, .02), (2.2, .0), (2.55, .07), (2.85, -.05), (5.0, .0), (5.5, .10), (6.0, .10), (6.45, -.03), (6.9, .0), (7.3, -.24), (7.95, -.22), (8.4, .03), (9.2, -.04), (10.8, .03)])) + .022 * m * np.sin(t * 9) + .02 * land
    ro = float(key(t, [(0, 0), (2.4, 0), (2.9, -.10), (4.6, -.03), (5.4, .06), (6.6, -.06), (7.3, 0), (8.4, 0), (9.0, .13), (10.4, .11), (10.8, -.10)])) + .012 * np.sin(t * 1.9) + spring(t, 2.62, .05)
    lk = key(t, [(0, (.35, 0)), (1.70, (.35, 0)), (1.85, (-1.0, .05)), (2.2, (-.7, 0)), (2.6, (0, 0)), (7.0, (0, 0)), (7.12, (.9, .6)), (7.9, (.7, .5)), (8.1, (0, 0)), (11, (0, 0))])
    wd = float(key(t, [(1.8, 0), (2.0, .9), (2.9, .6), (3.6, .1), (6.9, .1), (7.2, .7), (8.1, .2), (8.9, .5), (9.9, .1)])); bu = float(key(t, [(1.8, 0), (2.05, 1), (3.4, .5), (4.6, .1), (5.4, .4), (6.8, .2), (7.2, .9), (8.2, .3), (9.0, 1.0), (10.2, .5), (11, .3)])); hpy = float(key(t, [(0, .1), (2.6, .2), (3.0, .7), (4.6, .25), (7.2, .1), (8.2, .3), (10.4, .5), (10.8, .9)]))
    hip = np.interp(t, HT, _H) * wk + .790 * (1 - wk) + .004 * br * (1 - wk) - .020 * np.exp(-((t - 2.62) / .16) ** 2) - float(key(t, [(8.4, 0), (9.0, .012), (10.6, .010), (11, 0)]))
    v = 1.15 * wk
    return dict(pos=(bodyx(t) if True else 0, 0.0), yaw=yaw, hip=hip, sway=.018 * np.sin(ph) * wk + (1 - wk) * float(key(t, [(2.6, 0), (3.2, .025), (5, -.01), (7.3, -.02), (9, .02)])), lean=.10 * wk + float(key(t, [(2.3, 0), (2.62, -.05), (3.0, .03), (6.4, .02), (7.3, -.06), (8.3, 0), (9.0, .13), (10.4, .10), (10.9, 0)])) + .008 * br,
        side=.02 * np.sin(ph) * wk + float(key(t, [(2.6, 0), (3.1, .05), (4.5, 0), (7.3, -.06), (8.2, 0)])), twist=-.16 * np.cos(ph) * wk + float(key(t, [(6.9, 0), (7.3, .14), (8.0, .12), (8.5, 0)])), hyaw=hy + .16 * np.cos(ph) * wk * .5, hpitch=hp, hroll=ro, feet={e: foot(e, t) for e in 'LR'}, hands={'L': H('L', 1), 'R': H('R', -1)},
        wind=(-.62 * v + spring(t, 2.1, .7, 1.1, 2.2), 0, .25 * v), t=t, face=dict(blinkL=max(bl, 0), blinkR=max(bl, wink), look=lk, wide=wd, happy=hpy + .3 * wink, browup=bu, browtilt=.10 - .25 * bu, mouth=max(m, float(key(t, [(1.9, 0), (2.05, .30), (2.55, .22), (2.75, 0)])), float(key(t, [(10.6, 0), (10.8, .5), (11.8, .45)]))), mw=.80 + .45 * mw, smile=float(key(t, [(0, .45), (1.9, .4), (2.1, .0), (2.8, .8), (7.0, .8), (7.3, .5), (8.4, .7), (10.6, 1.1)]))))
def camera(t):
    e = key(t, [(0, (-1.35, -3.70, 1.05)), (2.4, (-.12, -3.30, 1.14)), (4.6, (.10, -2.25, 1.30)), (6.7, (.22, -2.40, 1.24)), (7.4, (-.10, -2.70, 1.16)), (8.15, (-.10, -2.65, 1.17)), (9.3, (.04, -1.92, 1.36)), (11.8, (.02, -1.62, 1.40))]); a = key(t, [(0, (-1.60, 0, .95)), (2.4, (.06, 0, 1.00)), (4.6, (.13, 0, 1.26)), (6.7, (.12, 0, 1.18)), (7.4, (.34, 0, 1.32)), (8.15, (.33, 0, 1.31)), (9.3, (.10, 0, 1.33)), (11.8, (.06, 0, 1.385))])
    return e + np.array([.012 * np.sin(t * .9), 0, .008 * np.sin(t * 1.3)]), a
DUST = np.random.default_rng(8).uniform((-3, -1.6, .2), (3.2, 2.1, 3.0), (90, 3))
def init(rs, spp):
    global h, cam, W, H; W, H = int(round(1920 * rs / 2)) * 2, int(round(1080 * rs / 2)) * 2; tmp = os.environ.setdefault('TOON_TMP', '/tmp'); sc = reset(W, H, spp); cam = sc.camera; cam.data.lens = 34; key_dir((.62, .72, -.70)); room.room(tmp); room.near(); h = Hero(BOY)
def proj(P):
    from mathutils import Matrix; M = np.array(cam.matrix_world.inverted()); q = np.c_[P, np.ones(len(P))] @ M.T; f = cam.data.lens / 36 * W; return np.c_[W / 2 + f * q[:, 0] / -q[:, 2], H / 2 - f * q[:, 1] / -q[:, 2]], -q[:, 2]
def frame(i):
    t = i / FPS; h.pose(**act(t)); eye, to = camera(t); look(cam, eye, to); bpy.context.view_layer.update(); p = passes(); fl = 1 + .03 * np.sin(t * 7.1) + .02 * np.sin(t * 12.7)
    C = paint(p, eye, [(a, b, c, g * fl) for a, b, c, g in room.LAMPS], key=(.92, .84, .80), shade=(.34, .34, .56), rim=((.42, .80, .42), (.55, .70, 1.0), .60), frame=i)
    k = H / 1080.; z = np.linalg.norm(np.float32(eye) - p['P'], axis=2)
    # moonlight falling through the window
    a = np.linspace(0, 2 * np.pi, 40); w0 = np.c_[room.WIN[0] + 1.05 * np.cos(a), np.full(40, 2.3), room.WIN[2] + 1.05 * np.sin(a)]; w1 = w0 + np.array([-1.15, -2.6, -1.75]); q, _ = proj(np.r_[w0, w1]); m = np.zeros((H // 4, W // 4), np.float32); cv2.fillConvexPoly(m, cv2.convexHull(np.round(q / 4 * 16).astype(np.int32)), 1., cv2.LINE_AA, 4)
    far = cv2.resize(sstep(3.2, 5.6, z).astype(np.float32), (W // 4, H // 4)); m = cv2.resize(cv2.GaussianBlur(m, (0, 0), 7 * k) * (.35 + .65 * far), (W, H)); C += m[..., None] * np.float32([.055, .085, .17])
    d = np.zeros((H, W), np.float32); D = DUST + np.c_[.10 * np.sin(t * .5 + DUST[:, 1] * 9), .06 * np.sin(t * .4 + DUST[:, 0] * 7), .05 * t - .10 * np.sin(t * .3 + DUST[:, 0] * 5)]; q, dz = proj(D)
    for (x, y), dd, s in zip(q, dz, DUST[:, 0]):
        if 0 < x < W and 0 < y < H and .8 < dd < z[int(y), int(x)]: cv2.circle(d, (int(x * 16), int(y * 16)), int(5.2 * k / dd * 16), float(.35 + .3 * np.sin(t * 2 + s * 20)), -1, cv2.LINE_AA, 4)
    C += cv2.GaussianBlur(d, (0, 0), .8 * k)[..., None] * np.float32([1, .88, .62])
    # the room goes a little soft when the lens is close to him, so the eye stays on the hero
    hm = cv2.dilate((p['prp'][..., 2] > .3).astype(np.float32), np.ones((int(3 * k) | 1,) * 2)); hm = cv2.GaussianBlur(hm, (0, 0), .7 * k)[..., None]; sg = float(np.interp(-eye[1], [1.6, 2.2, 3.2], [4.2, 2.6, .0])) * k
    if sg > .3: b = 1 - hm; C = C.astype(np.float32); B = cv2.GaussianBlur(C * b, (0, 0), sg) / np.maximum(cv2.GaussianBlur(b, (0, 0), sg), 1e-3)[..., None]; C = C * hm + B * b
    # soft focus on what is close to the lens
    nr = sstep(1.95, 1.55, z).astype(np.float32); nr = cv2.GaussianBlur(cv2.dilate(nr * (p['prp'][..., 2] < .3), np.ones((int(9 * k) | 1,) * 2)), (0, 0), 7 * k)[..., None] * (1 - hm); C = C * (1 - nr) + cv2.GaussianBlur(C.astype(np.float32), (0, 0), 7 * k) * nr
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); C *= (1 - .30 * np.clip(np.hypot((x / W - .5) * 1.15, y / H - .5) - .34, 0, 1) ** 1.0 * 1.6)[..., None]; C = np.clip(C, 0, None); C = np.where(C > .82, .82 + .18 * np.tanh((C - .82) / .18), C); return C * sstep(-.01, .28, t + .02)
if __name__ == '__main__':
    if sys.argv[1] == 'frames':
        a, b = int(sys.argv[2]), int(sys.argv[3]); init(float(sys.argv[4]), int(sys.argv[5])); os.makedirs('build/frames', exist_ok=True); os.makedirs('build/ov', exist_ok=True)
        for i in range(a, b): s = time.time(); save(frame(i), f'build/frames/{i:05d}.png'); print('frame', i, round(time.time() - s, 1), flush=True)
    else:
        init(float(sys.argv[4]) if len(sys.argv) > 4 else 1., 8)
        for t in sys.argv[2].split(','): s = time.time(); save(frame(float(t) * FPS), f'{sys.argv[3]}_{t}.png'); print('still', t, round(time.time() - s, 1), flush=True)
