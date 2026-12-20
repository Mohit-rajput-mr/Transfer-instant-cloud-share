# "Pro" redesign of the $200M-machine thumbnail (owner liked yt-v2 but wanted it professional):
# fewer words, soft-shadow type instead of thick outlines, pills for labels, matching line icons, cinematic grade.
#   python3 thumbs_pro.py  -> ../thumbnails/yt-v4.jpg (1920x1080), ../thumbnails/short-v4.jpg (1080x1920)
import os
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageChops
B = "build"; OUTD = os.path.join("..", "thumbnails")
F = lambda px: ImageFont.truetype(os.path.join("fonts", "archivo_800.ttf"), px)
YEL, WHT, RED, PUR = (255, 205, 60), (255, 255, 255), (235, 45, 60), (170, 110, 255)

def grade(im):
    im = ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(0.8)).enhance(1.15)
    cool = Image.new("RGB", im.size, (20, 18, 45)); im = Image.blend(im, cool, 0.18)
    W, H = im.size; v = Image.new("L", (W, H), 0); ImageDraw.Draw(v).ellipse([-W * 0.25, -H * 0.35, W * 1.25, H * 1.35], fill=255)
    v = v.filter(ImageFilter.GaussianBlur(W // 8)); return Image.composite(im, Image.new("RGB", im.size, (0, 0, 0)), v)

def side_dark(im, x0, x1, amt=0.85):          # dark band behind the words: full until x0, fading out by x1
    W, H = im.size; row = Image.new("L", (W, 1)); row.putdata([int(255 * amt * (1 if x < x0 else max(0.0, 1 - (x - x0) / (x1 - x0)))) for x in range(W)])
    return Image.composite(Image.new("RGB", im.size, (6, 5, 16)), im, row.resize((W, H)))

def top_dark(im, frac=0.55, amt=0.9):
    W, H = im.size; g = Image.linear_gradient("L").resize((W, int(H * frac))); g = Image.eval(g, lambda v: int((255 - v) * amt))
    m = Image.new("L", im.size, 0); m.paste(g, (0, 0)); return Image.composite(Image.new("RGB", im.size, (5, 4, 14)), im, m)

def text(im, xy, t, px, col, anchor="la", glow=None):
    """Clean type: soft drop shadow + thin dark edge (no fat cartoon outline)."""
    f = F(px); sh = Image.new("L", im.size, 0); ImageDraw.Draw(sh).text((xy[0] + 6, xy[1] + 10), t, font=f, anchor=anchor, fill=230, stroke_width=6)
    sh = sh.filter(ImageFilter.GaussianBlur(14)); im.paste(Image.new("RGB", im.size, (0, 0, 0)), (0, 0), sh)
    if glow:
        gl = Image.new("L", im.size, 0); ImageDraw.Draw(gl).text(xy, t, font=f, anchor=anchor, fill=140); gl = gl.filter(ImageFilter.GaussianBlur(26))
        im.paste(Image.new("RGB", im.size, glow), (0, 0), gl)
    d = ImageDraw.Draw(im); d.text(xy, t, font=f, anchor=anchor, fill=col, stroke_width=3, stroke_fill=(10, 8, 20))
    return d.textbbox(xy, t, font=f, anchor=anchor)

def pill(im, xy, t, px, bg, fg=WHT, anchor="la", pad=(30, 16)):
    f = F(px); d = ImageDraw.Draw(im); bb = d.textbbox(xy, t, font=f, anchor=anchor)
    box = [bb[0] - pad[0], bb[1] - pad[1], bb[2] + pad[0], bb[3] + pad[1]]
    sh = Image.new("L", im.size, 0); ImageDraw.Draw(sh).rounded_rectangle([box[0] + 4, box[1] + 10, box[2] + 4, box[3] + 10], 18, fill=200)
    im.paste(Image.new("RGB", im.size, (0, 0, 0)), (0, 0), sh.filter(ImageFilter.GaussianBlur(12)))
    d = ImageDraw.Draw(im); d.rounded_rectangle(box, 18, fill=bg); d.text(xy, t, font=f, anchor=anchor, fill=fg); return box

def disc(im, src, c, r, ring=WHT, glow=PUR):
    gl = Image.new("L", im.size, 0); ImageDraw.Draw(gl).ellipse([c[0] - r - 30, c[1] - r - 30, c[0] + r + 30, c[1] + r + 30], fill=170)
    im.paste(Image.new("RGB", im.size, glow), (0, 0), gl.filter(ImageFilter.GaussianBlur(40)))
    s = min(src.size); src = src.crop(((src.width - s) // 2, (src.height - s) // 2, (src.width - s) // 2 + s, (src.height - s) // 2 + s))
    b = ImageEnhance.Color(ImageEnhance.Contrast(src).enhance(1.12)).enhance(1.15).resize((2 * r, 2 * r), Image.LANCZOS)
    m = Image.new("L", (2 * r, 2 * r), 0); ImageDraw.Draw(m).ellipse([0, 0, 2 * r - 1, 2 * r - 1], fill=255); im.paste(b, (c[0] - r, c[1] - r), m)
    ImageDraw.Draw(im).ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], outline=ring, width=8)

def icons(im, x, y, s, gap):
    """Phone, laptop, car, game controller as one family of white line icons on dark glass cards."""
    d = ImageDraw.Draw(im, "RGBA"); w = 7 if s < 120 else 9; C = (255, 255, 255, 255)
    for i in range(4):
        cx = x + i * (s + gap); card = [cx, y, cx + s, y + s]
        d.rounded_rectangle(card, int(s * 0.22), fill=(12, 10, 30, 200), outline=(255, 255, 255, 70), width=2)
        a = cx + s * 0.5; b = y + s * 0.5; u = s / 100
        if i == 0:   # phone
            d.rounded_rectangle([a - 17 * u, b - 30 * u, a + 17 * u, b + 30 * u], int(7 * u), outline=C, width=w); d.line([a - 6 * u, b + 22 * u, a + 6 * u, b + 22 * u], fill=C, width=w)
        elif i == 1: # laptop
            d.rounded_rectangle([a - 28 * u, b - 22 * u, a + 28 * u, b + 12 * u], int(4 * u), outline=C, width=w); d.line([a - 38 * u, b + 22 * u, a + 38 * u, b + 22 * u], fill=C, width=w)
        elif i == 2: # car (side)
            d.line([(a - 38 * u, b + 10 * u), (a - 38 * u, b - 2 * u), (a - 22 * u, b - 6 * u), (a - 10 * u, b - 22 * u), (a + 16 * u, b - 22 * u), (a + 28 * u, b - 6 * u), (a + 38 * u, b - 2 * u), (a + 38 * u, b + 10 * u), (a - 38 * u, b + 10 * u)], fill=C, width=w, joint="curve")
            for k in (-20, 20): d.ellipse([a + k * u - 9 * u, b + 4 * u, a + k * u + 9 * u, b + 22 * u], fill=(12, 10, 30, 255), outline=C, width=w)
        else:        # game controller
            d.rounded_rectangle([a - 36 * u, b - 18 * u, a + 36 * u, b + 18 * u], int(18 * u), outline=C, width=w)
            d.line([a - 24 * u, b, a - 10 * u, b], fill=C, width=w); d.line([a - 17 * u, b - 7 * u, a - 17 * u, b + 7 * u], fill=C, width=w)
            for (p, q) in ((14, -4), (24, 5)): d.ellipse([a + p * u - 4 * u, b + q * u - 4 * u, a + p * u + 4 * u, b + q * u + 4 * u], fill=C)
    return x + 4 * s + 3 * gap

def bg(a, name, size): return grade(Image.open(os.path.join(B, f"thumb_{a}_{name}.png")).convert("RGB").resize(size, Image.LANCZOS))
wafer = lambda a: Image.open(os.path.join(B, f"thumb_{a}_wafer.png")).convert("RGB")

# ---- YouTube 1920x1080
im = side_dark(bg("land", "inside", (1920, 1080)), 700, 1350, 0.8)
pill(im, (90, 92), "ASML  ·  EUV", 40, (255, 255, 255), fg=(15, 12, 30))
text(im, (82, 160), "$200 MILLION", 146, YEL, glow=(120, 80, 0))
text(im, (86, 325), "MACHINE", 168, WHT)
text(im, (92, 535), "THAT MAKES THE CHIPS", 62, WHT)
text(im, (92, 612), "IN EVERY DEVICE YOU OWN", 62, (205, 200, 235))
icons(im, 92, 715, 128, 26)
pill(im, (92, 935), "ONLY ONE COMPANY CAN BUILD IT", 46, RED)
disc(im, wafer("land"), (1580, 440), 280)
pill(im, (1580, 790), "COMPUTER CHIPS", 50, YEL, fg=(15, 12, 30), anchor="ma")
im.save(os.path.join(OUTD, "yt-v4.jpg"), quality=93)

# ---- Shorts 1080x1920
im = top_dark(bg("port", "inside", (1080, 1920)), 0.6, 0.95)
pill(im, (540, 110), "ASML  ·  EUV", 40, (255, 255, 255), fg=(15, 12, 30), anchor="ma")
text(im, (540, 190), "$200 MILLION", 132, YEL, anchor="ma", glow=(120, 80, 0))
text(im, (540, 340), "MACHINE", 150, WHT, anchor="ma")
text(im, (540, 530), "THAT MAKES THE CHIPS", 58, WHT, anchor="ma")
text(im, (540, 605), "IN EVERY DEVICE YOU OWN", 58, (205, 200, 235), anchor="ma")
disc(im, wafer("port"), (540, 1060), 270)
pill(im, (540, 1385), "COMPUTER CHIPS", 50, YEL, fg=(15, 12, 30), anchor="ma")
s, g = 170, 34; icons(im, (1080 - (4 * s + 3 * g)) // 2, 1500, s, g)
pill(im, (540, 1745), "ONLY ONE COMPANY CAN BUILD IT", 44, RED, anchor="ma")
im.save(os.path.join(OUTD, "short-v4.jpg"), quality=93)
print("pro thumbnails done")
