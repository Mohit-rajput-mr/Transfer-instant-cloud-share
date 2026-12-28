# Thumbnails (clean 3D frames in build/th_*.png, rendered by pyr.py serve): python3 thumbs.py -> ../thumbnails/
import os
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont
B, OUT = "build", "../thumbnails"; os.makedirs(OUT, exist_ok=True); SZ = (1280, 720)
F = lambda px: ImageFont.truetype("fonts/archivo_800_75.ttf", px)
def base(name, crop, bright=1.35):
    im = Image.open(f"{B}/th_{name}.png").convert("RGB"); W, H = im.size; x, y, w = crop; im = im.crop((int(x * W), int(y * H), int((x + w) * W), int((y + w) * H))).resize(SZ, Image.LANCZOS)
    im = ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(bright)).enhance(1.25)).enhance(1.25)
    v = Image.new("L", SZ, 0); ImageDraw.Draw(v).ellipse([-260, -200, 1540, 920], fill=255); return Image.composite(im, Image.new("RGB", SZ), v.filter(ImageFilter.GaussianBlur(140)))
def side(im, x0, x1, amt=0.88):
    r = Image.new("L", (SZ[0], 1)); r.putdata([int(255 * amt * max(0, min(1, (x1 - x) / (x1 - x0)))) for x in range(SZ[0])]); return Image.composite(Image.new("RGB", SZ, (4, 4, 6)), im, r.resize(SZ))
def text(im, xy, t, px, col=(255, 255, 255), anchor="la"):
    f = F(px); s = Image.new("L", SZ, 0); ImageDraw.Draw(s).text((xy[0] + 4, xy[1] + 8), t, font=f, anchor=anchor, fill=240, stroke_width=6); im.paste((0, 0, 0), (0, 0), s.filter(ImageFilter.GaussianBlur(12))); ImageDraw.Draw(im).text(xy, t, font=f, anchor=anchor, fill=col)
YEL = (255, 206, 74)
im = side(base("slab", (0.0, 0.0, 1.0), 1.8), 420, 700); im2 = Image.new("RGB", SZ); im2.paste(im, (0, 0)); text(im2, (60, 200), "WHAT IS", 102); text(im2, (60, 312), "BEHIND IT?", 102, YEL); im2.save(f"{OUT}/1-slab.png")
im = side(base("void", (0.0, 0.0, 1.0), 1.5), 100, 640, 0.80); text(im, (54, 470), "30 METERS.", 96, YEL); text(im, (54, 575), "UNEXPLORED.", 96); im.save(f"{OUT}/2-void.png")
im = side(base("marks", (0.05, 0.0, 0.95), 1.55), 330, 720, 0.96); text(im, (60, 220), "A ROBOT", 104); text(im, (60, 336), "FOUND THIS", 104, YEL); text(im, (1240, 690), "RECONSTRUCTION", 26, anchor="rs"); im.save(f"{OUT}/3-marks.png")
