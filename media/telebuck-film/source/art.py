# Every drawn surface of the film (PIL): chat, notepad, spreadsheet, whiteboard, sticky notes, case photos, monitors.
# Nothing here copies a real app's look; the ForgeOS screens are real captures of Telebuck's own live demo (caps/).
import os, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R = os.path.dirname(os.path.abspath(__file__))
def F(n, px, w=None):
    f = ImageFont.truetype(os.path.join(R, "tfonts", n + ".ttf"), int(px))
    if w:
        try: f.set_variation_by_axes([w] if n != "Inter" else [14, w])
        except Exception: pass
    return f
OR = (255, 106, 0); INK = (28, 34, 52)
MSG = "Hi! We need 24 tons of I-beams on site by Friday. Can you do it?"
def wrap(d, s, f, w):
    out, cur = [], ""
    for x in s.split():
        if d.textlength((cur + " " + x).strip(), font=f) > w: out.append(cur); cur = x
        else: cur = (cur + " " + x).strip()
    return out + [cur]
def bubble(d, x0, y, s, f, mine, w, col=None, tcol=None, pad=26, lh=1.28):
    L = wrap(d, s, f, w); h = int(len(L) * f.size * lh + pad * 1.5); ww = int(max(d.textlength(q, font=f) for q in L) + pad * 2)
    x = 720 - 30 - ww if mine else x0
    d.rounded_rectangle((x, y, x + ww, y + h), 30, fill=col or ((32, 92, 200) if mine else (44, 48, 58)))
    for i, q in enumerate(L): d.text((x + pad, y + pad * 0.7 + i * f.size * lh), q, font=f, fill=tcol or (245, 246, 250))
    return y + h + 14
CHAT = ["Morning! Invoice for last week?", "Sent, check your mail", "The gate code changed again", "Who has the van keys?", "Lunch order: 6 wraps", "Meeting moved to 3", "Truck 2 needs diesel", "Photo of the invoice", "ok", "Call me when free", "Is the crane free at 2?",
        "Yes until 4", "New price list attached", "Which one is the latest?", "The one from yesterday", "Not that one", "Happy birthday Sam!", "Printer is down again", "Fixed", "Not fixed"]
def chat(state=0, typed=1.0, scroll=0.0, hot=True):
    """Phone 720x1480: state 0 = only the order; scroll 0..1 = newer messages pushing it up and out of sight."""
    im = Image.new("RGB", (720, 1480), (16, 18, 24)); d = ImageDraw.Draw(im); f = F("Inter", 40, 460); rn = random.Random(4)
    n = int(round(scroll * 40)); msgs = [("o", MSG)] + [("m" if rn.random() < 0.4 else "t", CHAT[i % len(CHAT)]) for i in range(n)]
    f2 = F("Inter", 34, 450); lay = Image.new("RGB", (720, 9000), (16, 18, 24)); ld = ImageDraw.Draw(lay); y = 40
    for k, s in msgs:
        if k == "o": y = bubble(ld, 30, y, s, F("Inter", 50, 560), False, 560, col=OR if hot else (44, 48, 58)) + 6
        else: y = bubble(ld, 30, y, s, f2, k == "m", 480)
    top = max(0, y - 1090); im.paste(lay.crop((0, top, 720, top + 1100)), (0, 210)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 720, 205), fill=(26, 29, 38)); d.text((40, 24), "9:02", font=F("Inter", 34, 650), fill=(235, 235, 240)); d.rounded_rectangle((620, 30, 676, 56), 8, outline=(235, 235, 240), width=3); d.rectangle((626, 36, 660, 50), fill=(235, 235, 240))
    d.ellipse((36, 92, 126, 182), fill=(92, 72, 190)); d.text((81, 137), "MB", font=F("Inter", 36, 700), fill="white", anchor="mm"); d.text((150, 98), "Monarch Build", font=F("Inter", 42, 680), fill="white"); d.text((150, 148), "customer", font=F("Inter", 28, 450), fill=(150, 156, 170))
    d.rectangle((0, 1320, 720, 1480), fill=(26, 29, 38)); d.rounded_rectangle((34, 1346, 580, 1428), 40, fill=(44, 48, 58)); d.text((70, 1366), "Message", font=F("Inter", 34, 450), fill=(140, 146, 160)); d.ellipse((606, 1346, 688, 1428), fill=(32, 92, 200)); d.polygon([(634, 1366), (634, 1408), (668, 1387)], fill="white")
    return im
