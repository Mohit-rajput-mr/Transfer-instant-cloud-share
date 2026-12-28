"""python film.py still <t> out.png | seg <a> <b> out.mp4      (24 fps, 1920x1080). One function per shot; backgrounds are pictures drawn once by bg.py."""
import sys, json, subprocess, random; from mate import *
W, H, FPS = 1920, 1080, 24; L = {l['key']: l for l in json.load(open('vo/lines.json'))['lines']}; LIPS = json.load(open('vo/lips.json')); D = lambda k: (len(LIPS[k]) - 2) / LIPS['fps']
A0 = .7; S1 = A0 + D('a') + .45; B0 = S1 + .35; S2 = B0 + D('b') + .75; C0 = S2 + 1.55; END = C0 + D('c') + 1.2; VO = dict(a=A0, b=B0, c=C0)
IMG = {}
def img(p):
    if p not in IMG: IMG[p] = skia.Image.open(p).makeRasterImage()
    return IMG[p]
def lip(t):
    for k, t0 in VO.items():
        i = (t - t0) * LIPS['fps']
        if 0 <= i < len(LIPS[k]) - 1: a, b = LIPS[k][int(i)], LIPS[k][int(i) + 1]; f = i % 1; return dict(mouth=a[0] * (1 - f) + b[0] * f, wide=a[1])
    return {}
def blink(t, *at): return max([0] + [1 - abs(t - b) / .09 for b in at if abs(t - b) < .09])
def glow(c, x, y, r, h, a): c.drawCircle(x, y, r, P(AntiAlias=True, BlendMode=skia.BlendMode.kPlus, Shader=skia.GradientShader.MakeRadial((x, y), r, [col(h, a).toColor(), col(h, a * .35).toColor(), col(h, 0).toColor()], [0, .4, 1])))
def soft(c, p, h, a, b): c.drawPath(p, P(AntiAlias=True, Color4f=col(h, a), MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, b)))
def cam(c, x, y, z): x, y = max(W / 2 / z, min(2560 - W / 2 / z, x)), max(H / 2 / z, min(1440 - H / 2 / z, y)); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-x, -y)
SM = skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear)
def bulb(c, m, x, y, k, t):
    """the idea"""
    if k <= .01: return
    glow(c, x, y - 20 * k, 330 * k, '#ffd36b', .55 + .05 * math.sin(t * 9)); c.save(); c.translate(x, y); c.scale(k, k); c.rotate(4 * math.sin(t * 5))
    for i in range(7): a = math.radians(-90 + (i - 3) * 38); r0, r1 = 104, 132 + 8 * math.sin(t * 8 + i); c.drawLine(r0 * math.cos(a), -22 + r0 * math.sin(a), r1 * math.cos(a), -22 + r1 * math.sin(a), m.ink(9, '#ffdf8a'))
    m.shape(c, path((-24, 48), (-26, 26, -58, 14, -58, -24), (-58, -62, -32, -84, 0, -84), (32, -84, 58, -62, 58, -24), (58, 14, 26, 26, 24, 48)), '#ffe28a', '#f3b545', 13); c.drawPath(smooth([(-16, 44), (-20, 4), (-8, -8), (0, 6), (8, -8), (20, 4), (16, 44)], False), m.ink(4.5, '#b3701f')); c.drawPath(path((-38, -36), (-34, -58, -16, -66), close=False), m.ink(8, '#fff7dc'))
    for i in range(3): m.shape(c, rrect(-22 + i * 2, 48 + i * 13, 44 - i * 4, 13, 5), '#b9bccb', '#8c90a6', 7, 4.5)
    c.restore()
