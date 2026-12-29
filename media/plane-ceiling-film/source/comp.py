# Draws the overlays onto rendered frames: captions from the voice (vo/words.json + vo/lines.json, house style: Archivo 800,
# white, black stroke, 1-3 words per chunk at y~1190) and the labels / bars / arrows / lines that tb.py projected for
# each frame (build/ov/<frame>.json, coordinates in a 1080x1920 portrait or 1920x1080 landscape frame, z = depth). Drawn at 2x and scaled down (smooth edges).
#   python3 comp.py <frames dir> <ov dir> <out dir> <first> <last+1> [fps]    -> <out>/<frame>.png
#   python3 comp.py --still <png> <json> <out.png>
import json, math, os, re, sys
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
F800 = os.path.join(HERE, "fonts", "archivo_800.ttf"); F75 = os.path.join(HERE, "fonts", "archivo_800_75.ttf")
LINES = json.load(open(os.path.join(HERE, "vo", "lines.json")))["lines"]; WORDS = json.load(open(os.path.join(HERE, "vo", "words.json")))

def chunks():
    """1-3 word caption chunks, broken at punctuation, each shown from its first word to the next chunk (or its end + 0.25 s)."""
    out = []
    for ln in LINES:
        ws = [(w, ln["at"] + a, ln["at"] + b) for (w, a, b) in WORDS[ln["key"]]]
        cur = []
        for i, w in enumerate(ws):
            cur.append(w)
            if len(cur) == 3 or re.search(r"[,.?!;:]$", w[0]) or (len(cur) == 2 and i + 1 < len(ws) and len(ws[i + 1][0]) > 8):
                out.append(cur); cur = []
        if cur: out.append(cur)
    res = []
    for i, c in enumerate(out):
        t0 = c[0][1]; t1 = c[-1][2] + 0.25
        if i + 1 < len(out): t1 = min(max(t1, c[-1][2]), out[i + 1][0][1]) if out[i + 1][0][1] - c[-1][2] < 0.6 else t1
        res.append((t0, t1, " ".join(w for (w, _, _) in c)))
    return res
NOCAP = set()   # its words are the end card itself
LINES = [l for l in LINES if l["key"] not in NOCAP]; CH = chunks()
def hexc(h, a=255): h = h.lstrip("#"); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

