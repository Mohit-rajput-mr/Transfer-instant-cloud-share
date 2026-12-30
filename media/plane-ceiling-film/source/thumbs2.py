# Thumbnails 4-8.   thumb_shots2.py first (it makes build/tm_*.png), then /tmp/cb/bin/python thumbs2.py
import thumbs as T, numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from thumbs import W, H, WHT, YEL, RED, F, blur, dark, text, tag, shade, save
T.B = "build/tm_"; bg = T.bg; GRN = (24, 170, 84); BLU = (20, 96, 235)
def edges(im, amt=.55): y, x = np.mgrid[0:H, 0:W]; m = np.clip((np.hypot((x - W / 2) / (W * .62), (y - H / 2) / (H * .66)) - .62) * 1.5, 0, 1); dark(im, Image.fromarray((m * 255).astype("uint8")), amt)
def tint(im, col, amt, box=None): a = Image.blend(im, Image.new("RGB", im.size, col), amt); im.paste(a, (0, 0)) if box is None else im.paste(a.crop(box), box[:2])
def laser(im, y, th=16):   # a glowing red line right across the picture
    m = Image.new("L", (W, H)); ImageDraw.Draw(m).rectangle((0, y - th, W, y + th), fill=255); a = np.asarray(im).astype(float)
    for r, k in ((70, .9), (22, .9)): a += np.asarray(blur(m, r)).astype(float)[..., None] / 255 * np.array((255, 30, 20)) * k
    im.paste(Image.fromarray(np.clip(a, 0, 255).astype("uint8")), (0, 0)); d = ImageDraw.Draw(im); d.rectangle((0, y - th // 2, W, y + th // 2), fill=(255, 60, 45)); d.rectangle((0, y - 3, W, y + 3), fill=(255, 225, 215))
def mark(im, c, r, ok):
    d = ImageDraw.Draw(im); x, y = c; d.ellipse((x - r, y - r, x + r, y + r), fill=GRN if ok else RED, outline=WHT, width=7); q = r * .45; w = int(r * .26)
    d.line([(x - q, y), (x - q * .2, y + q * .8), (x + q * 1.1, y - q * .8)], fill=WHT, width=w, joint="curve") if ok else [d.line([(x - q, y - q * s), (x + q, y + q * s)], fill=WHT, width=w) for s in (1, -1)]
# 4: the biggest plane, the line it cannot pass
im = bg("beast", 1.08, 1.22, 1.35); shade(im, (0, 0, W, 210), 90, .55); laser(im, 318); text(im, (W / 2, 198), "PLANES CAN'T PASS THIS", 190, WHT, "ms"); tag(im, (300, 318), "40,000 FT", 112, RED); save(im, "4-planes-cant-pass-this")
# 5: the same plane, two heights
g = bg("good", 1.06, 1.18, 1.35); b = bg("bad", .92, 1.3, 1.1); tint(b, (150, 10, 10), .24); im = Image.new("RGB", (W, H)); im.paste(g.crop((440, 0, 1400, H)), (0, 0)); k = .84; q = b.resize((int(W * k), int(H * k)), Image.LANCZOS); x = int(1000 * k) - 480; im.paste(q.crop((x, 0, x + 960, 30)).resize((960, H - q.height + 2)), (960, 0)); im.paste(q.crop((x, 0, x + 960, q.height)), (960, H - q.height)); shade(im, (0, 0, W, 190), 80, .6)
d = ImageDraw.Draw(im); d.rectangle((953, 0, 967, H), fill=WHT); text(im, (W / 2, 200), "HOW HIGH CAN PLANES GO?", 190, WHT, "ms"); tag(im, (420, 335), "35,000 FT", 118, GRN); tag(im, (1390, 335), "50,000 FT", 118, RED); mark(im, (790, 335), 74, True); mark(im, (1770, 335), 74, False); save(im, "5-how-high-can-planes-go")
# 6: you, in the seat
im = bg("mask", 1.12, 1.18, 1.0); edges(im, .5); shade(im, (900, 0, W, 520), 150, .62); text(im, (850, 225), "PLANE TOO HIGH?", 134); text(im, (850, 425), "15 SECONDS", 196, YEL); text(im, (850, 585), "LEFT TO THINK", 142); save(im, "6-fifteen-seconds")
# 7: the true story
im = bg("fall", 1.12, 1.28, 1.2); edges(im, .6); shade(im, (0, 0, 860, H), 170, .55); tag(im, (268, 120), "TRUE STORY", 74, (30, 34, 48)); text(im, (60, 385), "THIS PLANE", 175); text(im, (60, 580), "FLEW TOO", 175); text(im, (60, 800), "HIGH", 235, YEL); tag(im, (330, 950), "41,000 FT", 118, RED); save(im, "7-this-plane-flew-too-high")
# 8: face to face with the coffin corner
im = bg("pinch", 1.05, 1.22, 1.35); edges(im, .45); shade(im, (0, 0, W, 210), 90, .5); text(im, (W / 2, 210), "WHY PLANES FEAR 40,000 FT", 190, WHT, "ms"); tag(im, (340, 420), "TOO FAST", 128, RED); tag(im, (1580, 420), "TOO SLOW", 128, BLU); save(im, "8-why-planes-fear-40000")
