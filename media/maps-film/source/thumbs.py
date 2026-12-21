# Thumbnails for the YouTube-algorithm film (helpers from the EUV pro thumbnails): python3 thumbs.py -> ../thumbnails/yt-v1.jpg, short-v1.jpg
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

def chain(im, x, y, items, px, gap, vertical=False):
    """MILLIONS > HUNDREDS > 10 : pills joined by drawn chevrons (the font has no arrow glyph)."""
    d = ImageDraw.Draw(im); boxes = []
    for i, (t, bgc, fg) in enumerate(items):
        b = pill(im, (x, y), t, px, bgc, fg, anchor="ma" if vertical else "la"); boxes.append(b)
        if i < len(items) - 1:
            d = ImageDraw.Draw(im)
            if vertical:
                cy = b[3] + gap / 2; d.line([(x - 26, cy - 14), (x, cy + 12), (x + 26, cy - 14)], fill=WHT, width=10, joint="curve"); y = b[3] + gap + 16
            else:
                cx = b[2] + gap / 2; cy = (b[1] + b[3]) / 2; d.line([(cx - 12, cy - 24), (cx + 12, cy), (cx - 12, cy + 24)], fill=WHT, width=10, joint="curve"); x = b[2] + gap + 30
    return boxes
def bg(name, size): return grade(Image.open(os.path.join(B, f"thumb_{name}.png")).convert("RGB").resize(size, Image.LANCZOS))

# ---- YouTube 1920x1080
im = side_dark(bg("land", (1920, 1080)), 640, 1250, 0.88)
text(im, (82, 120), "HOW YOUTUBE", 120, WHT)
text(im, (78, 250), "PICKS", 230, YEL, glow=(130, 90, 0))
text(im, (86, 505), "YOUR VIDEOS", 120, WHT)
chain(im, 92, 700, [("MILLIONS", (40, 40, 52), WHT), ("HUNDREDS", (40, 40, 52), WHT), ("10", RED, WHT)], 64, 54)
pill(im, (92, 900), "THE ALGORITHM, EXPLAINED", 44, WHT, fg=(15, 12, 30))
im.save(os.path.join(OUTD, "yt-v1.jpg"), quality=93)

# ---- Shorts 1080x1920
im = top_dark(bg("port", (1080, 1920)), 0.55, 0.95)
text(im, (540, 120), "HOW YOUTUBE", 112, WHT, anchor="ma")
text(im, (540, 250), "PICKS", 220, YEL, anchor="ma", glow=(130, 90, 0))
text(im, (540, 500), "YOUR VIDEOS", 112, WHT, anchor="ma")
chain(im, 120, 690, [("MILLIONS", (40, 40, 52), WHT), ("HUNDREDS", (40, 40, 52), WHT), ("10", RED, WHT)], 50, 40)
im.save(os.path.join(OUTD, "short-v1.jpg"), quality=93)
print("thumbnails done")
