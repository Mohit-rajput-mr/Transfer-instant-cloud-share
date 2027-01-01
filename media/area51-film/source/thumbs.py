# Thumbnails: the base named in big words, the question, one strong picture (stills from area51.py in build/tm_*.png).   /tmp/cb/bin/python thumbs.py
import os, numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont
B, OUT = "build/tm_", "../thumbnails"; W, H = 1920, 1080; YEL, WHT, RED = (255, 214, 40), (255, 255, 255), (235, 34, 24); os.makedirs(OUT, exist_ok=True)
F = lambda px: ImageFont.truetype("fonts/archivo_800_75.ttf", px); blur = lambda m, r: m.filter(ImageFilter.GaussianBlur(r))
def bg(n, b=1.0, c=1.0, s=1.0): return ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(Image.open(f"{B}{n}.png").convert("RGB").resize((W, H), Image.LANCZOS)).enhance(b)).enhance(c)).enhance(s)
def dark(im, m, amt): im.paste(Image.new("RGB", im.size, (6, 4, 4)), (0, 0), m.point(lambda v: int(v * amt)))
def text(im, xy, t, px, col=WHT, anchor="ls", wmax=W - 130):
    while ImageDraw.Draw(im).textlength(t, font=F(px)) > wmax: px -= 2
    f = F(px); s = Image.new("L", (W, H)); ImageDraw.Draw(s).text((xy[0] + 5, xy[1] + 9), t, font=f, anchor=anchor, fill=255, stroke_width=18); dark(im, blur(s, 14), .9); ImageDraw.Draw(im).text(xy, t, font=f, anchor=anchor, fill=col, stroke_width=7, stroke_fill=(14, 8, 8))
def tag(im, c, t, px, col): f = F(px); d = ImageDraw.Draw(im); w = d.textlength(t, font=f); d.rounded_rectangle((c[0] - w / 2 - 34, c[1] - px * .62, c[0] + w / 2 + 34, c[1] + px * .62), 20, fill=col, outline=WHT, width=6); d.text(c, t, font=f, fill=WHT, anchor="mm")
def shade(im, box, r, amt): m = Image.new("L", (W, H)); ImageDraw.Draw(m).rectangle(box, fill=255); dark(im, blur(m, r), amt)
def ring(im, box): d = ImageDraw.Draw(im); d.ellipse(box, outline=(20, 6, 6), width=26); d.ellipse([box[0] + 5, box[1] + 5, box[2] - 5, box[3] - 5], outline=RED, width=16)
def save(im, n): im.resize((1280, 720), Image.LANCZOS).save(f"{OUT}/{n}.png"); print(n)
im = bg("ufo", 1.15, 1.2, 1.1); shade(im, (0, 0, W, 230), 90, .7); text(im, (W / 2, 205), "WORLD'S MOST SECRET BASE", 200, WHT, "ms"); tag(im, (W / 2, 965), "AREA 51: WHAT WAS IT HIDING?", 112, RED); save(im, "1-most-secret-base")
im = bg("map", 1.15, 1.2, 1.35); ring(im, (190, 250, 1170, 1020)); text(im, (W / 2, 205), "WORLD'S MOST SECRET BASE", 200, WHT, "ms"); text(im, (680, 620), "AREA 51", 230, YEL, "ms"); text(im, (680, 780), "ERASED FROM THE MAP", 90, WHT, "ms", 800); save(im, "2-erased-from-the-map")
im = bg("alien", 1.05, 1.25, 1.25); q = im.copy(); im.paste(q.transpose(Image.FLIP_LEFT_RIGHT), (-W + 430, 0)); im.paste(q, (430, 0)); shade(im, (0, 0, 820, H), 170, .75); text(im, (60, 260), "AREA 51", 260, YEL, wmax=900); text(im, (60, 470), "REAL", 220, WHT); text(im, (60, 680), "OR FAKE?", 220, WHT); tag(im, (400, 920), "THE TRUTH", 120, RED); save(im, "3-real-or-fake")
