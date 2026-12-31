# The disaster thumbnails (owner 2026-12-31): "world's deadliest nuclear disaster" first, then the rest.   thumb_blast.py first, then /tmp/cb/bin/python thumbs3.py
import re; exec(open("thumbs.py").read().split("im = bg(")[0]); ORG = (255, 150, 30)
def grade(im, warm=1.0):      # deep orange fire, blue night, soft glow round the bright parts
    a = np.asarray(im).astype("f4") / 255; l = a.max(2, keepdims=True); g = np.asarray(blur(Image.fromarray((np.clip(a - .55, 0, 1) * 510).clip(0, 255).astype("u1")), 38)).astype("f4") / 255; a = a + g * np.array([.42, .20, .05]); hot = np.clip((a[..., :1] - a[..., 2:] - .12) * 2.2, 0, 1); a = a * (1 - hot) + a * np.array([1.06, .94, .62]) * hot; return Image.fromarray((np.clip(a, 0, 1) * 255).astype("u1"))
def lines(im, x, y, L, wmax, gap=16):     # stacked lines, all of one width; the first is the biggest promise
    for t, col in L:
        px = 60
        while ImageDraw.Draw(im).textlength(t, font=F(px + 2)) <= wmax and px < 330: px += 2
        h = F(px).getbbox("H"); y += h[3] - h[1]; text(im, (x, y), t, px, col, wmax=wmax + 20); y += gap + px * .06
    return y
def P(n, b, L, x=60, y=70, wmax=900, tg=None, sh=(0, 0, 900, 1080)):
    im = grade(bg(n, b, 1.15, 1.25)); shade(im, sh, 150, .55); q = lines(im, x, y, L, wmax)
    if tg: tag(im, tg[0], tg[1], tg[2], RED)
    return im
im = P("boom", 1.08, [("WORLD'S", WHT), ("DEADLIEST", YEL), ("NUCLEAR", WHT), ("DISASTER", WHT)], wmax=790, sh=(0, 0, 700, 1080)); tag(im, (455, 960), "CHERNOBYL", 118, RED); save(im, "5-deadliest-disaster")
im = grade(bg("boomair", 1.12, 1.15, 1.25)); shade(im, (0, 840, W, H), 90, .8); lines(im, 60, 60, [("WORLD'S", WHT), ("DEADLIEST", YEL)], 700); text(im, (W / 2, 1035), "NUCLEAR DISASTER", 250, WHT, "ms"); save(im, "6-from-the-air")
im = grade(bg("man", 1.1, 1.15, 1.25)); shade(im, (0, 0, 700, 640), 150, .4); lines(im, 60, 60, [("WORLD'S", WHT), ("DEADLIEST", YEL), ("DISASTER", WHT)], 740); tag(im, (1440, 960), "CHERNOBYL", 130, RED); save(im, "7-he-saw-it")
