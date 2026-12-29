# Thumbnails: the topic in one second (the Great Pyramid, the robot, the hidden space). Layers are made for this, not cut from the film:
#   pyr.py serve <dir>, run thumb_shots.py as a job -> build/tl_*.png; then /tmp/cb/bin/python thumbs.py -> ../thumbnails/
import os, random, numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont
B, OUT = "build/tl_", "../thumbnails"; W, H = 1920, 1080; YEL = (255, 212, 40); os.makedirs(OUT, exist_ok=True)
F = lambda px: ImageFont.truetype("fonts/archivo_800_75.ttf", px); blur = lambda m, r: m.filter(ImageFilter.GaussianBlur(r))
def grade(im, b=1.0, c=1.0, s=1.0): return ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(b)).enhance(c)).enhance(s)
def bg(n, *g): return grade(Image.open(f"{B}{n}.png").convert("RGB").resize((W, H), Image.LANCZOS), *g)
def tint(im, mask, rgb, amt=1.0): im.paste(Image.new("RGB", im.size, rgb), (0, 0), mask.point(lambda v: int(v * amt)))
def add(im, mask, rgb, amt=1.0): a = np.asarray(im, np.float32) + np.asarray(mask, np.float32)[..., None] / 255 * np.array(rgb, np.float32) * amt; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def torn(box, seed, n=26, amp=0.13):   # the edge of a broken wall
    r = random.Random(seed); x0, y0, x1, y1 = box; cx, cy, a, b = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2; P = []
    for i in range(n): t = 2 * np.pi * (i + r.uniform(-0.3, 0.3)) / n; k = 1 + r.uniform(-amp, amp); s = 1 / max(abs(np.cos(t)) ** 1.5 + abs(np.sin(t)) ** 1.5, 0.1) ** (1 / 1.5); P.append((cx + a * s * k * np.cos(t), cy + b * s * k * np.sin(t)))
    return P
def poly(P): m = Image.new("L", (W, H)); ImageDraw.Draw(m).polygon(P, fill=255); return blur(m, 1.2)
def put(im, n, w, x, y, g=(1.25, 1.12, 1.2), flip=False, rim=(255, 190, 90), shadow=True, glow=0.45):
    """Lay the cut-out robot on the picture: x, y = the middle of its foot line; a contact shadow and a rim of light."""
    q = Image.open(f"{B}{n}.png").convert("RGBA"); q = q.crop(q.getchannel("A").point(lambda v: 255 * (v > 40)).getbbox()); q = q.transpose(Image.FLIP_LEFT_RIGHT) if flip else q; h = round(q.height * w / q.width); q = q.resize((w, h), Image.LANCZOS); al = q.getchannel("A"); c = grade(q.convert("RGB"), *g); X, Y = round(x - w / 2), round(y - h)
    full = Image.new("L", (W, H)); full.paste(al, (X, Y))
    if shadow: s = Image.new("L", (W, H)); ImageDraw.Draw(s).ellipse((x - w * 0.34, y - h * 0.13, x + w * 0.44, y + h * 0.05), fill=235); tint(im, blur(s, 22), (12, 7, 3), 0.85)
    im = add(im, ImageChops.subtract(blur(full, 16), full), rim, glow); im.paste(c, (X, Y), al); return im, (X, Y, w, h)
def lamp(im, x, y, r, k=1.0):   # glare of the robot's lamps
    m = Image.new("L", (W, H)); ImageDraw.Draw(m).ellipse((x - r * 0.35, y - r * 0.35, x + r * 0.35, y + r * 0.35), fill=255); return add(im, blur(m, r * 0.45), (255, 244, 220), 1.1 * k)
