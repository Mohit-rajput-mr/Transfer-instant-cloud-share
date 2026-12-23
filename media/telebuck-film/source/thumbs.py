# Thumbnails for the Telebuck film (clean 3D frames in build/thumb_land.png, thumb_port.png): python3 thumbs.py -> ../thumbnails/
import os
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageChops
OR = (255, 106, 26); B = "build"; OUTD = os.path.join("..", "thumbnails")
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

def ticket(im, cx, cy, w, ang):
    """The film's order card, glowing, with a big question mark burnt through it."""
    h = int(w * 0.6); t = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(t); d.rounded_rectangle((0, 0, w - 1, h - 1), w // 16, fill=OR + (255,)); d.rounded_rectangle((w // 40, w // 40, w - w // 40, h - w // 40), w // 20, outline=(255, 235, 215), width=max(3, w // 120))
    d.text((w // 2, int(h * 0.42)), "24 TONS", font=F(int(w * 0.2)), fill=WHT, anchor="mm"); d.text((w // 2, int(h * 0.74)), "I-BEAMS · FRIDAY", font=F(int(w * 0.082)), fill=WHT, anchor="mm")
    t = t.rotate(ang, expand=True, resample=Image.BICUBIC); g = Image.new("L", im.size, 0); g.paste(t.split()[3], (cx - t.width // 2, cy - t.height // 2)); im.paste(Image.new("RGB", im.size, (255, 90, 10)), (0, 0), Image.eval(g.filter(ImageFilter.GaussianBlur(w // 9)), lambda v: int(v * 0.75))); im.paste(t, (cx - t.width // 2, cy - t.height // 2), t)
os.makedirs(OUTD, exist_ok=True)
def land(out, l1, l2, tick=True):
    im = top_dark(bg("land", (1920, 1080)), 0.62, 0.95)
    text(im, (960, 34), l1, 172, WHT, "ma"); text(im, (960, 206), l2, 172, YEL, "ma", glow=(130, 90, 0))
    if tick: ticket(im, 330, 800, 520, 8)
    im.save(os.path.join(OUTD, out), quality=93)
land("yt-v1.jpg", "WHO LOST", "24 TONS?"); land("yt-v2.jpg", "5 SUSPECTS.", "1 LOST ORDER.")
if os.path.exists(os.path.join(B, "thumb_port.png")):
    im = top_dark(bg("port", (1080, 1920)), 0.5, 0.95); text(im, (540, 150), "WHO LOST", 178, WHT, "ma"); text(im, (540, 340), "24 TONS?", 196, YEL, "ma", glow=(130, 90, 0)); ticket(im, 540, 1500, 640, 6); im.save(os.path.join(OUTD, "short-v1.jpg"), quality=93)
