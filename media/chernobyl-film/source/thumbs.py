# Thumbnails: Chernobyl named in big words, the room, the question.   thumb_shots.py first, then /tmp/cb/bin/python thumbs.py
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
im = bg("foot", 1.12, 1.18, 1.25); shade(im, (0, 0, W, 190), 90, .6); text(im, (W / 2, 195), "UNDER CHERNOBYL", 200, WHT, "ms"); tag(im, (600, 960), "3 MINUTES TO LIVE" if 0 else "3 MINUTES CAN KILL", 112, RED); save(im, "1-under-chernobyl")
im = bg("mask", 1.12, 1.18, 1.25); shade(im, (0, 0, W, 190), 90, .6); text(im, (W / 2, 195), "CHERNOBYL: NOBODY CAN STAY", 200, WHT, "ms"); save(im, "2-nobody-can-stay")
im = bg("under", 1.15, 1.2, 1.3); shade(im, (0, 0, W, 200), 90, .55); text(im, (W / 2, 195), "WHAT IS UNDER CHERNOBYL?", 200, WHT, "ms"); ring(im, RING := (700, 700, 1220, 960)); tag(im, (380, 640), "ROOM 305", 110, RED); save(im, "3-what-is-under-chernobyl")
im = bg("close", 1.12, 1.2, 1.25); shade(im, (0, 0, 760, H), 160, .6); text(im, (60, 250), "THE ROOM", 190, WHT, wmax=1000); text(im, (60, 440), "UNDER", 190, WHT); text(im, (60, 640), "CHERNOBYL", 215, YEL, wmax=880); tag(im, (330, 920), "3 MINUTES", 118, RED); save(im, "4-the-room-under")
