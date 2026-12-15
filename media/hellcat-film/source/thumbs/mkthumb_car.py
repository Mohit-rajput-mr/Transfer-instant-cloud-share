# thumbnail 4: the real car (photo, credited) + its name highlighted + the film's engine below
import sys
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
S, OUT = sys.argv[1], sys.argv[2]
F = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"; FB = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
can = Image.new("RGB", (1080, 1920), (6, 6, 9))
car = Image.open(f"{S}/dl_car/car1600.jpg").convert("RGB"); h = 800; w = int(car.width * h / car.height); car = car.resize((w, h), Image.LANCZOS)
x0 = (w - 1080) // 2 + 20; car = ImageEnhance.Contrast(car.crop((x0, 0, x0 + 1080, h))).enhance(1.08); can.paste(car, (0, 40))
eng = Image.open(f"{S}/v5th/t1.png").convert("RGB").crop((0, 380, 1080, 1300)); eng = ImageEnhance.Contrast(eng).enhance(1.08); can.paste(eng, (0, 1000))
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
ctext("LAMBORGHINI", 770, 150, (14, 12, 10), box=(255, 179, 71))                 # the name, highlighted
ctext("AVENTADOR SVJ  ·  V12", 975, 74, (255, 255, 255))
ctext("850 BANGS A SECOND", 1690, 104, (255, 255, 255))
f = ImageFont.truetype(FB, 40); t = "SEE EVERY ONE"; w = d.textlength(t, font=f); x = (1080 - w) / 2; y = 1820
d.rounded_rectangle([x - 30, y - 14, x + w + 30, y + 60], 37, fill=(255, 179, 71)); d.text((x, y - 2), t, font=f, fill=(12, 12, 14))
f = ImageFont.truetype(FB, 22); d.text((24, 8), "Photo: MrWalkr · CC BY-SA 4.0 · Wikimedia Commons", font=f, fill=(200, 200, 205))
can.convert("RGB").save(OUT, quality=90); print(OUT)