def text(im, xy, t, px, col=(255, 255, 255), anchor="ls"):
    f = F(px); s = Image.new("L", (W, H)); ImageDraw.Draw(s).text((xy[0] + 5, xy[1] + 9), t, font=f, anchor=anchor, fill=255, stroke_width=16); tint(im, blur(s, 14), (0, 0, 0), 0.85); ImageDraw.Draw(im).text(xy, t, font=f, anchor=anchor, fill=col, stroke_width=max(6, px // 22), stroke_fill=(0, 0, 0))
def arrow(im, a, b, w=26, col=(255, 40, 30)):
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); n = np.array([-d[1], d[0]]); k = b - d * w * 2.6; P = [a + n * w * 0.35, k + n * w * 0.55, k + n * w * 1.5, b, k - n * w * 1.5, k - n * w * 0.55, a - n * w * 0.35]; P = [tuple(p) for p in P]
    s = Image.new("L", (W, H)); ImageDraw.Draw(s).polygon(P, fill=255); tint(im, blur(s, 12), (0, 0, 0), 0.8); ImageDraw.Draw(im).line(P + P[:2], fill=(255, 255, 255), width=12, joint="curve"); ImageDraw.Draw(im).polygon(P, fill=col)
def save(im, n): im.resize((1280, 720), Image.LANCZOS).save(f"{OUT}/{n}.png"); print(n)
def hole(im, box, room, crop, seed):
    """Break the wall open and look into the gold room behind it."""
    P = torn(box, seed); m = poly(P); x0, y0, x1, y1 = (int(v) for v in (min(p[0] for p in P), min(p[1] for p in P), max(p[0] for p in P), max(p[1] for p in P))); im = add(im, ImageChops.subtract(blur(m, 60), m), (255, 170, 50), 0.95)
    k = Image.new("L", (W, H)); ImageDraw.Draw(k).polygon([(p[0] + (p[0] - (x0 + x1) / 2) * 0.07, p[1] + (p[1] - (y0 + y1) / 2) * 0.07) for p in P], fill=255); tint(im, ImageChops.subtract(blur(k, 1.5), m), (58, 36, 18), 0.9)
    r = Image.open(f"{B}{room}.png").convert("RGB"); rw, rh = r.size; cx, cy, cw = crop; ch = cw * rw * (y1 - y0) / (x1 - x0) / rh; r = r.crop((int((cx - cw / 2) * rw), int((cy - ch / 2) * rh), int((cx + cw / 2) * rw), int((cy + ch / 2) * rh))).resize((x1 - x0, y1 - y0), Image.LANCZOS); r = grade(r, 1.45, 1.2, 1.3); q = im.copy(); q.paste(r, (x0, y0)); e = ImageChops.subtract(m, blur(m, 22)).point(lambda v: min(255, int(v * 1.6))); tint(q, e, (20, 10, 3), 0.85); im.paste(q, (0, 0), m); return im
if __name__ == "__main__":
    im = bg("pyramid", 1.12, 1.18, 1.30); im = hole(im, (745, 590, 1290, 985), "gold", (0.47, 0.53, 0.62), 5); im, r = put(im, "robot1", 720, 385, 1050); im = lamp(im, r[0] + r[2] * 0.80, r[1] + r[3] * 0.20, 120, 0.5); text(im, (60, 170), "WHAT'S INSIDE THE", 140); text(im, (54, 378), "GREAT PYRAMID?", 222, YEL); save(im, "1-inside")
    im = bg("gold", 1.12, 1.18, 1.25); v = Image.new("L", (W, H), 0); ImageDraw.Draw(v).rectangle((0, 0, W, 330), fill=235); tint(im, blur(v, 90), (8, 4, 1), 0.85); im, r = put(im, "robot3", 700, 1500, 1060, glow=0.25); im = lamp(im, r[0] + r[2] * 0.38, r[1] + r[3] * 0.22, 130, 0.5); text(im, (60, 170), "GREAT PYRAMID:", 150); text(im, (54, 382), "HIDDEN GOLD?", 236, YEL); save(im, "2-gold")
    im = grade(bg("pyramid", 0.62, 1.22, 1.0), 1, 1, 1.1); tint(im, Image.new("L", (W, H), 255), (10, 30, 70), 0.22); void = Image.new("L", (W, H)); ImageDraw.Draw(void).polygon([(905, 745), (1080, 668), (1098, 712), (923, 789)], fill=255); im = add(im, blur(void, 95), (20, 110, 255), 1.9); im = add(im, blur(void, 34), (40, 150, 255), 0.8); im = add(im, blur(void, 9), (150, 205, 230), 0.55)      # the void: position and slope are only a sketch
    im, r = put(im, "robot1", 700, 375, 1050, g=(1.15, 1.12, 1.15), rim=(90, 170, 255)); im = lamp(im, r[0] + r[2] * 0.80, r[1] + r[3] * 0.20, 130, 0.7); text(im, (60, 170), "GREAT PYRAMID", 150); text(im, (54, 378), "HIDDEN SPACE", 222, YEL); arrow(im, (1580, 560), (1165, 688), 34); text(im, (1600, 575), "30 m", 130); save(im, "3-space")