class Painter:
    def __init__(self, W, H):
        self.W, self.H = W, H; self.BW, self.BH = (1920, 1080) if W > H else (1080, 1920); self.k = 2 * W / self.BW   # frame px per base px, at 2x
        self.CY = 930 if W > H else 1400   # caption line (portrait: below the subject, above the apps' own buttons)
        self.img = Image.new("RGBA", (2 * W, 2 * H), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.img)
        self.fonts = {}; self.boxes = []
    def font(self, path, px):
        key = (path, int(px))
        if key not in self.fonts: self.fonts[key] = ImageFont.truetype(path, int(px))
        return self.fonts[key]
    def P(self, q): return (q[0] * self.k, q[1] * self.k)
    def on(self, q, m=30): return q[2] > 0 and m < q[0] < self.BW - m and m < q[1] < self.BH - m
    def line(self, a, b, col, w, dash=None, phase=0.0):
        if a[2] <= 0 or b[2] <= 0: return
        A, B = self.P(a), self.P(b); w = int(w * self.k)
        if not dash: self.d.line([A, B], fill=col, width=w); return
        L = math.dist(A, B); on_, off = dash[0] * self.k, dash[1] * self.k; s = -((phase * self.k) % (on_ + off))
        while s < L:
            s0, s1 = max(0, s), min(L, s + on_)
            if s1 > s0: self.d.line([(A[0] + (B[0] - A[0]) * s0 / L, A[1] + (B[1] - A[1]) * s0 / L), (A[0] + (B[0] - A[0]) * s1 / L, A[1] + (B[1] - A[1]) * s1 / L)], fill=col, width=w)
            s += on_ + off
    def head(self, a, b, col, size=34):
        A, B = self.P(a), self.P(b); ang = math.atan2(B[1] - A[1], B[0] - A[0]); s = size * self.k
        pts = [B, (B[0] - s * math.cos(ang - 0.45), B[1] - s * math.sin(ang - 0.45)), (B[0] - s * math.cos(ang + 0.45), B[1] - s * math.sin(ang + 0.45))]
        self.d.polygon(pts, fill=col)
    def tag(self, x, y, text, col, alpha, px=46, anchor="lb"):
        f = self.font(F800, px * self.k); bb = self.d.textbbox((0, 0), text, font=f); tw, th = bb[2] - bb[0], bb[3] - bb[1]
        pad = 18 * self.k; w, h = tw + 2 * pad, th + 2 * pad * 0.9
        X = x if anchor[0] == "l" else x - w; Y = y - h if anchor[1] == "b" else y
        X = min(max(X, 24 * self.k), self.img.width - w - 24 * self.k); Y = min(max(Y, 24 * self.k), self.img.height - h - 24 * self.k)
        for _ in range(8):   # keep clear of tags already placed: step down below any one it would overlap
            hit = [b_ for b_ in self.boxes if X < b_[2] and b_[0] < X + w and Y < b_[3] and b_[1] < Y + h]
            if not hit: break
            Y = max(b_[3] for b_ in hit) + 10 * self.k
        self.boxes.append((X, Y, X + w, Y + h))
        self.d.rounded_rectangle([X, Y, X + w, Y + h], radius=14 * self.k, fill=(12, 12, 14, int(200 * alpha)))
        self.d.rounded_rectangle([X, Y, X + 8 * self.k, Y + h], radius=4 * self.k, fill=col[:3] + (int(255 * alpha),))
        self.d.text((X + pad + 4 * self.k - bb[0], Y + pad * 0.9 - bb[1]), text, font=f, fill=(255, 255, 255, int(255 * alpha)))
        return X, Y, w, h
    def caption(self, text):
        f = self.font(F800, 70 * self.k); bb = self.d.textbbox((0, 0), text, font=f, stroke_width=int(4 * self.k))
        tw = bb[2] - bb[0]; x = (self.img.width - tw) / 2 - bb[0]; y = self.CY * self.k - (bb[3] - bb[1]) / 2 - bb[1]
        # a dark plate behind the words: white clouds would swallow them
        a, b = self.d.textbbox((x, y), text, font=f)[:2], self.d.textbbox((x, y), text, font=f)[2:]; self.d.rounded_rectangle((a[0] - 26 * self.k, (self.CY - 50) * self.k, b[0] + 26 * self.k, (self.CY + 50) * self.k), int(20 * self.k), fill=(8, 12, 24, 165))
        self.d.text((x, y), text, font=f, fill=(255, 255, 255, 255))
    def title(self, t, it):
        """A layer title (edit.json): clean heavy type with a soft shadow and a fade; `grad` = top and bottom colour, `glow` a halo."""
        al = fade(t, it["t0"], it["t1"], it.get("fade", 0.25)) if it["t0"] > 0 else min(1.0, (it["t1"] - t) / 0.12); u = min(1.0, (t - it["t0"]) / 0.5); s = 1 + 0.06 * (1 - u) ** 3; px = fitpx(self, it["text"], it["px"]) * s; f = self.font(F800, px * self.k)
        from PIL import ImageFilter
        bb = self.d.textbbox((0, 0), it["text"], font=f); w, h = bb[2] - bb[0], bb[3] - bb[1]; pad = int(70 * self.k); o = (pad - bb[0], pad - bb[1]); L = Image.new("L", (w + 2 * pad, h + 2 * pad), 0); ImageDraw.Draw(L).text(o, it["text"], font=f, fill=255); G = Image.new("RGBA", (1, L.height)); c0, c1 = (hexc(c) for c in it.get("grad", ["#ffffff", "#ffffff"]))
        for y in range(L.height): q = min(1, max(0, (y - pad) / max(1, h))); G.putpixel((0, y), tuple(int(a + (b - a) * q) for a, b in zip(c0[:3], c1[:3])) + (255,))
        R_ = Image.new("RGBA", L.size, (0, 0, 0, 0)); sh = L.filter(ImageFilter.MaxFilter(2 * int(3 * self.k) + 1)).filter(ImageFilter.GaussianBlur(9 * self.k)).point(lambda v: min(255, int(v * 1.5))); R_.paste((0, 0, 0, 255), (0, int(5 * self.k)), sh); T_ = G.resize(L.size); T_.putalpha(L); R_.alpha_composite(T_)
        R_.putalpha(R_.getchannel("A").point(lambda v: int(v * max(0.0, al)))); self.img.alpha_composite(R_, (max(0, int(it.get("x", self.BW / 2) * self.k - R_.width / 2)), max(0, int(it["y"] * self.k - R_.height / 2)))); self.d = ImageDraw.Draw(self.img)
    def out(self): return self.img.resize((self.W, self.H), Image.LANCZOS)