# ------------------------------------------------------------------ 1: the desk
def desk(c, t):
    m = Mate(tint=(1, .955, .87), rim='#ffd38a', rimk=.55); u = t / S1; idea = A0 + D('a') * .70; up = ease((t - idea + .10) / .30); rd = ease((t - A0 + .1) / .35) * (1 - ease((t - A0 - D('a') * .28) / .3)); x, y, z = key(t, (0, (1010, 800, .83)), (S1, (1035, 770, .93))); c.save(); cam(c, x, y, z); bg = img('bg/desk.jpg'); c.drawImage(bg, 0, 0, SM)
    for i, (sx, sy) in enumerate(((60, 96), (150, 60), (206, 148), (300, 110), (336, 190), (110, 206))): a = .25 + .35 * math.sin(t * 2.1 + i * 2) ** 2; glow(c, sx, sy, 16, '#ffffff', a)
    look = tuple(a + (b - a) * max(rd, up) for a, b in zip((.10, .95), (.05, .05))) if up < .01 else (.05 + .25 * up, .05 - .75 * up); nod = 1.2 * math.sin(t * 2.2); br = math.sin(t * 1.9); X, Y, k = 1010, 700 + 2.5 * br - 10 * up, 2.05; rot = 5 - 6 * max(rd, up) + nod * .5
    sh = skia.Path(); sh.addCircle(X + 150, Y - 150, 205); sh.addPath(path((X - 60, Y + 60), (X + 400, Y + 40), (X + 420, Y + 500), (X - 60, Y + 500))); c.save(); c.clipRect(skia.Rect.MakeLTRB(500, 0, 2560, 1010)); soft(c, sh, '#3a1c2a', .30, 26); c.restore()
    c.save(); c.translate(X, Y); c.scale(k, k); m.torso(c, swing=.10 * math.sin(t * 2.2) + .5 * math.exp(-max(0, t - idea) * 3) * math.sin(max(0, t - idea) * 11), breathe=br); m.head(c, rot=rot, look=look, blink=max(blink(t, .45, 2.35, 4.4, 5.9), 0), brow=.9 * up + .35 * rd, smile=1 + .3 * up, sq=.05 * math.sin(math.pi * max(0, min(1, (t - idea + .12) / .22))), **lip(t)); c.restore()
    c.drawImage(img('bg/desk_front.png'), 0, 0, SM)
    fl = 1 + .02 * math.sin(t * 13) + .015 * math.sin(t * 31); c.save(); c.translate(447, 697); c.rotate(-62); q = oval(0, 0, 166, 58); c.drawPath(q, P(AntiAlias=True, Shader=skia.GradientShader.MakeRadial((10, -4), 170, [col('#fffdf0').toColor(), col('#ffe9a6').toColor(), col('#eeb052').toColor()], [0, .42, 1]))); c.drawPath(oval(14, -2, 50, 44), P(AntiAlias=True, Color4f=col('#ffffff'))); c.drawPath(q, m.ink(7)); c.restore(); glow(c, 447, 697, 620, '#ffc66a', .42 * fl)
    for i in range(3):                                                         # steam from the mug
        f = (t * .42 + i / 3) % 1; q = [(832 + 22 * (i - 1) + 16 * math.sin(f * 5 + i * 2 + j * .9) * (j / 5), 1322 - (f * 120 + j * 22)) for j in range(6)]; c.drawPath(smooth(q, False), P(AntiAlias=True, Color4f=col('#fff6e6', .38 * math.sin(math.pi * f)), Style=P.kStroke_Style, StrokeWidth=15, StrokeCap=P.kRound_Cap, MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 4)))
    w = (t % 1.7) / 1.7; f = min(1, w / .86); bk = ease((w - .86) / .14); wx = 215 * (1 - f) + 215 * bk; hx, hy = 868 + wx + 5 * math.sin(t * 27), 1108 - wx * .22 + 7 * math.sin(t * 34) - 26 * bk; stop = ease((t - idea + .4) / .2); hx, hy = hx + (930 - hx) * stop, hy + (1100 - hy) * stop
    c.save(); c.translate(X, Y); c.scale(k, k); m.arm(c, -1, ((hx - X) / k, (hy - Y) / k), 'pen', rot=22, pen=True, shadow=.34); T = tuple(a + (b - a) * up for a, b in zip((196, 158), (196, -8))); ar = 100 - 185 * up; m.arm(c, 1, (T[0] + 10 * math.sin(math.pi * up) * 3, T[1]), 'point' if up > .45 else 'rest', rot=ar if up > .02 else 100, bend=-1 + 2 * up, shadow=.34 * (1 - up)); c.restore()
    bulb(c, m, X + 226 * k, Y - 152 * k + 6 * math.sin(t * 3), back((t - idea - .12) / .36) * 1.35 if t > idea + .12 else 0, t); c.restore()
