"""python faces.py out 0,1  -> portraits of the cast"""
import sys; from kids import *
os.environ.setdefault('TOON_TMP', '/tmp'); O = sys.argv[1]; W, H = 1000, 1200; BG = ('#f4d9a8', '#a9d6cf', '#f3b89a', '#cfc3ea', '#a8cbe8')
for i in map(int, sys.argv[2].split(',')):
    sc = reset(W, H, 8); import toon; toon._mats.clear(); key_dir((.45, .75, -.62)); h = Kid(CAST[i]); h.pose(hip=.735, hyaw=(-.12, .16, -.14, .12, -.10)[i], hroll=(.05, -.06, .05, -.07, .03)[i], hands={}, face=dict(mouth=(.9, .75, .95, .7, .5)[i], browup=(.5, .4, .6, .5, .2)[i], smile=1, look=(0, 0), wide=.1))
    eye = (.0, -2.35, 1.47); look(sc.camera, eye, (0, 0, 1.445)); sc.camera.data.lens = 98; y = np.linspace(0, 1, H)[:, None, None]; b = np.float32(hexc(BG[i])); bg = np.broadcast_to(np.clip(b * (1.06 - .20 * y), 0, 1), (H, W, 3))
    save(paint(passes(), eye, (), key=(1.03, 1, .96), shade=(.70, .60, .68), rim=((-.8, .4, .4), (1, .95, .85), .30), bg=bg.astype(np.float32)), f'{O}/face{i}.png'); print('face', i, flush=True)
