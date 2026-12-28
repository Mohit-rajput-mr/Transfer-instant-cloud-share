"""python desk.py still t out.png [rs]  ·  python desk.py face out.png"""
import sys, time; from mascot import *; import study
os.environ.setdefault('TOON_TMP', '/tmp')
def start(W=1920, H=1080):
    global cam, h, LM; sc = reset(W, H, 8); cam = sc.camera; key_dir((.50, .62, -.60)); LM = study.study(os.environ['TOON_TMP']); h = Mascot()
BASE = dict(pos=(0, .06), hip=.47, lean=.20, hpitch=-.20, feet={'L': dict(p=(.13, .36, 0)), 'R': dict(p=(-.13, .30, 0))}, hands={'L': dict(p=(.150, .47, .735), d=(-.30, .90, -.10), n=(0, -.15, -1), curl=.26, pole=(1, -.2, -.6)), 'R': dict(p=(-.150, .45, .735), d=(.42, .85, -.06), n=(0, -.1, -1), curl=.30, pole=(-1, -.2, -.6))}, face=dict(look=(0, -.35), smile=.8, browup=.3))
def draw(eye, to, lens, i=0, **k):
    h.pose(**{**BASE, **k}); look(cam, eye, to); cam.data.lens = lens; bpy.context.view_layer.update(); p = passes(); C = paint(p, eye, LM, key=(1.0, .95, .87), shade=(.66, .60, .70), rim=((-.7, .5, .4), (1.0, .82, .55), .35), frame=i); return C
if __name__ == '__main__':
    start()
    if sys.argv[1] == 'still': save(draw((.16, -1.62, 1.66), (.06, -.10, .96), 33), sys.argv[2])
    if sys.argv[1] == 'face': save(draw((.05, -1.30, 1.28), (.02, 0, 1.12), 45, hpitch=0, hyaw=.18, hroll=.05, face=dict(look=(.1, 0), smile=1, browup=.5, mouth=.5)), sys.argv[2])