# ------------------------------------------------------------------ 2: the board
def board(c, t):
    m = Mate(tint=(.98, .97, .97)); c.drawPaint(P(Shader=skia.GradientShader.MakeRadial((1150, 470), 1250, [col('#2f7f83').toColor(), col('#1d4f5e').toColor()]))); du = D('b')
    for i in range(-2, 24): c.drawLine(i * 96 - t * 9 % 96, 0, i * 96 - 260 - t * 9 % 96, H, P(AntiAlias=True, Color4f=col('#ffffff', .035), StrokeWidth=34))
    c.drawRect(skia.Rect.MakeLTRB(0, 930, W, H), m.f('#173f4c')); c.drawLine(0, 930, W, 930, m.ink(6)); z = 1 + .035 * ease(t / 5); c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2, -H / 2)
    pop = back((t + .02) / .45); c.save(); c.translate(1235, 470); c.scale(pop, pop); c.translate(-1235, -470); soft(c, rrect(715, 150, 1080, 700, 26), '#0a1e28', .5, 22); m.shape(c, rrect(690, 110, 1090, 700, 28), '#8a5a3a', '#6a4029', 14, 8); m.shape(c, rrect(720, 140, 1030, 640, 14), '#fbf5e6', '#e9dcc4', 12, 6); c.clipPath(rrect(724, 144, 1022, 632, 12), True)
    for i in range(1, 11): c.drawLine(720 + i * 94, 140, 720 + i * 94, 780, m.ink(2, '#d8cbb0', .55))
    for i in range(1, 7): c.drawLine(720, 140 + i * 92, 1750, 140 + i * 92, m.ink(2, '#d8cbb0', .55))
    a = ease((t - .25) / .35) * (1 - ease((t - .35 - du * .42) / .30)); sx = 1 + .0                                    # first the script page, then the picture of the same thing
    if a > .01:
        c.save(); c.translate(1235 - 520 * (1 - a) * (t > 1), 462 + 60 * (1 - a) * (t < 1)); c.scale(a, a); c.rotate(-4); m.shape(c, path((-170, -230), (110, -230), (170, -170), (170, 230), (-170, 230)), '#ffffff', '#dcd8e6', 14); m.shape(c, path((110, -230), (110, -170), (170, -170)), '#cfcbdc', None, 0, 5)
        for i in range(9): n = min(1, max(0, (t - .45 - i * .085) / .14)); w = (240, 270, 210, 262, 150, 268, 236, 256, 120)[i]; (n > 0) and c.drawLine(-132, -150 + i * 42, -132 + w * n, -150 + i * 42, m.ink(13, '#4a4850' if i else '#d9606a'))
        c.restore()
    b0 = .35 + du * .46; x0, y0 = 830, 690
    for i, (h, f) in enumerate(((96, '#e0a23c'), (158, '#e0763c'), (228, '#d9606a'), (322, '#7a62b8'), (440, '#35b6aa'))):
        k = back((t - b0 - i * .13) / .42) if t > b0 + i * .13 else 0
        if k > .01: g = tuple(int(f[j:j + 2], 16) for j in (1, 3, 5)); d = '#%02x%02x%02x' % tuple(int(v * .78) for v in g); m.shape(c, rrect(x0 + 34 + i * 164, y0 - h * k, 112, h * k, 12), f, d, 16, 6); c.drawLine(x0 + 54 + i * 164, y0 - h * k + 24, x0 + 54 + i * 164, y0 - max(30, h * k * .55), m.ink(9, '#ffffff', .5))
    q = ease((t - b0 + .1) / .35); q > .01 and c.drawPath(path((x0, y0 - 500 * q), (x0, y0), (x0 + 850 * q, y0), close=False), m.ink(9))
    g = ease((t - b0 - .75) / .6)
    if g > .01:
        pts = [(x0 + 60, y0 - 150), (x0 + 250, y0 - 214), (x0 + 415, y0 - 290), (x0 + 580, y0 - 392), (x0 + 790, y0 - 515)]; full = smooth(pts, False); me = skia.PathMeasure(full, False); L_ = me.getLength(); o = skia.Path(); me.getSegment(0, L_ * g, o, True); c.drawPath(o, m.ink(24)); c.drawPath(o, m.ink(12, '#ffd36b')); pos, tan = me.getPosTan(L_ * g); c.save(); c.translate(pos.x(), pos.y()); c.rotate(math.degrees(math.atan2(tan.y(), tan.x()))); m.shape(c, path((-8, -32), (46, 0), (-8, 32)), '#ffd36b', '#e0a23c', 8); c.restore()
    c.restore()
    X, Y, k = 400, 452, 1.16; br = math.sin(t * 2.1); pt = ease((t - .3) / .35); py = key(t, (.3, 40), (.7, 34), (b0, 60), (b0 + .7, -34)); hop = max(0, math.sin(math.pi * min(1, max(0, (t - b0 - 1.2) / .36)))); soft(c, oval(X + 6, 948, 150, 17), '#08161d', .5, 8); c.save(); c.translate(X, Y + br * 1.5 - 26 * hop); c.scale(k, k); fy = 424 - br * 1.3; m.legs(c, (0, 225), ((-56, fy, 12 * hop), (58, fy + 1, 12 * hop)))
    m.torso(c, breathe=br, swing=.12 * math.sin(t * 2.1) + .5 * math.sin((t - b0) * 9) * math.exp(-max(0, t - b0) * 2) * (t > b0)); m.arm(c, -1, (-122, 268 + br), 'fist', rot=94); m.head(c, rot=key(t, (0, -4), (.5, 3), (b0, 3), (b0 + .5, -5)) + math.sin(t * 1.7), look=key(t, (0, (0, .1)), (.4, (.8, .1)), (1.3, (.75, .1)), (1.6, (.05, .1)), (b0 - .1, (.05, .1)), (b0 + .25, (.85, -.15)), (b0 + 1.2, (.8, -.4)), (b0 + 1.5, (.1, 0))), blink=blink(t, 1.45, b0 + .1, b0 + 1.9), brow=.7 * ease((t - b0) / .3), **lip(t + S1)); m.arm(c, 1, (118 + 98 * pt, 268 - (268 - py) * pt), 'open' if t > b0 + 1.25 else 'point', rot=94 - 106 * pt - 22 * ease((t - b0) / .7), bend=-1 + 2 * pt); c.restore(); c.restore()
