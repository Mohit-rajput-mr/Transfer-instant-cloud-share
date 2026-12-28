import sys; from people import *; import room
OUT, W, H = sys.argv[1], 1920, 1080; os.environ.setdefault('TOON_TMP', OUT); sc = reset(W, H, 8); sc.cycles.transparent_max_bounces = 8; sc.camera.data.lens = 42
if sys.argv[2] == 'line':
    key_dir((.55, .75, -.60)); ps = []
    for i, (k, c, f) in enumerate((('rb-hoodie', 'm_idle_breathe_01', 10), ('rb-woman1', 'f_idle_breathe_01', 20), ('rb-blue', 'm_wave_01', 45), ('rb-woman2', 'f_idle_look_around_01', 20), ('rb-red', 'm_idle_breathe_01', 40))):
        p = Person(k, ((i - 2) * .82, 0, 0), 0); p.clip(c, f); p.face(AK_44=.45, AK_45=.45, AK_25=.05); ps.append(p); print(k, [round(x, 2) for x in p.head('Bip01 Head')], flush=True)
    y = np.linspace(0, 1, H)[:, None, None]; bg = np.float32(hexc('#f2c98f')) * (1 - y) + np.float32(hexc('#d98b72')) * y; bg = np.broadcast_to(bg, (H, W, 3))
    for nm, e, t, l in (('line', (0, -5.6, 1.15), (0, 0, .95), 42), ('close', (-.4, -2.1, 1.60), (-.4, 0, 1.58), 50)):
        sc.camera.data.lens = l; look(sc.camera, e, t); C = paint(passes(), e, (), key=(1.05, 1, .95), shade=(.60, .55, .74), rim=((.5, .6, .4), (.75, .85, 1), .4), bg=bg); save(C, f'{OUT}/hum_{nm}.png'); print(nm, flush=True)
if sys.argv[2] == 'room':
    sc.camera.data.lens = 36; key_dir((.62, .72, -.70)); room.room(OUT)
    for n, (k, c, f, rz, e, t) in enumerate((('rb-blue', 'm_wave_01', 45, 4, (.0, -3.5, 1.35), (.12, 0, 1.22)), ('rb-woman1', 'f_idle_look_around_01', 0, 0, (.05, -1.75, 1.52), (.12, 0, 1.50)))):
        if sys.argv[3] != str(n): continue
        p = Person(k, (0, 0, 0), rz); p.clip(c, f); p.face(AK_44=.6, AK_45=.6, AK_25=.16, AK_03=.35, AK_48=.2, AK_49=.2); look(sc.camera, e, t); P = passes(); C = paint(P, e, room.LAMPS, key=(.92, .84, .80), shade=(.40, .39, .58), rim=((.42, .8, .42), (.55, .7, 1), .5))
        m = cv2.GaussianBlur(cv2.dilate((np.abs(P['prp'][..., 2]) > .3).astype(np.float32), np.ones((3, 3))), (0, 0), .7)[..., None]; b = 1 - m; sg = 1.6 if n == 0 else 4.; C = np.float32(C); B = cv2.GaussianBlur(C * b, (0, 0), sg) / np.maximum(cv2.GaussianBlur(b, (0, 0), sg), 1e-3)[..., None]; save(C * m + B * b, f'{OUT}/hum_room{n}.png'); print('room', n, flush=True)
