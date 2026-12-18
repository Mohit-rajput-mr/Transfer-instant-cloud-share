# The 3 thumbnails (1080x1920 JPG, no logo) from the clean renders of thumbs_render.py -> ../thumbnails/thumb-v1..3.jpg
import math, os
from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageOps
B = "build"; OUTD = os.path.join("..", "thumbnails"); os.makedirs(OUTD, exist_ok=True)
F = lambda px: ImageFont.truetype(os.path.join("fonts", "archivo_800.ttf"), px)
YEL, WHT, CYA = (255, 211, 77), (255, 255, 255), (94, 200, 255)
def pop(im, b=1.12, c=1.15, s=1.12): return ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(b)).enhance(c)).enhance(s)
def load(name): return pop(Image.open(os.path.join(B, f"thumb_{name}.png")).convert("RGB").resize((1080, 1920), Image.LANCZOS))
def words(d, lines, y):
    """lines: [(text, colour, px)], centred, white/accent with a thick black edge."""
    for txt, col, px in lines:
        f = F(px); bb = d.textbbox((0, 0), txt, font=f, stroke_width=14)
        while bb[2] - bb[0] > 1020: px -= 6; f = F(px); bb = d.textbbox((0, 0), txt, font=f, stroke_width=14)
        d.text(((1080 - (bb[2] - bb[0])) / 2 - bb[0], y - bb[1]), txt, font=f, fill=col, stroke_width=14, stroke_fill=(0, 0, 0)); y += (bb[3] - bb[1]) + 22
    return y
def arrow(d, a, b, col=YEL, w=34):
    ang = math.atan2(b[1] - a[1], b[0] - a[0]); hl = w * 2.4
    e = (b[0] - math.cos(ang) * hl * 0.8, b[1] - math.sin(ang) * hl * 0.8)
    head = [b, (b[0] - hl * math.cos(ang - 0.5), b[1] - hl * math.sin(ang - 0.5)), (b[0] - hl * math.cos(ang + 0.5), b[1] - hl * math.sin(ang + 0.5))]
    d.line([a, e], fill=(0, 0, 0), width=w + 16); d.polygon(head, fill=(0, 0, 0), outline=(0, 0, 0), width=14)
    d.line([a, e], fill=col, width=w); d.polygon(head, fill=col)
def shade(im, top=True, h=760):
    g = Image.linear_gradient("L").resize((1080, h)); g = g if not top else ImageOps.flip(g)
    m = Image.new("L", im.size, 0); m.paste(g.point(lambda v: int(v * 0.72)), (0, 0 if top else 1920 - h))
    im.paste(Image.new("RGB", im.size, (0, 0, 0)), (0, 0), m)

def main():
    # v1 (question with a person): his phone, the live game - "WHY DOES MY PHONE NEED INTERNET?"
    im = load("phone"); shade(im); d = ImageDraw.Draw(im)
    words(d, [("WHY DOES MY", WHT, 132), ("PHONE NEED", WHT, 132), ("INTERNET?", YEL, 150)], 90)
    arrow(d, (930, 560), (760, 900))
    im.save(os.path.join(OUTD, "thumb-v1.jpg"), quality=92)

    # v2 (reveal): the internet is a cable under the ocean - the cut end, glass threads glowing, in a zoom bubble
    im = load("seafloor"); shade(im); d = ImageDraw.Draw(im)
    words(d, [("THE INTERNET IS", WHT, 116), ("UNDER THE", WHT, 128), ("OCEAN!", YEL, 170)], 80)
    bub = pop(Image.open(os.path.join(B, "thumb_cable.png")).convert("RGB")).resize((700, 700), Image.LANCZOS)
    mask = Image.new("L", (700, 700), 0); ImageDraw.Draw(mask).ellipse([0, 0, 699, 699], fill=255)
    cx, cy = 560, 1290; im.paste(bub, (cx - 350, cy - 350), mask)
    d.ellipse([cx - 356, cy - 356, cx + 356, cy + 356], outline=(0, 0, 0), width=22); d.ellipse([cx - 350, cy - 350, cx + 350, cy + 350], outline=YEL, width=12)
    im.save(os.path.join(OUTD, "thumb-v2.jpg"), quality=92)

    # v3 (before -> after): a whole video through a hair? - the glass thread, light flashes = 1s and 0s
    im = load("fibre"); shade(im, h=820); d = ImageDraw.Draw(im)
    words(d, [("A WHOLE VIDEO", WHT, 124), ("THROUGH A", WHT, 124), ("HAIR?!", YEL, 176)], 80)
    arrow(d, (160, 700), (430, 980), CYA)
    im.save(os.path.join(OUTD, "thumb-v3.jpg"), quality=92)
    print("thumbnails done")
if __name__ == "__main__": main()