def paper(k=1.0, stain=False):
    """The order pad, 1000x1414 (A5): the first k of the handwriting."""
    im = Image.new("RGB", (1000, 1414), (246, 243, 232)); d = ImageDraw.Draw(im)
    for y in range(230, 1400, 74): d.line((40, y, 960, y), fill=(176, 196, 220), width=3)
    d.line((130, 0, 130, 1414), fill=(228, 140, 140), width=3)
    L = [("Order!!", 130, 130), ("Monarch", 118, 265), ("24 t  I-beams", 150, 400), ("by FRI ???", 140, 560)]; tot = sum(len(a[0]) for a in L); left = k * tot
    for s, px, y in L:
        q = s[:max(0, int(round(left)))]; left -= len(s); d.text((170, y - 40), q, font=F("Caveat", px, 700), fill=(24, 48, 130))
    if k >= 1: d.line((172, 545, 640, 538), fill=(24, 48, 130), width=7)
    if stain:
        s = Image.new("L", im.size, 0); q = ImageDraw.Draw(s); q.ellipse((430, 480, 900, 950), outline=150, width=26); q.ellipse((445, 496, 888, 936), outline=60, width=10); q.ellipse((452, 502, 880, 930), fill=26); s = s.filter(ImageFilter.GaussianBlur(3)); im.paste(Image.new("RGB", im.size, (120, 74, 34)), (0, 0), s)
    return im
COLS = ["Order", "Customer", "Item", "Tons", "Due", "Who", "Status"]
NAMES = ["Harbor Works", "Kruger Build", "Norline", "Initech Yard", "Bluth Homes", "Zenith Co", "Oakfield", "Stark Civil", "Monarch"]; ITEMS = ["Rebar 12", "Sheet 2mm", "Channel 100", "Angle 50", "Plate 10", "Pipe 4in", "Coil 6mm"]
def sheet(typed=0.0, w=1600, h=1000, cur=True, rows=17, red=False, title="orders_FINAL_final2 (Tom's copy)"):
    """A plain spreadsheet window on Tom's laptop; the last row takes the order, cell by cell."""
    im = Image.new("RGB", (w, h), (255, 255, 255)); d = ImageDraw.Draw(im); rn = random.Random(3); f = F("Inter", 27, 450); X = [70, 210, 480, 740, 880, 1060, 1220, w]
    d.rectangle((0, 0, w, 62), fill=(24, 92, 62)); d.text((24, 14), title, font=F("Inter", 30, 620), fill="white"); d.rectangle((0, 62, w, 110), fill=(238, 241, 240)); d.text((20, 70), "fx", font=F("Inter", 28, 500), fill=(120, 125, 125))
    d.rectangle((0, 110, w, 156), fill=(226, 230, 228)); rh = 49
    for i, c in enumerate(COLS): d.text((X[i] + 12, 116), c, font=F("Inter", 27, 680), fill=(50, 60, 56))
    new = ["1049", "Monarch", "I-beams", "24", "Friday", "Tom", "open"]; left = typed * 7
    for r in range(rows):
        y = 156 + r * rh; last = r == rows - 3
        row = [str(1032 + r), rn.choice(NAMES), rn.choice(ITEMS), str(rn.randrange(2, 90)), rn.choice(["Mon", "Tue", "Wed", "Fri", "?"]), rn.choice(["Tom", "Ana", "Ana?", "Raj"]), rn.choice(["done", "done", "open", "ask Ana"])]
        if last:
            d.rectangle((70, y, w, y + rh), fill=(255, 232, 210)); row = [c if left >= i + 1 else c[:int(max(0, left - i) * len(c))] for i, c in enumerate(new)]
        if r > rows - 3: row = [""] * 7
        d.text((12, y + 9), str(r + 212), font=F("Inter", 22, 450), fill=(130, 136, 134))
        for i, c in enumerate(row): d.text((X[i] + 12, y + 8), c, font=F("Inter", 27, 700 if last else 450), fill=(200, 72, 0) if last else (38, 44, 42))
        d.line((0, y, w, y), fill=(212, 217, 215), width=2)
    for x in X[:-1]: d.line((x, 110, x, 156 + rows * rh), fill=(212, 217, 215), width=2)
    if cur: r = rows - 3; i = min(6, int(left)); d.rectangle((X[i], 156 + r * rh, X[i + 1] - 2, 156 + (r + 1) * rh), outline=(24, 120, 76), width=5)
    return im
