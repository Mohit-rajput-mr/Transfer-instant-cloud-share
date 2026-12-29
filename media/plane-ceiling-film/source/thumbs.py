# Thumbnails: the topic in one second (an airliner, the ceiling at 40,000 ft, the question).   thumb_shots.py first, then /tmp/cb/bin/python thumbs.py
import os, numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont
B, OUT = "build/tl_", "../thumbnails"; W, H = 1920, 1080; YEL, WHT, RED = (255, 214, 40), (255, 255, 255), (255, 52, 38); os.makedirs(OUT, exist_ok=True)
F = lambda px: ImageFont.truetype("fonts/archivo_800_75.ttf", px); blur = lambda m, r: m.filter(ImageFilter.GaussianBlur(r))
def bg(n, b=1.0, c=1.0, s=1.0): return ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(Image.open(f"{B}{n}.png").convert("RGB").resize((W, H), Image.LANCZOS)).enhance(b)).enhance(c)).enhance(s)
def dark(im, m, amt): im.paste(Image.new("RGB", im.size, (4, 4, 12)), (0, 0), m.point(lambda v: int(v * amt)))
def text(im, xy, t, px, col=WHT, anchor="ls"):
    while ImageDraw.Draw(im).textlength(t, font=F(px)) > W - 130: px -= 2
    f = F(px); s = Image.new("L", (W, H)); ImageDraw.Draw(s).text((xy[0] + 5, xy[1] + 9), t, font=f, anchor=anchor, fill=255, stroke_width=18); dark(im, blur(s, 14), .9); ImageDraw.Draw(im).text(xy, t, font=f, anchor=anchor, fill=col, stroke_width=7, stroke_fill=(10, 8, 16))
def tag(im, c, t, px, col): f = F(px); d = ImageDraw.Draw(im); w = d.textlength(t, font=f); d.rounded_rectangle((c[0] - w / 2 - 34, c[1] - px * .62, c[0] + w / 2 + 34, c[1] + px * .62), 20, fill=col, outline=WHT, width=6); d.text(c, t, font=f, fill=WHT, anchor="mm")
def shade(im, box, r, amt): m = Image.new("L", (W, H)); ImageDraw.Draw(m).rectangle(box, fill=255); dark(im, blur(m, r), amt)
def save(im, n): im.resize((1280, 720), Image.LANCZOS).save(f"{OUT}/{n}.png"); print(n)
im = bg("climb", 1.08, 1.22, 1.35); shade(im, (0, 0, 1000, 400), 130, .45); text(im, (56, 218), "WHY PLANES", 215); text(im, (56, 420), "STOP HERE", 215, YEL); tag(im, (1610, 130), "40,000 FT", 118, RED); save(im, "1-why-planes-stop-here")
im = bg("corner", 1.05, 1.2, 1.3); shade(im, (0, 0, W, 250), 90, .6); text(im, (W / 2, 205), "PLANES CAN'T GO HIGHER", 190, WHT, "ms"); tag(im, (330, 440), "TOO SLOW", 112, (20, 96, 235)); tag(im, (1590, 440), "TOO FAST", 112, RED); save(im, "2-too-slow-too-fast")
if os.path.exists(B + "scale.png"):
    im = bg("scale", 1.04, 1.2, 1.35); d = ImageDraw.Draw(im); shade(im, (0, 0, W, 330), 100, .5); d.line([(0, 372), (W, 372)], fill=RED, width=18); tag(im, (300, 372), "40,000 FT", 104, RED); text(im, (W / 2, 250), "PLANES: WHY NOT HIGHER?", 180, WHT, "ms"); save(im, "3-why-not-higher")
