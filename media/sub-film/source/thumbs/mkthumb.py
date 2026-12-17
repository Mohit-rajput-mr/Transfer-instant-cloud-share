# Submarine thumbnails (FILM_PROMPT §6): clean hero renders (thumbdbg/thumb.html: no subtitles, no HUD) + 3-6 big words + one pill + one pointer
#   python3 thumbs/mkthumb.py <dir with a.png b.png c.png d.png> <out dir>
# hero stills (PAGE=thumb.html RS=1, DBG="cam=px,py,pz,tx,ty,tz,fov" in the sub frame): a fr(s6,.6) 100,48,28,-4,-4,0,34 · b fr(s2,.7) 110,-14,36,-4,-1,0,36 · c fr(s21,.9) 29.7,2.7,-0.3,26.8,2.2,-2.0,40 · d T.pass 80,-95,60,-5,5,-4,50
import sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
F = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"; FB = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
W, A, B = (255, 255, 255), (255, 210, 58), (95, 208, 255)
def make(src, out, lines, pill, top=False, ring=None, arrow=None, bright=1.12):
    im = Image.open(src).convert("RGB").resize((1080, 1920)); im = ImageEnhance.Brightness(ImageEnhance.Contrast(im).enhance(1.1)).enhance(bright)
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov); Hb = 720; y0 = 0 if top else 1920 - Hb
    for i in range(Hb):
        a = int(230 * (1 - i / Hb) ** 1.1) if top else int(230 * (i / Hb) ** 1.1); d.line([(0, y0 + i), (1080, y0 + i)], fill=(3, 8, 14, a))
    im = Image.alpha_composite(im.convert("RGBA"), ov); d = ImageDraw.Draw(im)
    if ring: x, y, r = ring; d.ellipse([x - r, y - r, x + r, y + r], outline=A + (255,), width=12)
    if arrow: (x0, y0_, x1, y1) = arrow; d.line([x0, y0_, x1, y1], fill=A + (255,), width=16); import math; an = math.atan2(y1 - y0_, x1 - x0); d.polygon([(x1 + 46 * math.cos(an), y1 + 46 * math.sin(an)), (x1 + 34 * math.cos(an + 2.2), y1 + 34 * math.sin(an + 2.2)), (x1 + 34 * math.cos(an - 2.2), y1 + 34 * math.sin(an - 2.2))], fill=A + (255,))
    tot = sum(s for _, s, _ in lines) + 26 * (len(lines) - 1) + 120; y = 150 if top else 1920 - 150 - tot
    for txt, size, col in lines:
        f = ImageFont.truetype(F, size)
        while d.textlength(txt, font=f) > 1000: size -= 4; f = ImageFont.truetype(F, size)
        w = d.textlength(txt, font=f); x = (1080 - w) / 2
        d.text((x + 6, y + 8), txt, font=f, fill=(0, 0, 0, 200)); d.text((x, y), txt, font=f, fill=col, stroke_width=5, stroke_fill=(0, 0, 0)); y += size + 26
    f = ImageFont.truetype(FB, 40); w = d.textlength(pill, font=f); x = (1080 - w) / 2; y += 30
    d.rounded_rectangle([x - 30, y - 14, x + w + 30, y + 60], 37, fill=B); d.text((x, y - 2), pill, font=f, fill=(6, 14, 22))
    im.convert("RGB").save(out, quality=90); print(out)
S, O = sys.argv[1], sys.argv[2]
make(f"{S}/a.png", f"{O}/thumb-1.jpg", [("WHY ISN'T IT", 130, W), ("CRUSHED?", 200, A)], "300 m DOWN · 307 TONNES PER m²", top=True)
make(f"{S}/b.png", f"{O}/thumb-2.jpg", [("HOW IT SINKS", 140, W), ("ON PURPOSE", 150, A)], "AIR OUT · SEA IN")
make(f"{S}/c.png", f"{O}/thumb-3.jpg", [("HOW IT SEES", 140, W), ("IN THE DARK", 150, A)], "IT LISTENS")
make(f"{S}/d.png", f"{O}/thumb-4.jpg", [("THE WARSHIP", 140, W), ("HEARS NOTHING", 130, A)], "A SUBMARINE RIGHT BELOW", top=True)
