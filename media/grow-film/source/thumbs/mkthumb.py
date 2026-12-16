# Every-bounce-it-grows thumbnails (FILM_PROMPT §6): a clean hero frame (film.html?thumb) + big words at the top + one pill; no logo
import sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
F = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"; FB = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
def make(src, out, lines, pill):
    im = Image.open(src).convert("RGB").resize((1080, 1920)); im = ImageEnhance.Contrast(im).enhance(1.05)
    d = ImageDraw.Draw(im); y = 150
    for txt, size, col in lines:
        f = ImageFont.truetype(F, size)
        while d.textlength(txt, font=f) > 1010: size -= 4; f = ImageFont.truetype(F, size)
        w = d.textlength(txt, font=f); x = (1080 - w) / 2
        d.text((x + 6, y + 8), txt, font=f, fill=(0, 0, 0)); d.text((x, y), txt, font=f, fill=col, stroke_width=5, stroke_fill=(0, 0, 0)); y += size + 18
    f = ImageFont.truetype(FB, 40); w = d.textlength(pill, font=f); x = (1080 - w) / 2; y = 1560
    d.rounded_rectangle([x - 30, y - 14, x + w + 30, y + 60], 37, fill=(255, 179, 71)); d.text((x, y - 2), pill, font=f, fill=(12, 12, 14))
    im.save(out, quality=90); print(out)
W, A = (255, 255, 255), (255, 179, 71)
src, dst = sys.argv[1], sys.argv[2]
make(f"{src}/a.png", f"{dst}/thumb-1.jpg", [("EVERY BOUNCE", 130, W), ("IT GROWS", 170, A)], "CAN IT FILL THE RING?")
make(f"{src}/b.png", f"{dst}/thumb-2.jpg", [("75% FULL", 170, A), ("AND STILL GROWING", 92, W)], "EVERY HIT MAKES IT BIGGER")
make(f"{src}/c.png", f"{dst}/thumb-3.jpg", [("PERFECT FIT", 150, A), ("267 BOUNCES", 110, W)], "IT FILLS THE RING")
