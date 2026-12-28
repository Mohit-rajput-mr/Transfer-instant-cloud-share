"""Backgrounds, each drawn ONCE (our ink-and-paint look, everything made by code): python bg.py desk|workshop
writes bg/<name>.jpg (whole room), bg/<name>_front.png (things in front of the character) and bg/<name>.json (where floor / neck points land)."""
import sys, os, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', '..', 'orbi-toon', 'source'))
os.environ.setdefault('TOON_TMP', '/tmp'); from toon import *; import study, room
W, H = 2560, 1440
SETS = {'desk': dict(eye=(-.62, -1.80, 1.66), to=(.13, -.20, .945), lens=29.5, key=(.50, .62, -.60), kc=(.98, .92, .83), sh=(.60, .54, .66), front=lambda P: (P[..., 1] < -.108) & (P[..., 2] > .60), pts=dict(neck=(0, .10, .93), neck1=(0, .10, 1.93), handR=(-.14, -.44, .72), handL=(.15, -.42, .72), tip0=(-.205, -.44, .715), tip1=(-.05, -.44, .720), lineup=(-.205, -.40, .715), mug=(-.42, -.70, .775))),
        'workshop': dict(eye=(.10, -4.05, 1.12), to=(.10, 0, 1.16), lens=30, key=(.62, .72, -.70), kc=(.94, .86, .80), sh=(.38, .37, .58), front=None, pts=dict(floor0=(-2.6, -.2, 0), floor=(0, -.2, 0), up1=(0, -.2, 1), moon=(1.25, 2.3, 2.2)))}
def go(name):
    c = SETS[name]; sc = reset(W, H, 8); cam = sc.camera; key_dir(c['key']); lamps = study.study(os.environ['TOON_TMP']) if name == 'desk' else (room.room(os.environ['TOON_TMP']), room.LAMPS)[1]
    look(cam, c['eye'], c['to']); cam.data.lens = c['lens']; bpy.context.view_layer.update(); p = passes(); C = paint(p, c['eye'], lamps, key=c['kc'], shade=c['sh'], inkk=1.05)
    M = np.array(cam.matrix_world.inverted()); f = c['lens'] / 36 * W
    def proj(q): v = M @ np.r_[np.asarray(q, float), 1]; return [W / 2 + f * v[0] / -v[2], H / 2 - f * v[1] / -v[2]]
    fr = c['front'](p['P']).astype(np.float32) * p['a'] if c['front'] else None
    if name == 'desk':                                                                                     # the visible beam of the lamp, on the wall and on the desk
        L = study.LAMP; ax = nrm(study.AIM - L); s1 = nrm(np.cross(ax, (0, 1, 0))); s2 = np.cross(ax, s1); q = np.linspace(0, 2 * np.pi, 40); pt = [proj(L + ax * z + (s1 * np.cos(a) + s2 * np.sin(a)) * r) for z, r in ((.06, .10), (.62, .40)) for a in q]; m = np.zeros((H, W), np.float32); cv2.fillConvexPoly(m, cv2.convexHull(np.float32(pt)).astype(np.int32), 1., cv2.LINE_AA); m = cv2.GaussianBlur(m, (0, 0), 9); d = np.mgrid[0:H, 0:W].astype(np.float32); o = proj(L); fall = np.exp(-np.hypot(d[1] - o[0], d[0] - o[1]) / 620.); C = C * (1 - .0) + (m * fall * .26)[..., None] * np.float32([1, .82, .50]) * np.clip(1.05 - C, 0, 1)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32); C = C * (1 - .34 * np.clip(np.hypot((x / W - .46) * 1.1, y / H - .5) - .36, 0, 1) * 1.7)[..., None]; C = np.clip(C, 0, None); C = np.where(C > .84, .84 + .16 * np.tanh((C - .84) / .16), C); u = np.uint8(np.clip(C, 0, 1) * 255 + .5)[..., ::-1]
    cv2.imwrite(f'{HERE}/bg/{name}.jpg', u, [1, 95])
    if fr is not None: a = cv2.erode(fr, np.ones((2, 2))); a = cv2.GaussianBlur(cv2.dilate(a, np.ones((3, 3))), (0, 0), .8); cv2.imwrite(f'{HERE}/bg/{name}_front.png', np.dstack([u, np.uint8(a * 255)]))
    json.dump({k: [round(z, 1) for z in proj(v)] for k, v in c['pts'].items()}, open(f'{HERE}/bg/{name}.json', 'w')); print(name, open(f'{HERE}/bg/{name}.json').read(), flush=True)
go(sys.argv[1])
