# Napier Deltic thumbnail 4: the real locomotive (photo, credited) + its name highlighted + the film's engine below
import sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
S, OUT = sys.argv[1], sys.argv[2]
F = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"; FB = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
can = Image.new("RGB", (1080, 1920), (6, 6, 9))
car = Image.open(f"{S}/car.jpg").convert("RGB"); h = max(800, -(-1080 * car.height // car.width)); w = int(car.width * h / car.height); car = car.resize((w, h), Image.LANCZOS)
x0 = (w - 1080) // 2; car = ImageEnhance.Contrast(car.crop((x0, 0, x0 + 1080, h))).enhance(1.08); can.paste(car.crop((0, 0, 1080, min(h, 820))), (0, 20))
eng = Image.open(f"{S}/mgth/t1.png").convert("RGB").crop((0, 380, 1080, 1300)); eng = ImageEnhance.Contrast(eng).enhance(1.08); can.paste(eng, (0, 1000))
can = can.convert("RGBA"); ov = Image.new("RGBA", can.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
for i in range(260): a = int(255 * (i / 260) ** 1.3); d.line([(0, 580 + i), (1080, 580 + i)], fill=(6, 6, 9, a))      # photo fades down
for i in range(260): a = int(255 * (1 - i / 260) ** 1.3); d.line([(0, 1000 + i), (1080, 1000 + i)], fill=(6, 6, 9, a))  # engine fades up
d.rectangle([0, 840, 1080, 1000], fill=(6, 6, 9, 255))
can = Image.alpha_composite(can, ov); d = ImageDraw.Draw(can)
def ctext(txt, y, size, fill, font=F, box=None):
    f = ImageFont.truetype(font, size)
    while d.textlength(txt, font=f) > (960 if box else 1010): size -= 4; f = ImageFont.truetype(font, size)
    w = d.textlength(txt, font=f); x = (1080 - w) / 2
    if box: bb = d.textbbox((x, y), txt, font=f); d.rounded_rectangle([bb[0] - 34, bb[1] - 26, bb[2] + 34, bb[3] + 26], 22, fill=box)
    else: d.text((x + 5, y + 7), txt, font=f, fill=(0, 0, 0, 200))
    d.text((x, y), txt, font=f, fill=fill, stroke_width=0 if box else 4, stroke_fill=(0, 0, 0)); return size
ctext("NAPIER DELTIC", 770, 150, (14, 12, 10), box=(255, 179, 71))                 # the name, highlighted
ctext("BRITISH RAIL CLASS 55  ·  1961", 975, 64, (255, 255, 255))
ctext("HEAR ALL 36 PISTONS", 1690, 110, (255, 255, 255))
f = ImageFont.truetype(FB, 40); t = "18 CYLINDERS · 3 CRANKSHAFTS"; w = d.textlength(t, font=f); x = (1080 - w) / 2; y = 1820
d.rounded_rectangle([x - 30, y - 14, x + w + 30, y + 60], 37, fill=(255, 179, 71)); d.text((x, y - 2), t, font=f, fill=(12, 12, 14))
can.convert("RGB").save(OUT, quality=90); print(OUT)
