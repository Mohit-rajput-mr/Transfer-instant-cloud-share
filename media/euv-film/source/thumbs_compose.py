# The thumbnails (no logo) from the clean renders of thumbs_render.py, 3 per cut:
#   ../thumbnails/yt-v1..3.jpg (1920x1080, YouTube)  and  ../thumbnails/short-v1..3.jpg (1080x1920, TikTok / Reels)
import math, os
from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageOps
B = "build"; OUTD = os.path.join("..", "thumbnails"); os.makedirs(OUTD, exist_ok=True)
F = lambda px: ImageFont.truetype(os.path.join("fonts", "archivo_800.ttf"), px)
YEL, WHT, CYA, GRN = (255, 211, 77), (255, 255, 255), (94, 200, 255), (150, 235, 120)
def pop(im, b=1.1, c=1.15, s=1.12): return ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(b)).enhance(c)).enhance(s)
def load(a, name, size): return pop(Image.open(os.path.join(B, f"thumb_{a}_{name}.png")).convert("RGB").resize(size, Image.LANCZOS))
def words(d, lines, x0, x1, y, align="c"):
    """lines: [(text, colour, px)] between x0..x1, white/accent with a thick black edge."""
    for txt, col, px in lines:
        f = F(px); bb = d.textbbox((0, 0), txt, font=f, stroke_width=14)
        while bb[2] - bb[0] > (x1 - x0): px -= 6; f = F(px); bb = d.textbbox((0, 0), txt, font=f, stroke_width=14)
        x = (x0 + x1 - (bb[2] - bb[0])) / 2 - bb[0] if align == "c" else x0 - bb[0]
        d.text((x, y - bb[1]), txt, font=f, fill=col, stroke_width=14, stroke_fill=(0, 0, 0)); y += (bb[3] - bb[1]) + 24
    return y
def arrow(d, a, b, col=YEL, w=34):
    ang = math.atan2(b[1] - a[1], b[0] - a[0]); hl = w * 2.4
    e = (b[0] - math.cos(ang) * hl * 0.8, b[1] - math.sin(ang) * hl * 0.8)
    head = [b, (b[0] - hl * math.cos(ang - 0.5), b[1] - hl * math.sin(ang - 0.5)), (b[0] - hl * math.cos(ang + 0.5), b[1] - hl * math.sin(ang + 0.5))]
    d.line([a, e], fill=(0, 0, 0), width=w + 16); d.polygon(head, fill=(0, 0, 0), outline=(0, 0, 0), width=14)
    d.line([a, e], fill=col, width=w); d.polygon(head, fill=col)
def shade(im, side, amt=0.75, frac=0.6):
    """Darken one side (top / left / right) so the words read."""
    W, H = im.size
    if side in ("top",):
        g = ImageOps.flip(Image.linear_gradient("L").resize((W, int(H * frac)))); m = Image.new("L", im.size, 0); m.paste(g.point(lambda v: int(v * amt)), (0, 0))
    else:
        g = Image.linear_gradient("L").rotate(90, expand=True).resize((int(W * frac), H))
        if side == "left": g = ImageOps.mirror(g)
        m = Image.new("L", im.size, 0); m.paste(g.point(lambda v: int(v * amt)), (0 if side == "left" else W - int(W * frac), 0))
    im.paste(Image.new("RGB", im.size, (0, 0, 0)), (0, 0), m)
def bubble(im, d, src, c, r, col=YEL):
    b = src.resize((2 * r, 2 * r), Image.LANCZOS); m = Image.new("L", (2 * r, 2 * r), 0); ImageDraw.Draw(m).ellipse([0, 0, 2 * r - 1, 2 * r - 1], fill=255)
    im.paste(b, (c[0] - r, c[1] - r), m)
    d.ellipse([c[0] - r - 6, c[1] - r - 6, c[0] + r + 6, c[1] + r + 6], outline=(0, 0, 0), width=22); d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], outline=col, width=12)
