# Thumbnails for the Maps traffic film (clean 3D frames in build/thumb_land.png, thumb_port.png): python3 thumbs.py -> ../thumbnails/yt-v1.jpg, short-v1.jpg
import os
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageChops
B = "build"; OUTD = os.path.join("..", "thumbnails")
F = lambda px: ImageFont.truetype(os.path.join("fonts", "archivo_800.ttf"), px)
YEL, WHT, RED, PUR = (255, 205, 60), (255, 255, 255), (235, 45, 60), (170, 110, 255)

def grade(im):
    im = ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(1.0)).enhance(1.22); im = ImageEnhance.Color(im).enhance(1.35)
    cool = Image.new("RGB", im.size, (20, 18, 45)); im = Image.blend(im, cool, 0.08)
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

def bg(name, size): return grade(Image.open(os.path.join(B, f"thumb_{name}.png")).convert("RGB").resize(size, Image.LANCZOS))

def card(im, x, y, k=1.0):
    """The arrival card: 22 min crossed out, 42 min in red (the film's +20 MIN)."""
    w, h, p = int(530 * k), int(250 * k), int(40 * k)
    sh = Image.new("L", im.size, 0); ImageDraw.Draw(sh).rounded_rectangle([x + 6, y + 18, x + w + 6, y + h + 18], int(44 * k), fill=220)
    im.paste(Image.new("RGB", im.size, (0, 0, 0)), (0, 0), sh.filter(ImageFilter.GaussianBlur(24)))
    d = ImageDraw.Draw(im); d.rounded_rectangle([x, y, x + w, y + h], int(44 * k), fill=WHT)
    d.text((x + p, y + int(34 * k)), "22 min", font=F(int(62 * k)), fill=(120, 124, 135))
    b = d.textbbox((x + p, y + int(34 * k)), "22 min", font=F(int(62 * k))); m = (b[1] + b[3]) // 2; d.line([(b[0] - 8, m), (b[2] + 8, m)], fill=(120, 124, 135), width=int(8 * k))
    d.text((x + p, y + int(104 * k)), "42 min", font=F(int(122 * k)), fill=(222, 32, 40))

# ---- YouTube 1920x1080
im = side_dark(bg("land", (1920, 1080)), 520, 1180, 0.9)
text(im, (82, 110), "HOW DOES", 118, WHT)
text(im, (78, 232), "GOOGLE MAPS", 128, WHT)
text(im, (76, 372), "KNOW THE", 176, YEL, glow=(130, 90, 0))
text(im, (76, 548), "FUTURE?", 220, YEL, glow=(130, 90, 0))
card(im, 84, 806, 0.86)
im.save(os.path.join(OUTD, "yt-v1.jpg"), quality=93)

# ---- Shorts 1080x1920
im = top_dark(ImageEnhance.Brightness(bg("port", (1080, 1920))).enhance(1.35), 0.5, 0.95)
text(im, (540, 130), "HOW DOES GOOGLE MAPS", 72, WHT, anchor="ma")
text(im, (540, 236), "KNOW THE", 160, YEL, anchor="ma", glow=(130, 90, 0))
text(im, (540, 398), "FUTURE?", 200, YEL, anchor="ma", glow=(130, 90, 0))
card(im, 257, 660, 1.07)
im.save(os.path.join(OUTD, "short-v1.jpg"), quality=93)
print("thumbnails done")
