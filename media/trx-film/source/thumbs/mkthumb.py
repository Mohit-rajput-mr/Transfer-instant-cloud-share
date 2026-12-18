# TRX thumbnails (from the Hellcat script) with text (owner 2026-12-15): the hero frame + 3-6 big words (one accent word) + one small pill
import sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
F = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"; FB = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
def make(src, out, lines, pill, top=False, shift=0):
    im = Image.open(src).convert("RGB").resize((1080, 1920)); im = ImageEnhance.Contrast(im).enhance(1.06)
    if shift: im = im.crop((0, shift, 1080, 1920 + shift)) if shift > 0 else Image.new("RGB", (1080, 1920)).paste(im, (0, -shift)) or im
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov); Hb = 700; y0 = 0 if top else 1920 - Hb
    for i in range(Hb):
        a = int(235 * (1 - i / Hb) ** 1.1) if top else int(235 * (i / Hb) ** 1.1); d.line([(0, y0 + i), (1080, y0 + i)], fill=(5, 6, 10, a))
    im = Image.alpha_composite(im.convert("RGBA"), ov); d = ImageDraw.Draw(im)
    tot = sum(s for _, s, _ in lines) + 26 * (len(lines) - 1) + 120
    y = 150 if top else 1920 - 140 - tot
    for txt, size, col in lines:
        f = ImageFont.truetype(F, size)
        while d.textlength(txt, font=f) > 1000: size -= 4; f = ImageFont.truetype(F, size)
        w = d.textlength(txt, font=f); x = (1080 - w) / 2
        d.text((x + 6, y + 8), txt, font=f, fill=(0, 0, 0, 200)); d.text((x, y), txt, font=f, fill=col, stroke_width=5, stroke_fill=(0, 0, 0)); y += size + 26
    f = ImageFont.truetype(FB, 40); w = d.textlength(pill, font=f); x = (1080 - w) / 2; y += 30
    d.rounded_rectangle([x - 30, y - 14, x + w + 30, y + 60], 37, fill=(255, 179, 71)); d.text((x, y - 2), pill, font=f, fill=(12, 12, 14))
    im.convert("RGB").save(out, quality=90); print(out)
W, A = (255, 255, 255), (255, 179, 71)
src, dst = sys.argv[1], sys.argv[2]
make(f"{src}/t1.png", f"{dst}/thumb-1.jpg", [("702 HP", 260, A), ("IN A PICKUP", 130, W)], "RAM 1500 TRX · SUPERCHARGED V8")
make(f"{src}/t3.png", f"{dst}/thumb-3.jpg", [("TWO SPARKS", 170, A), ("EVERY BANG", 140, W)], "SLOW MOTION · 1 OF 8 CYLINDERS")
# thumbnail 2: the jump — the truck flying (our drawing, from the film's card) over the engine, the answer in the words
from PIL import ImageDraw as _D
bg = Image.open(f"{src}/t2.png").convert("RGB").resize((1080, 1920)); cd = Image.open(f"{src}/card1.png").convert("RGB").resize((1000, 600))
m = Image.new("L", cd.size, 0); _D.Draw(m).rounded_rectangle([0, 0, 999, 599], 36, fill=255)
# a dashed flight arc (lip → landing) under the truck: the "in the air" read at a glance
d0 = _D.Draw(cd); pts = [(60 + 880 * u, 470 - 300 * 4 * u * (1 - u)) for u in [k / 60 for k in range(61)]]
for k in range(0, 60, 2): d0.line([pts[k], pts[k + 1]], fill=(255, 179, 71), width=6)
bg.paste(cd, (40, 150), m); _D.Draw(bg).rounded_rectangle([40, 150, 1039, 749], 36, outline=(230, 230, 240), width=4); bg.save(f"{src}/t2c.png")
make(f"{src}/t2c.png", f"{dst}/thumb-2.jpg", [("IN THE AIR?", 150, W), ("TORQUE CUT.", 160, A)], "RAM TRX · JUMP DETECTION")
