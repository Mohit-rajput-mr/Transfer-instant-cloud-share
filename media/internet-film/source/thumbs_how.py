# 5 more thumbnails, all titled "HOW INTERNET WORKS" (owner 2026-12-18), 1080x1920 JPG, no logo, the answer in the picture.
# Clean renders: thumbs_render.py (phone, seafloor, cable, fibre) + thumb_{globe,dc}.png rendered from the film's own
# state at t = 118.5 / 143 s with the brand hidden.  -> ../thumbnails/how-v1..5.jpg
import os
from PIL import Image, ImageDraw
from thumbs_compose import load, shade, words, arrow, pop, B, OUTD, F, YEL, WHT, CYA
GRN = (120, 255, 150)
def title(d, y=70):
    return words(d, [("HOW", WHT, 190), ("INTERNET", YEL, 190), ("WORKS", WHT, 190)], y)
def tag(d, lines, y):
    return words(d, lines, y)
def bubble(im, d, name, cx, cy, r, col=YEL):
    b = pop(Image.open(os.path.join(B, f"thumb_{name}.png")).convert("RGB")); s = min(b.size); b = b.crop(((b.width - s) // 2, (b.height - s) // 2, (b.width + s) // 2, (b.height + s) // 2)).resize((2 * r, 2 * r), Image.LANCZOS)
    m = Image.new("L", (2 * r, 2 * r), 0); ImageDraw.Draw(m).ellipse([0, 0, 2 * r - 1, 2 * r - 1], fill=255); im.paste(b, (cx - r, cy - r), m)
    d.ellipse([cx - r - 6, cy - r - 6, cx + r + 6, cy + r + 6], outline=(0, 0, 0), width=22); d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=col, width=12)
def bottom(im, h=700): shade(im, top=False, h=h)
# 1: the sea-floor cable + its glowing cut end: "IT'S LIGHT UNDER THE OCEAN!"
im = load("seafloor"); shade(im); bottom(im); d = ImageDraw.Draw(im); title(d)
bubble(im, d, "cable", 700, 1130, 290); tag(d, [("IT'S LIGHT UNDER", WHT, 104), ("THE OCEAN!", CYA, 130)], 1520)
im.save(os.path.join(OUTD, "how-v1.jpg"), quality=92)
# 2: the phone: "YOUR VIDEO TRAVELS AS LIGHT"
im = load("phone"); shade(im); bottom(im); d = ImageDraw.Draw(im); title(d)
tag(d, [("YOUR VIDEO", WHT, 120), ("TRAVELS AS LIGHT", CYA, 112)], 1540)
im.save(os.path.join(OUTD, "how-v2.jpg"), quality=92)
# 3: the glass thread next to a hair: "1s AND 0s IN A HAIR-THIN GLASS THREAD"
im = load("fibre"); shade(im, h=900); bottom(im); d = ImageDraw.Draw(im); title(d)
arrow(d, (240, 900), (700, 1130), YEL); tag(d, [("ON = 1  ·  OFF = 0", YEL, 110), ("IN A GLASS THREAD", WHT, 104)], 1520)
im.save(os.path.join(OUTD, "how-v3.jpg"), quality=92)
# 4: the Earth wrapped in sea cables: "CABLES AROUND THE WHOLE WORLD"
im = load("globe"); shade(im); bottom(im); d = ImageDraw.Draw(im); title(d)
tag(d, [("CABLES AROUND", WHT, 120), ("THE WHOLE WORLD", GRN, 118)], 1520)
im.save(os.path.join(OUTD, "how-v4.jpg"), quality=92)
# 5: the data centre (where the videos live) with his phone in a bubble: "VIDEOS LIVE ON FAR COMPUTERS"
im = load("dc"); shade(im); bottom(im); d = ImageDraw.Draw(im); title(d)
bubble(im, d, "phone", 790, 1200, 230, CYA); tag(d, [("VIDEOS LIVE ON", WHT, 112), ("FAR COMPUTERS", CYA, 124)], 1520)
im.save(os.path.join(OUTD, "how-v5.jpg"), quality=92)
print("how thumbnails done")