# ------------------------------------------------------------------ 3: the workshop
def walk(d, A=70., st=.56):
    """feet for a distance walked: the standing foot does not slide"""
    cyc = 2 * A / st; o = []
    for ph in (0., .5):
        p = (d / cyc + ph) % 1
        if p < st: x = A - 2 * A * p / st; o.append((x, 0, -16 * max(0, 1 - p / .10) + 26 * max(0, (p - st + .10) / .10)))
        else: q = (p - st) / (1 - st); e = q * q * (3 - 2 * q); o.append((-A + 2 * A * e, -46 * math.sin(math.pi * q) ** .9, 26 * (1 - q) ** 2 + 24 * math.sin(math.pi * q) - 16 * q ** 3))
    return o, d / cyc
def shop(c, t):
    m = Mate(tint=(.97, .95, .99), rim='#dfe6ff', rimk=.42, light=(1, -1)); c.save(); x, y, z = key(t, (0, (940, 860, .80)), (1.9, (1060, 850, .80)), (END - S2, (1140, 800, .92))); cam(c, x, y, z); c.drawImage(img('bg/workshop.jpg'), 0, 0, SM); k = 1.50; FL = 1375
    for i in range(16): a = random.Random(i); fx, fy = a.uniform(1100, 2100), a.uniform(500, 1300); glow(c, fx + 40 * math.sin(t * .5 + i), fy - (t * 14 + i * 9) % 60, 9, '#fff2c8', .30 * (.5 + .5 * math.sin(t * 1.4 + i * 1.7)))
    TS = 1.72; V = 420; x1 = 1090; tt = min(t, TS); dist = V * tt if tt < TS - .5 else V * (TS - .5) + V * (tt - TS + .5) - V * (tt - TS + .5) ** 2; tot = V * (TS - .5) + V * .25; X = x1 - (tot - dist) * k; f, ph = walk(dist); sp = 1 - ease((t - TS + .42) / .42); end = ((-54, 0, 0), (58, 0, 0)); f0 = [tuple(a + (b - a) * (1 - sp) for a, b in zip(p, q)) for p, q in zip(f, end)]; br = math.sin(t * 2.1) * (1 - sp)
    LG = 421; Y = FL - LG * k + (3 + 11 * math.cos(2 * math.pi * ph) ** 2) * sp * k + 2 * br; soft(c, oval(X, FL + 4, 170, 20), '#120a18', .55, 9); c.save(); c.translate(X, Y); c.scale(k, k); g0 = (FL - Y) / k; s_ = math.sin(2 * math.pi * ph) * sp; m.legs(c, (0, 225), [(p[0], g0 + p[1], p[2]) for p in f0], front=.35 + .65 * (1 - sp)); c.save(); c.rotate(3.5 * sp)
    wv = ease((t - TS - .02) / .3) * (1 - ease((t - TS - 1.35) / .3)); of = ease((t - TS - 1.45) / .35) * (1 - ease((t - (C0 - S2) - D('c') * .60) / .3)); th = ease((t - (C0 - S2) - D('c') * .66) / .32); ra = (120 + 62 * s_, 266 - 26 * abs(s_)); mix = lambda a, b, u: tuple(p + (q - p) * u for p, q in zip(a, b)); hp = mix(mix(mix(ra, (182 + 12 * math.sin(t * 13), -50), wv), (196, 118), of), (164, 62), th); hr = 95 - 40 * s_ - (175 - 14 * math.sin(t * 13)) * wv - 85 * of - 95 * th; hd = 'open' if max(wv, of) > .4 else 'thumb' if th > .45 else 'fist'
    la = (-120 - 62 * s_, 266 - 26 * abs(s_)); m.torso(c, swing=.5 * s_ + .4 * math.exp(-max(0, t - TS) * 2.5) * math.sin(t * 9) * (t > TS), breathe=br); m.arm(c, -1, la, 'fist', rot=92 - 40 * s_); wk = ease((t - (END - S2) + .95) / .1) * (1 - ease((t - (END - S2) + .5) / .1))
    m.head(c, rot=2 * s_ + key(t, (TS - .3, 0), (TS + .2, 5), (TS + 1.2, 4), (TS + 1.8, -4), (END - S2 - 1.5, -3), (END - S2 - 1, 5)), look=key(t, (TS - .7, (.75, .05)), (TS - .15, (.12, 0))), blink=blink(t, .5, TS - .35, TS + 1.5, TS + 3.0, END - S2 - .55), brow=.8 * wv + .5 * of + .9 * th, smile=1.15, **lip(t + S2)); m.arm(c, 1, hp, hd, rot=hr, bend=-1 + 2 * max(wv, of, th)); c.restore(); c.restore(); c.restore()
def frame(c, t):
    c.clear(col('#000000')); (desk(c, t) if t < S1 else board(c, t - S1) if t < S2 else shop(c, t - S2))
    c.drawPaint(P(Shader=skia.GradientShader.MakeRadial((W / 2, H / 2), 1180, [col('#000000', 0).toColor(), col('#000000', 0).toColor(), col('#0a0612', .30).toColor()], [0, .62, 1])))
if __name__ == '__main__':
    s = skia.Surface(W, H); c = s.getCanvas(); a = sys.argv
    if a[1] == 'times': print(json.dumps(dict(S1=S1, S2=S2, END=END, VO=VO)))
    elif a[1] == 'still': frame(c, float(a[2])); s.makeImageSnapshot().save(a[3])
    else:
        ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-threads', '1', a[4]], stdin=subprocess.PIPE)
        for i in range(int(a[2]), int(a[3])): frame(c, (i + .5) / FPS); ff.stdin.write(s.toarray(colorType=skia.kRGBA_8888_ColorType).tobytes())
        ff.stdin.close(); ff.wait()
