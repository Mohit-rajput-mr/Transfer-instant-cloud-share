import sys, time; from hero import *
S = sys.argv[1]; which = sys.argv[2]; W, H = (1920, 1080)
sc = reset(W, H, 8); cam = sc.camera; key_dir((.55, .8, -.62))
h = Hero(BOY if 'boy' in which else GIRL)
A = dict(yaw=.0, hands={'L': dict(p=(.20, .10, .80), d=(-.2, .5, .6), n=(-.6, .3, .2), curl=.55), 'R': dict(p=(-.30, .16, 1.20), d=(-.10, .10, 1), n=(.1, 1, 0), curl=.08, pole=(-.8, -.3, -.7))}, hroll=-.08, hyaw=.12, lean=.02, sway=.03, face=dict(smile=1, mouth=.55, browup=.4))
def shot(name, eye, to, lens, **k):
    t = time.time(); h.pose(**{**A, **k}); look(cam, eye, to); cam.data.lens = lens; p = passes(); t1 = time.time()
    y = np.linspace(0, 1, H)[:, None, None]; bg = np.float32([.97, .80, .56]) * (1 - y) + np.float32([.93, .55, .42]) * y; bg = np.broadcast_to(bg, (H, W, 3)).astype(np.float32)
    save(paint(p, eye, bg=bg, rim=((.6, .7, .5), (.7, .9, 1), .35)), f'{S}/{name}.png'); print(name, round(t1 - t, 1), round(time.time() - t1, 1), flush=True)
if 'face' in which: shot('face_' + which.split('_')[0], (.0, -2.3, 1.44), (.0, 0, 1.44), 70)
if 'full' in which: shot('full_' + which.split('_')[0], (.45, -4.6, 1.15), (.0, 0, .90), 50)
if 'side' in which: shot('side_' + which.split('_')[0], (.0, -2.3, 1.44), (.0, 0, 1.44), 70, yaw=.85, hyaw=0)