def board(k=0.0, old=1.0, wipe=0.0, text="BEAMS!!"):
    """Whiteboard 1600x1050: last week's list wiped off (old 1..0 by a sweep `wipe`), then the marker writes."""
    im = Image.new("RGB", (1600, 1050), (240, 243, 244)); f = F("PermanentMarker", 74)
    o = Image.new("RGBA", im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(o)
    for i, (s, c) in enumerate([("LAST WEEK", (190, 40, 40)), ("Harbor - rebar 12t  ok", (30, 60, 140)), ("Norline - sheet  Thu?", (30, 60, 140)), ("crane service TUE", (30, 110, 60)), ("bay 2 - ask Ana", (30, 60, 140))]): d.text((110, 70 + i * 150), s, font=f if i else F("PermanentMarker", 92), fill=(*c, 255))
    if wipe > 0:
        m = Image.new("L", im.size, 255); q = ImageDraw.Draw(m); n = 6; 
        for r in range(n):
            u = max(0, min(1, wipe * n - r)); y0 = r * 175
            q.rectangle((0, y0, 1600 * u, y0 + 176) if r % 2 == 0 else (1600 * (1 - u), y0, 1600, y0 + 176), fill=16)
        m = m.filter(ImageFilter.GaussianBlur(14)); a = o.split()[3]; from PIL import ImageChops; o.putalpha(ImageChops.multiply(a, m))
    if old > 0: im.paste(o, (0, 0), o)
    if k > 0:
        d = ImageDraw.Draw(im); g = F("PermanentMarker", 330); W = d.textlength(text, font=g); lay = Image.new("L", im.size, 0); ImageDraw.Draw(lay).text((800 - W / 2, 330), text, font=g, fill=255); c = Image.new("L", im.size, 0); ImageDraw.Draw(c).rectangle((0, 0, 800 - W / 2 + W * min(1, k) + (30 if k >= 1 else 0), 1050), fill=255)
        from PIL import ImageChops; im.paste(Image.new("RGB", im.size, (200, 34, 30)), (0, 0), ImageChops.multiply(lay, c))
    return im
def board_pen(k, text="BEAMS!!"):
    """Where the marker tip is (u, v in 0..1 from the top left) when the first k of the word is written."""
    d = ImageDraw.Draw(Image.new("L", (8, 8))); W = d.textlength(text, font=F("PermanentMarker", 330)); import math
    return (800 - W / 2 + W * min(1, k)) / 1600, (560 + 110 * math.sin(k * 7 * 6.283)) / 1050
def sticky(s, col=(255, 226, 92), px=118):
    im = Image.new("RGB", (512, 512), col); d = ImageDraw.Draw(im); f = F("Caveat", px, 700); L = wrap(d, s, f, 450); y = 256 - len(L) * px * 0.43
    for q in L: d.text((256, y), q, font=f, fill=INK, anchor="mt"); y += px * 0.84
    return im
def ticket(w=1024, h=640, dark=False):
    """The order itself: the glowing orange card we follow through the film."""
    im = Image.new("RGB", (w, h), OR); d = ImageDraw.Draw(im); c = (255, 255, 255)
    d.rounded_rectangle((26, 26, w - 26, h - 26), 34, outline=(255, 214, 170), width=8); d.text((74, 62), "ORDER", font=F("SpaceGrotesk", 64, 700), fill=(255, 226, 196))
    d.text((w / 2, h * 0.48), "24 TONS", font=F("SpaceGrotesk", 200, 700), fill=c, anchor="mm"); d.text((w / 2, h * 0.78), "I-BEAMS  ·  FRIDAY", font=F("SpaceGrotesk", 82, 700), fill=c, anchor="mm")
    return im
def rowstrip(i, n=11, w=2048, h=96, red=False):
    """One row of the giant sheet (a made-up case list: no names, only numbers)."""
    rn = random.Random(i); im = Image.new("RGB", (w, h), (252, 253, 252) if i % 2 else (238, 244, 240)); d = ImageDraw.Draw(im); X = [0, 150] + [150 + (w - 150) * k // (n - 2) for k in range(1, n - 1)]; f = F("JetBrainsMono", 40, 500)
    d.rectangle((0, 0, 150, h), fill=(214, 224, 219)); d.text((75, h / 2), str(65520 + i % 17), font=F("JetBrainsMono", 36, 600), fill=(90, 110, 100), anchor="mm")
    for a, b in zip(X[1:], X[2:]): d.text((a + 16, h / 2), rn.choice([f"{rn.randrange(10**5, 10**6)}", "POSITIVE", f"{rn.randrange(20, 31)} SEP", f"LAB {rn.randrange(1, 90)}", "TRACE", f"{rn.random():.3f}"]), font=f, fill=(176, 44, 30) if rn.random() < 0.18 else (46, 60, 54), anchor="lm")
    for x in X: d.line((x, 0, x, h), fill=(168, 186, 177), width=4)
    d.line((0, h - 2, w, h - 2), fill=(168, 186, 177), width=4); return im
def minisheet(bad):
    rn = random.Random(7 if bad else 5); im = Image.new("RGB", (256, 330), (255, 238, 234) if bad else (250, 252, 251)); d = ImageDraw.Draw(im); d.rectangle((0, 0, 256, 34), fill=(206, 48, 34) if bad else (30, 120, 78))
    for r in range(11):
        for c in range(4): d.rectangle((12 + c * 60, 50 + r * 25, 12 + c * 60 + rn.randrange(22, 50), 62 + r * 25), fill=(228, 150, 138) if bad else (176, 196, 186))
    if bad: d.rectangle((66, 142, 190, 220), fill=(206, 48, 34)); d.text((128, 181), "#REF!", font=F("JetBrainsMono", 36, 800), fill="white", anchor="mm")
    else: d.line((96, 184, 120, 210, 166, 152), fill=(30, 140, 86), width=12)
    return im
def cap(n): return Image.open(os.path.join(R, "caps", n + ".jpg")).convert("RGB")