def fitpx(p, text, px, margin=70):
    """The largest size <= px at which text fits the frame's width (less a margin each side)."""
    while px > 20:
        bb = p.d.textbbox((0, 0), text, font=p.font(F800, px * p.k), stroke_width=int(5 * p.k))
        if bb[2] - bb[0] <= (p.BW - 2 * margin) * p.k: break
        px -= 2
    return px
# ---------------------------------------------------------------- this film's graphics
SG = os.path.join(HERE, "tfonts", "SpaceGrotesk.ttf")
def smooth(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)
def fade(t, t0, t1, f=0.16): return max(0.0, min(1.0, (t - t0) / f if t0 > 0.01 else 1.0, (t1 - t) / f))
PICTURE = ("fill", "bloom", "pov")   # overlay kinds that belong to the picture; all the rest is laid on later by kit/edit.py
def sg(p, px, w=700):
    key = ("sg", int(px), w)
    if key not in p.fonts: f = ImageFont.truetype(SG, int(px)); f.set_variation_by_axes([w]); p.fonts[key] = f
    return p.fonts[key]
def soft(p, box, al, grow=60, dark=205):
    """A soft dark pool behind words, so they read on any picture."""
    from PIL import ImageFilter
    k = p.k; x0, y0, x1, y1 = box; g = grow * k; W, H = int(x1 - x0 + 4 * g), int(y1 - y0 + 4 * g); q = 8; m = Image.new("L", (W // q, H // q), 0); ImageDraw.Draw(m).rounded_rectangle([1.5 * g / q, 1.5 * g / q, (W - 1.5 * g) / q, (H - 1.5 * g) / q], int(g / q), fill=int(dark * al))
    m = m.filter(ImageFilter.GaussianBlur(g * 0.7 / q)).resize((W, H), Image.BILINEAR); L_ = Image.new("RGBA", (W, H), (4, 4, 8, 255)); L_.putalpha(m); X, Y = int(x0 - 2 * g), int(y0 - 2 * g); cx, cy = max(0, -X), max(0, -Y)
    L_ = L_.crop((cx, cy, min(W, p.img.width - X), min(H, p.img.height - Y))); p.img.alpha_composite(L_, (max(0, X), max(0, Y))); p.d = ImageDraw.Draw(p.img)
def bigword(p, it, t, al):
    """The film's big words: Space Grotesk, a quick pop, a soft dark pool behind."""
    k = p.k; u = min(1.0, (t - it["t0"]) / 0.28) if it["t0"] > 0.01 else 1.0; s = 1 + 0.16 * (1 - u) ** 3; px = it["px"]; txt = it["text"]
    while px > 24 and p.d.textlength(txt, font=sg(p, px * k)) > (p.BW - 120) * k: px -= 2
    f = sg(p, px * k * s); x = it.get("x", p.BW / 2) * k; y = it["y"] * k; bb = p.d.textbbox((0, 0), txt, font=f); w, h = bb[2] - bb[0], bb[3] - bb[1]; X, Y = x - w / 2 - bb[0], y - (s - 1) * h / 2 - bb[1]; sub = it.get("sub"); H2 = 0
    if sub:
        q = 42
        while q > 20 and p.d.textlength(sub, font=sg(p, q * k, 600)) > (p.BW - 100) * k: q -= 1
        fs = sg(p, q * k, 600); ws = p.d.textlength(sub, font=fs); H2 = 80 * k; w = max(w, ws)
    soft(p, (x - w / 2, y, x + w / 2, y + h + H2), al); col = hexc(it.get("color", "#ffffff"), int(255 * al)); p.d.text((X, Y), txt, font=f, fill=col)
    if sub: p.d.text((x - ws / 2, y + h + 26 * k), sub, font=fs, fill=(255, 255, 255, int(235 * al)))
def draw(t, items, W, H, captions=True):
    p = Painter(W, H); k = p.k; cap = next((text for (t0, t1, text) in CH if t0 <= t < t1), None) if captions else None
    for it in sorted(items, key=lambda i: {"fill": 0, "rewind": 1}.get(i["k"], 2)):
        q = it["k"]
        if q == "title": p.title(t, it); continue
        if q == "pov": continue   # a look laid on the picture itself (inspection), nothing to draw
        al = fade(t, it["t0"], it["t1"])
        if al <= 0: continue
        if q == "fill": p.d.rectangle([0, 0, p.img.width, p.img.height], fill=tuple(it["rgb"]) + (int(255 * it["alpha"]),))
        elif q == "counter": bigword(p, it, t, al)
        elif q == "rewind":   # the tape runs backwards: scan lines, two torn bands, the sign
            for y in range(0, p.img.height, int(8 * k)): p.d.rectangle([0, y, p.img.width, y + int(2.4 * k)], fill=(0, 0, 0, 70))
            for i in range(2): y = ((t * (1.3 + 0.5 * i) + 0.45 * i) % 1.2 - 0.1) * p.img.height; p.d.rectangle([0, y, p.img.width, y + 34 * k], fill=(255, 255, 255, 46)); p.d.rectangle([0, y + 34 * k, p.img.width, y + 40 * k], fill=(255, 120, 40, 90))
            cx, cy, r = p.BW / 2 * k, (150 if W > H else 330) * k, 46 * k; soft(p, (cx - 330 * k, cy - r, cx + 330 * k, cy + r), 1.0)
            for j in (0, 1): X = cx - 300 * k + j * 62 * k; p.d.polygon([(X, cy), (X + 58 * k, cy - r), (X + 58 * k, cy + r)], fill=(255, 138, 61, 255))
            p.d.text((cx - 130 * k, cy), "REWIND", font=sg(p, 104 * k), fill=(255, 255, 255, 255), anchor="lm")
        elif q == "label":   # a name on the picture: a dot on the thing, a thin line, the word at its end
            P2 = it["p2"]
            if P2[2] > 0 and 0 < P2[0] < p.BW and 0 < P2[1] < p.BH:
                u = smooth((t - it["t0"]) / 0.45); X, Y = P2[0] * k, P2[1] * k; dx, dy = it.get("dx", 90) * k, it.get("dy", -90) * k; f = sg(p, 38 * k, 600); w = p.d.textlength(it["text"], font=f); s_ = 1 if dx >= 0 else -1; ex, ey = X + dx * u, Y + dy * u; hx = ex + s_ * (w + 14 * k) * u; tx = (ex if s_ > 0 else ex - w) + s_ * 6 * k
                soft(p, (tx, ey - 46 * k, tx + w, ey), al * u, 22, 170)
                for g, c_ in ((6, (0, 0, 0, int(120 * al))), (3, (255, 255, 255, int(235 * al)))): p.d.line([(X, Y), (ex, ey), (hx, ey)], fill=c_, width=int(g * k), joint="curve")
                p.d.ellipse([X - 8 * k, Y - 8 * k, X + 8 * k, Y + 8 * k], fill=(255, 255, 255, int(255 * al))); p.d.text((tx, ey - 10 * k), it["text"], font=f, fill=(255, 255, 255, int(255 * al * u)), anchor="ls")
        elif q == "note":   # a quiet line in a corner: what the picture is (tag), or whose photograph it is (credit)
            tag = it.get("at", "tl") == "tl"; f = sg(p, (27 if tag else 21) * k, 600 if tag else 500); w = p.d.textlength(it["text"], font=f); x, y = 56 * k, (62 if tag else 1040) * k; soft(p, (x, y - 14 * k, x + w + (30 * k if tag else 0), y + 14 * k), al, 20, 150)
            if tag: p.d.ellipse([x, y - 7 * k, x + 14 * k, y + 7 * k], fill=hexc(it.get("color", "#ffffff"), int(255 * al))); x += 28 * k
            p.d.text((x, y), it["text"], font=f, fill=(255, 255, 255, int((235 if tag else 200) * al)), anchor="lm")
        elif q == "year":   # a big quiet number, low on the left
            f = sg(p, it.get("px", 120) * k, 600); y = it.get("y", 780) * k; w = p.d.textlength(it["text"], font=f); fs = sg(p, 34 * k, 500); soft(p, (90 * k, y - 100 * k, 90 * k + w, y + 60 * k), al, 40, 150); p.d.text((90 * k, y), it["text"], font=f, fill=(255, 255, 255, int(245 * al)), anchor="ls")
            if it.get("sub"): p.d.text((96 * k, y + 46 * k), it["sub"], font=fs, fill=(255, 255, 255, int(220 * al)), anchor="ls")
        elif q == "ring":   # a hand-drawn circle round the thing we talk about
            P2 = it["p2"]; u = smooth((t - it["t0"]) / 0.45); a, b = it["r"] * k, it["r"] * 0.36 * k; X, Y = P2[0] * k, P2[1] * k; pts = [(X + a * (1 + 0.05 * i / 60) * math.cos(-2.4 + i / 60 * 6.6), Y + b * (1 + 0.09 * i / 60) * math.sin(-2.4 + i / 60 * 6.6)) for i in range(int(2 + 59 * u))]
            p.d.line(pts, fill=(255, 106, 42, int(255 * al)), width=int(11 * k), joint="curve")
        elif q == "alt":   # the height gauge: a slim scale on the left, the marker climbs toward the red line at 40,000 ft
            ft = it["ft"]; top = 45000 if ft <= 45000 else 75000; x = 96 * k; y0, y1 = 800 * k, 250 * k; Y = lambda f_: y0 + (y1 - y0) * f_ / top
            soft(p, (x - 30 * k, y1 - 20 * k, x + 300 * k, y0 + 20 * k), al, 40, 62); p.d.line([(x, y0), (x, y1)], fill=(255, 255, 255, int(150 * al)), width=int(4 * k))
            for f_ in range(0, top + 1, 5000): big = f_ % 10000 == 0; p.d.line([(x, Y(f_)), (x + (22 if big else 12) * k, Y(f_))], fill=(255, 255, 255, int((190 if big else 110) * al)), width=int(3 * k))
            hot = ft >= 39000; p.d.line([(x, y0), (x, Y(ft))], fill=(255, 255, 255, int(255 * al)), width=int(8 * k)); R_ = (255, 70, 55, int(255 * al)); yl = Y(40000); p.d.line([(x - 26 * k, yl), (x + 120 * k, yl)], fill=R_, width=int(7 * k))
            txt = f"{int(round(ft / 100.0)) * 100:,}"; f = sg(p, 68 * k, 700); y = Y(ft); w = p.d.textlength(txt, font=f); fs = sg(p, 26 * k, 600); X = x + 46 * k; clash = abs(y - yl) < 62 * k
            if not clash: p.d.text((x + 132 * k, yl), "40,000 ft", font=sg(p, 30 * k, 700), fill=R_, anchor="lm")
            soft(p, (X, y - 30 * k, X + w + 70 * k, y + 30 * k), al, 26, 170); p.d.polygon([(x + 8 * k, y), (x + 34 * k, y - 16 * k), (x + 34 * k, y + 16 * k)], fill=(255, 255, 255, int(255 * al))); p.d.text((X, y), txt, font=f, fill=(255, 120, 100, int(255 * al)) if hot else (255, 255, 255, int(255 * al)), anchor="lm"); p.d.text((X + w + 12 * k, y + 21 * k), "feet", font=fs, fill=(255, 255, 255, int(225 * al)), anchor="ls")
        elif q == "count":   # the seconds you have left
            n = it["n"]; cx, cy, r = 1640 * k, 300 * k, 150 * k; hot = n <= 5; C_ = (255, 70, 55) if hot else (255, 255, 255); soft(p, (cx - r, cy - r, cx + r, cy + r), al, 40, 150)
            p.d.arc([cx - r, cy - r, cx + r, cy + r], 0, 360, fill=(255, 255, 255, int(70 * al)), width=int(14 * k)); p.d.arc([cx - r, cy - r, cx + r, cy + r], -90, -90 + 360 * n / 15, fill=C_ + (int(255 * al),), width=int(14 * k))
            p.d.text((cx, cy - 14 * k), str(n), font=sg(p, 150 * k, 700), fill=C_ + (int(255 * al),), anchor="mm"); p.d.text((cx, cy + 82 * k), "seconds", font=sg(p, 34 * k, 600), fill=(255, 255, 255, int(235 * al)), anchor="mm")
        elif q == "wtag":   # which wall is which
            P2 = it["p2"]
            if P2[2] > 0:
                f = sg(p, 58 * k, 700); w = p.d.textlength(it["text"], font=f); x = min(max(P2[0], w / 2 / k + 540), p.BW - w / 2 / k - 70) * k; y = min(max(P2[1], 130), 760) * k; u = smooth((t - it["t0"]) / 0.35)
                p.d.rounded_rectangle([x - w / 2 - 26 * k, y - 46 * k, x + w / 2 + 26 * k, y + 46 * k], radius=16 * k, fill=(8, 10, 16, int(205 * al * u))); p.d.rounded_rectangle([x - w / 2 - 26 * k, y + 40 * k, x + w / 2 + 26 * k, y + 48 * k], radius=4 * k, fill=hexc(it["color"], int(255 * al * u))); p.d.text((x, y - 4 * k), it["text"], font=f, fill=(255, 255, 255, int(255 * al * u)), anchor="mm")
        elif q == "check":   # one reason of the answer, ticked off
            y = it["y"] * k; x = it.get("x", 150) * k; f = sg(p, 48 * k, 700); u = smooth((t - it["t0"]) / 0.3); w = p.d.textlength(it["text"], font=f); x -= 40 * k * (1 - u); soft(p, (x, y - 40 * k, x + w + 110 * k, y + 40 * k), al, 34, 170); O = (255, 106, 42, int(255 * al))
            p.d.ellipse([x, y - 36 * k, x + 72 * k, y + 36 * k], fill=O); p.d.line([(x + 19 * k, y + 1 * k), (x + 32 * k, y + 15 * k), (x + 54 * k, y - 14 * k)], fill=(255, 255, 255, int(255 * al)), width=int(9 * k), joint="curve"); p.d.text((x + 98 * k, y), it["text"], font=f, fill=(255, 255, 255, int(255 * al)), anchor="lm")
        elif q == "tagline":
            y = (890 if W > H else 1290) * k; f = sg(p, (54 if W > H else 56) * k, 600)
            if p.d.textlength(it["text"], font=f) > (p.BW - 100) * k: f = sg(p, 50 * k, 600)
            p.d.text((p.BW / 2 * k, y), it["text"], font=f, fill=(255, 255, 255, int(255 * al)), anchor="mm")
    if cap: p.caption(cap)
    return p.out()
def bloom(im, s):
    """A soft glow around the brightest parts (glowing gates, electrons, tubes): blurred highlights added back on top."""
    from PIL import ImageChops, ImageFilter
    m = im.convert("L").point(lambda v: 0 if v < 170 else min(255, (v - 170) * 3))
    hi = Image.composite(im, Image.new("RGB", im.size), m); w, h = im.size; out = im
    for f, r, k in ((4, 3, 0.9), (10, 4, 0.7)):
        b = hi.resize((max(1, w // f), max(1, h // f)), Image.BILINEAR).filter(ImageFilter.GaussianBlur(r)).resize((w, h), Image.BILINEAR)
        out = ImageChops.add(out, b.point(lambda v: int(v * k * s)))
    return out
def inspection(im, amt, seed):
    """What a small inspection camera makes of a scene: a little soft, dark corners, sensor noise that lives in the shadows."""
    import numpy as np; from PIL import ImageFilter
    w, h = im.size; q = w / 1920; a = min(1.6, amt); x = np.asarray(im.filter(ImageFilter.GaussianBlur(0.75 * a * q)), np.float32); r = np.random.default_rng(seed); Y, X = np.mgrid[0:h, 0:w].astype(np.float32); d = np.hypot((X / w - 0.5) * 1.15, (Y / h - 0.5) * 0.85); x *= (1 - 0.95 * a * np.clip(d - 0.30, 0, 1) ** 1.35)[..., None]
    lum = x.mean(2, keepdims=True); x = lum + (x - lum) * (1 - 0.16 * a); big = lambda n, s: np.asarray(Image.fromarray(r.normal(0, 1, (int(h / s), int(w / s))).astype(np.float32)).resize((w, h), Image.BILINEAR)); amp = a * (2.2 + 5.2 * np.exp(-lum[..., 0] / 60)); g = big(0, 1.6 * q) * amp
    x[..., 0] += g + big(0, 5 * q) * amp * 0.34; x[..., 1] += g; x[..., 2] += g + big(0, 5 * q) * amp * 0.45; return Image.fromarray(np.clip(x + 1.5 * a, 0, 255).astype(np.uint8))
def comp_one(png, js, outp, clean=False):
    im = Image.open(png).convert("RGB"); d = json.load(open(js))
    bl = max([it.get("s", 0.0) for it in d["ov"] if it["k"] == "bloom"] + [0.0])
    if bl > 0: im = bloom(im, bl)
    pv = max([it.get("amt", 1.0) for it in d["ov"] if it["k"] == "pov"] + [0.0])
    if pv > 0: im = inspection(im, pv, int(d["t"] * 1000))
    ov = draw(d["t"], [it for it in d["ov"] if not clean or it["k"] in PICTURE], im.width, im.height, captions=not clean)
    im.paste(ov, (0, 0), ov); im.save(outp)
    return [it for it in d["ov"] if it["k"] not in PICTURE]
if __name__ == "__main__":
    if sys.argv[1] == "--still": comp_one(sys.argv[2], sys.argv[3], sys.argv[4])
    else:
        fr, ovd, od, a, b = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); os.makedirs(od, exist_ok=True)
        T = {f: comp_one(os.path.join(fr, f"{f:05d}.png"), os.path.join(ovd, f"{f:05d}.json"), os.path.join(od, f"{f:05d}.png"), clean=True) for f in range(a, b)}   # the wordless picture; the text layer goes to ov_<first>.json
        json.dump({f: v for f, v in T.items() if v}, open(os.path.join(od, f"ov_{a:05d}.json"), "w"))
