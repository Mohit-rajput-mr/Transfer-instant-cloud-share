# Ball-film thumbnails (FILM_PROMPT §6): a clean hero frame (film.html?thumb) moved down to leave room, big words at the top,
# one pill; no logo. usage: python3 mkthumb.py rod|bell STILLS_DIR OUT_DIR   (stills: s_<t>.png, times listed below)
import sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
F = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"; FB = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
def make(src, out, lines, pill, dy=230):
    im0 = Image.open(src).convert("RGB").resize((1080, 1920)); im0 = ImageEnhance.Contrast(im0).enhance(1.05)
    im = Image.new("RGB", (1080, 1920), im0.getpixel((540, 40))); im.paste(im0.crop((0, 0, 1080, 1920 - dy)), (0, dy))
    im.paste(im0.crop((0, 0, 1080, dy)).resize((1080, dy)), (0, 0))   # the dark top of the frame fills the gap
    d = ImageDraw.Draw(im); y = 100
    for txt, size, col in lines:
        f = ImageFont.truetype(F, size)
        while d.textlength(txt, font=f) > 1010: size -= 4; f = ImageFont.truetype(F, size)
        w = d.textlength(txt, font=f); x = (1080 - w) / 2
        d.text((x + 6, y + 8), txt, font=f, fill=(0, 0, 0)); d.text((x, y), txt, font=f, fill=col, stroke_width=5, stroke_fill=(0, 0, 0)); y += size + 16
    f = ImageFont.truetype(FB, 44); w = d.textlength(pill, font=f); x = (1080 - w) / 2; y = 1660
    d.rounded_rectangle([x - 32, y - 14, x + w + 32, y + 64], 39, fill=(255, 179, 71)); d.text((x, y - 2), pill, font=f, fill=(12, 12, 14))
    im.save(out, quality=90); print(out)
W, A = (255, 255, 255), (255, 179, 71)
mode, src, dst = sys.argv[1:4]
if mode == "rod":
    make(f"{src}/s_42.45.png", f"{dst}/thumb-1.jpg", [("HOW MANY", 150, W), ("TILL IT BREAKS?", 112, A)], "EVERY HIT SPLITS A BALL")
    make(f"{src}/s_42.95.png", f"{dst}/thumb-2.jpg", [("3× FULL.", 160, W), ("IT BREAKS.", 150, A)], "3,747 BALLS · FROM 1")
    make(f"{src}/s_15.png", f"{dst}/thumb-3.jpg", [("THE PRESS", 150, W), ("SMASHES 1 → 2", 120, A)], "TILL THE TANK BREAKS")
else:
    make(f"{src}/s_33.png", f"{dst}/thumb-1.jpg", [("EVERY SWING", 140, W), ("SPLITS A BALL", 116, A)], "1 BALL → 1,212")
    make(f"{src}/s_52.png", f"{dst}/thumb-2.jpg", [("UNTIL IT", 150, W), ("OVERFLOWS", 150, A)], "AT 945 BALLS")
    make(f"{src}/s_18.png", f"{dst}/thumb-3.jpg", [("THE BELL", 150, W), ("MAKES 2", 160, A)], "EVERY HIT SPLITS A BALL")