def square(a, name):
    im = Image.open(os.path.join(B, f"thumb_{a}_{name}.png")).convert("RGB"); W, H = im.size; s = min(W, H)
    return pop(im.crop(((W - s) // 2, (H - s) // 2, (W - s) // 2 + s, (H - s) // 2 + s)))

def devices(d, x0, y, s, col=WHT):
    """Phone, laptop, car, game pad: simple white pictograms with a black edge (the devices every chip ends up in)."""
    def R(b, r, w=0): d.rounded_rectangle(b, r, fill=(0, 0, 0) if w else None, outline=(0, 0, 0), width=w)
    x = x0
    # phone
    d.rounded_rectangle([x - 8, y - 8, x + 0.5 * s + 8, y + s + 8], int(0.12 * s), fill=(0, 0, 0)); d.rounded_rectangle([x, y, x + 0.5 * s, y + s], int(0.1 * s), fill=col)
    d.rounded_rectangle([x + 0.06 * s, y + 0.1 * s, x + 0.44 * s, y + 0.86 * s], int(0.04 * s), fill=(40, 60, 90)); x += 0.75 * s
    # laptop
    d.rounded_rectangle([x + 0.1 * s - 8, y + 0.1 * s - 8, x + 1.1 * s + 8, y + 0.75 * s + 8], 10, fill=(0, 0, 0)); d.rounded_rectangle([x + 0.1 * s, y + 0.1 * s, x + 1.1 * s, y + 0.75 * s], 8, fill=col)
    d.rectangle([x + 0.17 * s, y + 0.17 * s, x + 1.03 * s, y + 0.68 * s], fill=(40, 60, 90))
    d.polygon([(x - 8, y + 1.0 * s + 8), (x + 0.1 * s - 8, y + 0.78 * s - 8), (x + 1.1 * s + 8, y + 0.78 * s - 8), (x + 1.2 * s + 8, y + 1.0 * s + 8)], fill=(0, 0, 0))
    d.polygon([(x, y + 1.0 * s), (x + 0.1 * s, y + 0.8 * s), (x + 1.1 * s, y + 0.8 * s), (x + 1.2 * s, y + 1.0 * s)], fill=col); x += 1.45 * s
    # car
    body = [(x, y + 0.85 * s), (x, y + 0.55 * s), (x + 0.25 * s, y + 0.5 * s), (x + 0.45 * s, y + 0.25 * s), (x + 1.0 * s, y + 0.25 * s), (x + 1.2 * s, y + 0.5 * s), (x + 1.4 * s, y + 0.55 * s), (x + 1.4 * s, y + 0.85 * s)]
    d.polygon(body, fill=col, outline=(0, 0, 0), width=8)
    d.polygon([(x + 0.5 * s, y + 0.32 * s), (x + 0.95 * s, y + 0.32 * s), (x + 1.08 * s, y + 0.5 * s), (x + 0.36 * s, y + 0.5 * s)], fill=(40, 60, 90))
    for cx in (x + 0.32 * s, x + 1.08 * s): d.ellipse([cx - 0.17 * s, y + 0.68 * s, cx + 0.17 * s, y + 1.02 * s], fill=(20, 20, 20), outline=(0, 0, 0), width=6); d.ellipse([cx - 0.07 * s, y + 0.78 * s, cx + 0.07 * s, y + 0.92 * s], fill=col)
    x += 1.65 * s
    # game pad
    d.rounded_rectangle([x - 8, y + 0.3 * s - 8, x + 1.1 * s + 8, y + 0.9 * s + 8], int(0.3 * s), fill=(0, 0, 0)); d.rounded_rectangle([x, y + 0.3 * s, x + 1.1 * s, y + 0.9 * s], int(0.28 * s), fill=col)
    d.rectangle([x + 0.2 * s, y + 0.55 * s, x + 0.42 * s, y + 0.63 * s], fill=(40, 60, 90)); d.rectangle([x + 0.27 * s, y + 0.48 * s, x + 0.35 * s, y + 0.7 * s], fill=(40, 60, 90))
    for (a, b_) in ((0.78, 0.5), (0.9, 0.62)): d.ellipse([x + a * s - 0.05 * s, y + b_ * s - 0.05 * s, x + a * s + 0.05 * s, y + b_ * s + 0.05 * s], fill=(255, 90, 90))
    return x + 1.1 * s

# ---------------- YouTube (1920x1080)
L = (1920, 1080)
im = load("land", "plasma", L); shade(im, "left", 0.8, 0.55); d = ImageDraw.Draw(im)        # v1: laser hits tin
words(d, [("LASER HITS TIN", WHT, 120), ("220,000 °C", YEL, 170), ("TO MAKE CHIPS?!", WHT, 110)], 60, 900, 130)
bubble(im, d, square("land", "wafer"), (1640, 820), 220, CYA); im.save(os.path.join(OUTD, "yt-v1.jpg"), quality=92)
im = load("land", "inside", L); shade(im, "left", 0.9, 0.62); d = ImageDraw.Draw(im)       # v2: the $200M machine that makes every chip
words(d, [("$200 MILLION", YEL, 140), ("MACHINE", YEL, 140), ("MAKES THE CHIPS", WHT, 92), ("IN ALL YOUR DEVICES", WHT, 92), ("WHO MAKES IT?", (255, 90, 90), 110)], 50, 1000, 40, align="l")
bubble(im, d, square("land", "wafer"), (1560, 320), 250, YEL)
words(d, [("COMPUTER CHIPS", YEL, 64)], 1290, 1830, 600)
words(d, [("FOR EVERY", WHT, 54)], 1290, 1830, 720)
devices(d, 1170, 830, 118)
im.save(os.path.join(OUTD, "yt-v2.jpg"), quality=92)
im = load("land", "copper", L); shade(im, "left", 0.85, 0.6); d = ImageDraw.Draw(im)       # v3: how light draws chips
words(d, [("HOW LIGHT", WHT, 150), ("DRAWS", WHT, 150), ("CHIPS", YEL, 190)], 60, 900, 140)
bubble(im, d, square("land", "drops"), (1640, 300), 200, GRN); im.save(os.path.join(OUTD, "yt-v3.jpg"), quality=92)

# ---------------- TikTok / Reels / Shorts (1080x1920)
P = (1080, 1920)
im = load("port", "plasma", P); shade(im, "top", 0.8, 0.45); d = ImageDraw.Draw(im)
words(d, [("LASER HITS TIN", WHT, 120), ("220,000 °C", YEL, 160)], 40, 1040, 90)
bubble(im, d, square("port", "wafer"), (540, 1500), 300, CYA); im.save(os.path.join(OUTD, "short-v1.jpg"), quality=92)
im = load("port", "inside", P); shade(im, "top", 0.9, 0.55); d = ImageDraw.Draw(im)
words(d, [("$200 MILLION", YEL, 140), ("MACHINE", YEL, 140), ("MAKES THE CHIPS", WHT, 92), ("IN ALL YOUR DEVICES", WHT, 80), ("WHO MAKES IT?", (255, 90, 90), 110)], 40, 1040, 60)
bubble(im, d, square("port", "wafer"), (540, 1150), 230, YEL)
words(d, [("COMPUTER CHIPS FOR EVERY", YEL, 60)], 40, 1040, 1420)
devices(d, 95, 1560, 140)
im.save(os.path.join(OUTD, "short-v2.jpg"), quality=92)
im = load("port", "copper", P); shade(im, "top", 0.85, 0.5); d = ImageDraw.Draw(im)
words(d, [("HOW LIGHT", WHT, 150), ("DRAWS CHIPS", YEL, 150)], 40, 1040, 90)
bubble(im, d, square("port", "drops"), (780, 1600), 230, GRN); im.save(os.path.join(OUTD, "short-v3.jpg"), quality=92)
print("thumbnails done")
