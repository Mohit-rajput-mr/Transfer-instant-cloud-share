# Draws the overlays onto rendered frames: captions from the voice (vo/words.json + vo/lines.json, house style: Archivo 800,
# white, black stroke, 1-3 words per chunk at y~1190) and the labels / bars / arrows / lines that trench.py projected for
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
CH = chunks()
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
        self.d.text((x, y), text, font=f, fill=(255, 255, 255, 255), stroke_width=int(4 * self.k), stroke_fill=(0, 0, 0, 255))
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
def warp(p, im, q):
    """Paste picture `im` onto the frame with its corners at q (tl, tr, br, bl; frame base px): the phone's screen."""
    import numpy as np
    Q = [p.P(c) for c in q]; x0, y0 = max(0, int(min(c[0] for c in Q)) - 2), max(0, int(min(c[1] for c in Q)) - 2); x1, y1 = min(p.img.width, int(max(c[0] for c in Q)) + 3), min(p.img.height, int(max(c[1] for c in Q)) + 3)
    if x1 <= x0 or y1 <= y0 or any(c[2] <= 0 for c in q): return
    M, v = [], []
    for (X, Y), (u, w) in zip(Q, ((0, 0), (im.width, 0), (im.width, im.height), (0, im.height))):
        X -= x0; Y -= y0; M += [[X, Y, 1, 0, 0, 0, -u * X, -u * Y], [0, 0, 0, X, Y, 1, -w * X, -w * Y]]; v += [u, w]
    c = np.linalg.solve(np.array(M, float), np.array(v, float)); w_ = math.dist(Q[0], Q[1])   # shrink first when the phone is small on screen (no shimmer)
    k = max(1.0, im.width / max(w_, 1))
    if k > 1.4: n = im.resize((max(2, int(im.width / k)), max(2, int(im.height / k))), Image.LANCZOS); fx, fy = n.width / im.width, n.height / im.height; c = c * np.array([fx] * 3 + [fy] * 3 + [1, 1]); im = n
    o = im.transform((x1 - x0, y1 - y0), Image.PERSPECTIVE, tuple(c), Image.BICUBIC); p.img.alpha_composite(o, (x0, y0)); p.d = ImageDraw.Draw(p.img)
ROUTE = None
def phone_ui(u):
    """The words and the route on the phone's map (720 x 1480, see-through where the rendered map shows)."""
    global ROUTE
    if ROUTE is None: ROUTE = json.load(open(os.path.join(HERE, "route.json")))
    k = 2; im = Image.new("RGBA", (720 * k, 1480 * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); F = lambda px, f=F800: ImageFont.truetype(f, int(px * k)); B = lambda *b: [q * k for q in b]
    R_ = u.get("route", 0); n = len(ROUTE); jam = u.get("jam", 0)
    if R_ > 0:
        m = max(2, int(n * R_)); pts = [(x * k, y * k) for x, y in ROUTE[:m]]
        for w, c in ((22, (20, 70, 170, 255)), (15, (52, 130, 255, 255))): d.line(pts, fill=c, width=w * k, joint="curve")
        if jam > 0: a = int(n * 0.45); d.line([(x * k, y * k) for x, y in ROUTE[a:max(a + 2, int(a + (n * 0.85 - a) * jam))]], fill=(235, 45, 40, 255), width=15 * k, joint="curve")
        x, y = ROUTE[0]; d.ellipse(B(x - 17, y - 17, x + 17, y + 17), fill=(255, 255, 255, 255), outline=(30, 40, 60, 255), width=6 * k)
        if R_ > 0.97: x, y = ROUTE[-1]; d.polygon(B(x, y, x - 24, y - 44, x + 24, y - 44), fill=(225, 40, 50, 255)); d.ellipse(B(x - 32, y - 88, x + 32, y - 24), fill=(225, 40, 50, 255)); d.ellipse(B(x - 12, y - 68, x + 12, y - 44), fill=(255, 255, 255, 255))
    ink = (24, 28, 38, 255); d.text((48 * k, 30 * k), "5:01", font=F(32), fill=ink)
    for j in range(4): d.rounded_rectangle(B(590 + j * 15, 62 - 8 * j - 6, 600 + j * 15, 64), 2 * k, fill=ink)
    d.rounded_rectangle(B(655, 38, 700, 62), 6 * k, outline=ink, width=3 * k); d.rectangle(B(660, 43, 688, 57), fill=ink)
    d.rounded_rectangle(B(30, 94, 696, 198), 52 * k, fill=(30, 40, 60, 45)); d.rounded_rectangle(B(28, 88, 692, 190), 51 * k, fill=(255, 255, 255, 255))
    x, y = 74, 132; d.ellipse(B(x - 16, y - 16, x + 14, y + 14), outline=(90, 100, 120, 255), width=6 * k); d.line(B(x + 10, y + 10, x + 24, y + 24), fill=(90, 100, 120, 255), width=7 * k)
    tx = u.get("typed", ""); f = F(46); d.text((122 * k, 110 * k), tx or "Where to?", font=f, fill=ink if tx else (140, 148, 165, 255))
    if u.get("caret") and (u["caret_t"] * 1.6) % 1 < 0.6: xx = 122 * k + d.textlength(tx, font=f) + 5 * k; d.rectangle([xx, 112 * k, xx + 4 * k, 164 * k], fill=(50, 120, 255, 255))
    if u.get("eta"):
        q = u.get("pop", 1); q = 1 - (1 - q) ** 3; dy = (1 - q) * 330; late = u.get("late"); d.rounded_rectangle(B(18, 1130 + dy, 702, 1530 + dy), 44 * k, fill=(30, 40, 60, 40)); d.rounded_rectangle(B(18, 1122 + dy, 702, 1530 + dy), 44 * k, fill=(255, 255, 255, 255))
        d.text((56 * k, (1146 + dy) * k), u["eta"], font=F(120), fill=(214, 40, 36, 255) if late else (18, 140, 66, 255)); d.text((58 * k, (1296 + dy) * k), u.get("dist", ""), font=F(44), fill=(90, 98, 115, 255))
        d.text((58 * k, (1354 + dy) * k), "slower than usual" if late else "fastest route", font=F(40, F75), fill=(90, 98, 115, 255)); d.rounded_rectangle(B(478, 1306 + dy, 664, 1408 + dy), 51 * k, fill=(36, 112, 245, 255)); d.text((571 * k, (1357 + dy) * k), "GO", font=F(54), fill=(255, 255, 255, 255), anchor="mm")
    d.rounded_rectangle(B(260, 1452, 460, 1462), 5 * k, fill=(30, 34, 44, 220))
    m = Image.new("L", im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, im.width - 1, im.height - 1], 90 * k, fill=255); im.putalpha(Image.composite(im.getchannel("A"), Image.new("L", im.size, 0), m)); return im
def icon(d, k, kind, cx, cy, s, al=255, col=(255, 255, 255)):
    """Simple road signs, drawn (s = half size, px)."""
    W_ = col + (al,); L_ = lambda *q, w=0.16: d.line([((cx + x * s), (cy + y * s)) for x, y in q], fill=W_, width=max(2, int(w * s)), joint="curve"); PG = lambda q, c=W_: d.polygon([(cx + x * s, cy + y * s) for x, y in q], fill=c); E = lambda x, y, r, c=W_: d.ellipse([cx + (x - r) * s, cy + (y - r) * s, cx + (x + r) * s, cy + (y + r) * s], fill=c)
    car = lambda ox, oy, z, c=W_: (PG([(ox - .62 * z, oy + .2 * z), (ox - .6 * z, oy - .08 * z), (ox - .32 * z, oy - .14 * z), (ox - .16 * z, oy - .4 * z), (ox + .28 * z, oy - .4 * z), (ox + .42 * z, oy - .12 * z), (ox + .62 * z, oy - .04 * z), (ox + .64 * z, oy + .2 * z)], c), E(ox - .34 * z, oy + .2 * z, .15 * z, c), E(ox + .34 * z, oy + .2 * z, .15 * z, c))
    if kind == "crash": car(-.36, .1, .72); car(.40, .1, .72); L_((-.0, -.62), (.02, -.32), w=.1); L_((-.3, -.52), (-.16, -.3), w=.1); L_((.32, -.52), (.18, -.3), w=.1)
    elif kind == "cone": PG([(-.1, -.62), (.1, -.62), (.38, .4), (-.38, .4)]); PG([(-.58, .4), (.58, .4), (.58, .56), (-.58, .56)]); d.line([(cx - .21 * s, cy - .1 * s), (cx + .21 * s, cy - .1 * s)], fill=(230, 60, 50, al), width=int(.17 * s))
    elif kind == "stalled": car(0, .12, 1.0); E(-.62, -.1, .1); E(.66, -.02, .1); L_((0, -.72), (0, -.46), w=.13)
    elif kind == "closed": L_((-.45, -.45), (.45, .45), w=.2); L_((-.45, .45), (.45, -.45), w=.2)
    elif kind == "highway": PG([(-.16, -.6), (-.02, -.6), (-.12, .6), (-.62, .6)]); PG([(.02, -.6), (.16, -.6), (.62, .6), (.12, .6)])
def sign(p, kind, cx, cy, r, al, good):
    """A round tile with a road sign, and a green tick or red cross under it."""
    k = p.k; d = p.d; A = int(255 * al); f = lambda px: p.font(F800, px * k); X, Y, R_ = cx * k, cy * k, r * k; tx = lambda s_, px, c, dy=0: d.text((X, Y + dy * k), s_, font=f(px), fill=c + (A,), anchor="mm")
    if kind == "highway": d.rounded_rectangle([X - R_, Y - R_, X + R_, Y + R_], 0.22 * R_, fill=(16, 110, 62, A), outline=(255, 255, 255, A), width=int(5 * k)); icon(d, k, "highway", X, Y, R_ * 0.95, A)
    elif kind == "stops": q = [(X + R_ * 1.06 * math.cos(math.radians(22.5 + 45 * i)), Y + R_ * 1.06 * math.sin(math.radians(22.5 + 45 * i))) for i in range(8)]; d.polygon(q, fill=(200, 28, 36, A), outline=(255, 255, 255, A), width=int(6 * k)); tx("STOP", r * 0.62, (255, 255, 255))
    elif kind == "gravel":
        q = [(X, Y - R_ * 1.15), (X + R_ * 1.15, Y), (X, Y + R_ * 1.15), (X - R_ * 1.15, Y)]; d.polygon(q, fill=(248, 190, 30, A), outline=(20, 20, 20, A), width=int(6 * k)); tx("GRAVEL", r * 0.40, (20, 20, 20), -0.12 * r); tx("ROAD", r * 0.40, (20, 20, 20), 0.3 * r)
    elif kind == "speed": d.rounded_rectangle([X - R_ * .82, Y - R_ * 1.05, X + R_ * .82, Y + R_ * 1.05], .14 * R_, fill=(255, 255, 255, A), outline=(20, 20, 20, A), width=int(6 * k)); tx("SPEED", r * .36, (20, 20, 20), -.66 * r); tx("LIMIT", r * .36, (20, 20, 20), -.3 * r); tx("35", r * .95, (20, 20, 20), .38 * r)
    elif kind == "toll": d.rounded_rectangle([X - R_ * 1.02, Y - R_ * .8, X + R_ * 1.02, Y + R_ * .8], .16 * R_, fill=(24, 84, 180, A), outline=(255, 255, 255, A), width=int(6 * k)); tx("TOLL", r * .62, (255, 255, 255), -.24 * r); tx("$", r * .62, (255, 224, 90), .36 * r)
    elif kind == "noentry": d.ellipse([X - R_, Y - R_, X + R_, Y + R_], fill=(200, 28, 36, A), outline=(255, 255, 255, A), width=int(6 * k)); d.rectangle([X - .68 * R_, Y - .18 * R_, X + .68 * R_, Y + .18 * R_], fill=(255, 255, 255, A))
    if good is not None:
        q = .3 * R_; bx, by = X + R_ * .82, Y + R_ * .82; d.ellipse([bx - q * 1.35, by - q * 1.35, bx + q * 1.35, by + q * 1.35], fill=((30, 175, 85, A) if good else (225, 45, 40, A)), outline=(255, 255, 255, A), width=int(4 * k)); w = int(.3 * q)
        if good: d.line([(bx - .6 * q, by), (bx - .12 * q, by + .5 * q), (bx + .65 * q, by - .5 * q)], fill=(255, 255, 255, A), width=w, joint="curve")
        else: d.line([(bx - .5 * q, by - .5 * q), (bx + .5 * q, by + .5 * q)], fill=(255, 255, 255, A), width=w); d.line([(bx - .5 * q, by + .5 * q), (bx + .5 * q, by - .5 * q)], fill=(255, 255, 255, A), width=w)
def smooth(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)
def graphics(p, it, t, al):
    k, d = p.k, p.d; A = int(255 * al); L = p.BW > p.BH; f = lambda px, q=F800: p.font(q, px * k)
    if it["k"] == "screen": warp(p, phone_ui({**it["ui"], "caret_t": t}), it["pts2"])
    elif it["k"] == "pin":
        q = it["p2"]
        if q[2] <= 0: return
        u = min(1, (t - it["t0"]) / 0.35); s = 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2; r = 62 * k * max(0.02, s); X, Y = p.P(q); cy = Y - 1.7 * r; c = hexc(it["color"], A)
        d.polygon([(X, Y), (X - .62 * r, cy + .78 * r), (X + .62 * r, cy + .78 * r)], fill=(255, 255, 255, A)); d.ellipse([X - r * 1.09, cy - r * 1.09, X + r * 1.09, cy + r * 1.09], fill=(255, 255, 255, A)); d.ellipse([X - r, cy - r, X + r, cy + r], fill=c); icon(d, k, it["icon"], X, cy, r * .78, A)
    elif it["k"] == "signs":
        n = len(it["items"]); r = 96 if L else 100; gap = 330 if L else 310; y = 270 if L else 470
        for i, (kd, good, t0) in enumerate(it["items"]):
            u = min(1, max(0, (t - t0) / 0.35))
            if u > 0: s = 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2; sign(p, kd, p.BW / 2 + (i - (n - 1) / 2) * gap, y, max(2, r * s), al, good)
    elif it["k"] == "chart":
        x0, y0, w, h = (130, 190, 760, 250) if L else (110, 330, 860, 330); X = lambda q: (x0 + (q - 5) / 16 * w) * k; Y = lambda v: (y0 + h - v / 75 * h) * k
        d.rounded_rectangle([(x0 - 60) * k, (y0 - 62) * k, (x0 + w + 40) * k, (y0 + h + 60) * k], 26 * k, fill=(10, 14, 24, int(190 * al)))
        for v in (20, 40, 60): d.line([(X(5), Y(v)), (X(21), Y(v))], fill=(255, 255, 255, int(45 * al)), width=int(2 * k)); d.text((X(5) - 10 * k, Y(v)), str(v), font=f(24, F75), fill=(200, 210, 225, A), anchor="rm")
        for q, s in ((6, "6 AM"), (9, "9"), (12, "NOON"), (15, "3"), (18, "6 PM"), (21, "9")): d.text((X(q), Y(0) + 26 * k), s, font=f(24, F75), fill=(200, 210, 225, A), anchor="mm")
        d.text(((x0 - 36) * k, (y0 - 36) * k), "SPEED THROUGH THE DAY (mph) · illustration", font=f(26, F75), fill=(200, 210, 225, A), anchor="lm"); C = it["curve"]; end = 5 + 16 * it["prog"]; pts = []
        for i in range(161):
            q = 5 + 16 * i / 160
            if q > end: break
            j = max(m for m in range(len(C) - 1) if C[m][0] <= q); u = smooth((q - C[j][0]) / (C[j + 1][0] - C[j][0])); pts.append((q, C[j][1] + (C[j + 1][1] - C[j][1]) * u))
        for a, b in zip(pts, pts[1:]): v = b[1]; d.line([(X(a[0]), Y(a[1])), (X(b[0]), Y(b[1]))], fill=((60, 235, 120) if v > 50 else (255, 165, 50) if v > 30 else (255, 70, 55)) + (A,), width=int(9 * k), joint="curve")
        for q, v, s1, s2 in it["marks"]:
            if q <= end: r = 13 * k; d.ellipse([X(q) - r, Y(v) - r, X(q) + r, Y(v) + r], fill=(255, 255, 255, A)); d.text((X(q) + (24 * k if q < 12 else 0), Y(v) - (4 if q < 12 else 44) * k), s2, font=f(44), fill=(255, 255, 255, A), anchor="lm" if q < 12 else "mm", stroke_width=int(3 * k), stroke_fill=(0, 0, 0, A))
    elif it["k"] == "trips":   # 100 trips as little cars: 97 arrive on time
        x0, y0, s = (140, 330, 56) if L else (150, 560, 80); n = it["n"]; bad = {23, 58, 86}
        for i in range(100):
            u = smooth(n * 14 - i * 0.13) if n < 1 else 1
            if u <= 0: continue
            cx, cy = (x0 + (i % 10) * s) * k, (y0 + (i // 10) * s) * k; c = (250, 75, 60) if i in bad else (60, 225, 115); a = int(A * u); z = s * .42 * k; d.rounded_rectangle([cx - z, cy - z, cx + z, cy + z], 9 * k, fill=(10, 16, 26, int(170 * u * al)))
            q = [(-.62, .2), (-.6, -.08), (-.32, -.14), (-.16, -.4), (.28, -.4), (.42, -.12), (.62, -.04), (.64, .2)]; d.polygon([(cx + x * z * 1.15, cy + y * z * 1.15) for x, y in q], fill=c + (a,))
            for x in (-.34, .34): d.ellipse([cx + (x - .17) * z * 1.15, cy + .05 * z, cx + (x + .17) * z * 1.15, cy + .43 * z], fill=c + (a,))
    elif it["k"] == "weeks":   # one year of weeks: the old ones fade, the last four glow
        x0, y0, sx, sy = (330, 170, 98, 84) if L else (130, 420, 63, 84); cols = 13 if L else 13; d.text((p.BW / 2 * k, (y0 - 66) * k), "TRAFFIC HISTORY, WEEK BY WEEK", font=f(36 if L else 38), fill=(255, 255, 255, A), anchor="mm", stroke_width=int(3 * k), stroke_fill=(0, 0, 0, A))
        for i in range(52):
            new = i >= 48; u = it["fade"]; g = it["glow"]; cx, cy = (x0 + (i % cols + .5) * sx) * k, (y0 + (i // cols + .5) * sy) * k; w, h = sx * .43 * k, sy * .41 * k; h2 = h * (1 + .12 * g * new)
            c = (255, 205, 60) if new and g > .5 else (110, 180, 255); a = int(A * ((1 - .82 * u) if not new else 1)); d.rounded_rectangle([cx - w, cy - h2, cx + w, cy + h2], 9 * k, fill=c + (int(a * .85),), outline=(255, 255, 255, a) if new and g > 0 else None, width=int(4 * k))
        if it["glow"] > 0.3: d.text((p.BW / 2 * k, (y0 + 4 * sy + 52) * k), "THE LAST 2-4 WEEKS COUNT MOST", font=f(44 if L else 46), fill=(255, 214, 80, int(A * it["glow"])), anchor="mm", stroke_width=int(4 * k), stroke_fill=(0, 0, 0, int(A * it["glow"])))
def profile(p, it, t, al):
    """Two routes seen from the side: real height above the sea along each way, drawn as the routes are drawn."""
    k, d = p.k, p.d; A = int(255 * al); L = p.BW > p.BH; f = lambda px, q=F800: p.font(q, px * k); x0, y0, w, h = (120, 170, 700, 230) if L else (110, 330, 860, 300); top = max(max(it["ha"]), max(it["hb"])) * 1.12
    d.rounded_rectangle([(x0 - 50) * k, (y0 - 66) * k, (x0 + w + 40) * k, (y0 + h + 34) * k], 26 * k, fill=(10, 14, 24, int(190 * al))); d.text(((x0 - 22) * k, (y0 - 36) * k), "THE SAME TRIP, SEEN FROM THE SIDE", font=f(26, F75), fill=(200, 210, 225, A), anchor="lm"); d.line([(x0 * k, (y0 + h) * k), ((x0 + w) * k, (y0 + h) * k)], fill=(255, 255, 255, int(90 * al)), width=int(2 * k))
    for H, u, c, txt in ((it["ha"], it["pa"], (255, 140, 50), it["ta"]), (it["hb"], it["pb"], (70, 230, 120), it["tb"])):
        n = len(H); m = int(u * (n - 1)); q = [((x0 + w * i / (n - 1)) * k, (y0 + h - H[i] / top * h) * k) for i in range(m + 1)]
        if m < 2: continue
        im = Image.new("RGBA", p.img.size, (0, 0, 0, 0)); ImageDraw.Draw(im).polygon(q + [(q[-1][0], (y0 + h) * k), (q[0][0], (y0 + h) * k)], fill=c + (int(60 * al),)); p.img.alpha_composite(im); d.line(q, fill=c + (A,), width=int(8 * k), joint="curve")
        X, Y = q[-1]; r = 11 * k; d.ellipse([X - r, Y - r, X + r, Y + r], fill=(255, 255, 255, A))
        if u > 0.75: j = max(range(n), key=lambda i: H[i]); a2 = int(A * min(1, (u - 0.75) / 0.2)); up = c[0] > 200; d.text(((x0 + w * (0.30 if up else 0.74)) * k, (y0 + (12 if up else h * 0.52)) * k), txt, font=f(36), fill=c + (a2,), anchor="mm", stroke_width=int(4 * k), stroke_fill=(0, 0, 0, a2))
def fade(t, t0, t1, f=0.3): return max(0.0, min(1.0, (t - t0) / f, (t1 - t) / f))
PICTURE = ("fill", "bloom")   # overlay kinds that belong to the picture; all the rest is text / graphics, laid on later by kit/edit.py
def draw(t, items, W, H, captions=True):
    p = Painter(W, H); edge = {"l": 0, "r": 0}
    cap = next((text for (t0, t1, text) in CH if t0 <= t < t1), None) if captions else None
    if cap:   # labels keep clear of the caption
        f = p.font(F800, 70 * p.k); bb = p.d.textbbox((0, 0), cap, font=f, stroke_width=int(4 * p.k)); tw, th = bb[2] - bb[0], bb[3] - bb[1]
        p.boxes.append(((p.img.width - tw) / 2 - 20 * p.k, p.CY * p.k - th / 2 - 20 * p.k, (p.img.width + tw) / 2 + 20 * p.k, p.CY * p.k + th / 2 + 20 * p.k))
    for it in items:   # big numbers first claim their space, so labels keep clear of them
        if it["k"] == "counter":
            f = p.font(F800, fitpx(p, it["text"], it.get("px", 92)) * p.k); bb = p.d.textbbox((0, 0), it["text"], font=f); tw, th = bb[2] - bb[0], bb[3] - bb[1]
            x = it.get("x", p.BW / 2) * p.k; y = it.get("y", 300) * p.k; p.boxes.append((x - tw / 2 - 20 * p.k, y - 20 * p.k, x + tw / 2 + 20 * p.k, y + th + (90 if it.get("sub") else 30) * p.k))
    for it in sorted(items, key=lambda i: {"fill": 0, "screen": 1}.get(i["k"], 2)):
        k = it["k"]
        if k == "title": p.title(t, it); continue
        col = hexc(it.get("color", "#ffffff")); al = fade(t, it["t0"], it["t1"]); ca = col[:3] + (int(255 * al),)
        if al <= 0: continue
        if k == "profile": profile(p, it, t, al)
        elif k in ("screen", "pin", "signs", "chart", "trips", "weeks"): graphics(p, it, t, al)
        elif k == "label":
            q = it["p2"]
            if p.on(q):
                X, Y = p.P(q); r = 9 * p.k
                p.d.ellipse([X - r, Y - r, X + r, Y + r], fill=ca, outline=(0, 0, 0, int(200 * al)), width=int(2 * p.k))
                ty = Y - 90 * p.k; tx = X + 40 * p.k
                TX, TY, tw_, th_ = p.tag(tx, ty + 30 * p.k, it["text"], col, al)   # (moved clear of others if it had to be)
                p.d.line([(X, Y), (TX, TY + th_ / 2)], fill=ca, width=int(4 * p.k))
            else:   # off frame: a tag at the nearest side edge with a chevron pointing toward its place
                side = "l" if q[0] < p.BW / 2 or q[2] <= 0 else "r"; y = p.BH * 0.4 + 110 * edge[side]; edge[side] += 1
                X, Y, w, h = p.tag((62 if side == "l" else p.BW - 62) * p.k, y * p.k, it["text"], col, al, anchor="lt" if side == "l" else "rt")
                s_ = 16 * p.k; cy = Y + h / 2; ex = X - 12 * p.k if side == "l" else X + w + 12 * p.k; dx = -1 if side == "l" else 1
                p.d.polygon([(ex + dx * s_, cy), (ex, cy - s_), (ex, cy + s_)], fill=(255, 255, 255, int(255 * al)))
        elif k == "bar":
            a, b = it["a2"], it["b2"]; p.line(a, b, ca, 6)
            for e in (a, b):
                if e[2] > 0: E = p.P(e); p.d.line([(E[0] - 22 * p.k, E[1]), (E[0] + 22 * p.k, E[1])], fill=ca, width=int(6 * p.k))
            ya, yb = sorted([min(max(a[1], 60), p.BH - 60), min(max(b[1], 60), p.BH - 60)]); xm = (a[0] + b[0]) / 2
            if yb - ya > 20: p.tag((xm + 40) * p.k, ((ya + yb) / 2 + 30) * p.k, it["text"], col, al)
        elif k == "flow":
            pts = it["pts2"]
            for a, b in zip(pts, pts[1:]): p.line(a, b, hexc("#5ec8ff", int(255 * al)), 8, dash=(26, 18), phase=-t * 90)
            if len(pts) > 1: p.head(pts[-2], pts[-1], hexc("#5ec8ff", int(255 * al)))
        elif k == "arrow":
            a, b = it["a2"], it["b2"]; u = min(1.0, (t - it["t0"]) / 0.45); bb_ = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, b[2]]
            p.line(a, bb_, ca, 10); p.head(a, bb_, ca, 44)
            if it.get("text"):
                tx = min(max(bb_[0] + (a[0] - bb_[0]) * 0.35, 120), p.BW - 120); ty = min(max(bb_[1] - 40, 140), p.BH - 120)
                p.tag(tx * p.k, ty * p.k, it["text"], col, al)
        elif k == "sight":
            a, b = it["a2"], it["b2"]; p.line(a, b, ca, 6, dash=(22, 14), phase=-t * 140)
            if it.get("stop") and b[2] > 0:
                B = p.P(b); s = 22 * p.k
                p.d.line([(B[0] - s, B[1] - s), (B[0] + s, B[1] + s)], fill=ca, width=int(8 * p.k)); p.d.line([(B[0] - s, B[1] + s), (B[0] + s, B[1] - s)], fill=ca, width=int(8 * p.k))
        elif k == "straight":
            a, b = it["a2"], it["b2"]; p.line(a, b, hexc("#ffd34d", int(230 * al)), 8, dash=(30, 16))
            s0, s1 = it.get("sweep", (0, 0))
            if s0 <= t < s1 and a[2] > 0 and b[2] > 0:
                u = (t - s0) / (s1 - s0); X = a[0] + (b[0] - a[0]) * u; Y = a[1] + (b[1] - a[1]) * u; R = 26 * p.k; C = p.P((X, Y, 1))
                p.d.ellipse([C[0] - R, C[1] - R, C[0] + R, C[1] + R], fill=hexc("#ff5a4d", int(255 * al)))
        elif k == "traverse":
            for r in it["rects2"]:
                if all(q[2] > 0 for q in r):
                    pts = [p.P(q) for q in r]; p.d.polygon(pts, fill=hexc("#ffd34d", int(110 * al)), outline=hexc("#ffd34d", int(255 * al)), width=int(5 * p.k))
        elif k == "fill":   # a full-frame colour: the bright "fly-through" at a change of scale
            p.d.rectangle([0, 0, p.img.width, p.img.height], fill=tuple(it["rgb"]) + (int(255 * it["alpha"]),))
        elif k == "counter":   # big number (or text) at a place on screen, e.g. a temperature or a count
            txt = it["text"]; px = fitpx(p, txt, it.get("px", 92)); f = p.font(F800, px * p.k)
            bb = p.d.textbbox((0, 0), txt, font=f, stroke_width=int(5 * p.k)); tw = bb[2] - bb[0]
            x = it.get("x", p.BW / 2) * p.k - tw / 2 - bb[0]; y = it.get("y", 300) * p.k - bb[1]
            p.d.text((x, y), txt, font=f, fill=hexc(it.get("color", "#ffffff"), int(255 * al)), stroke_width=int(5 * p.k), stroke_fill=(0, 0, 0, int(220 * al)))
            if it.get("sub"):
                f2 = p.font(F800, 40 * p.k); bb2 = p.d.textbbox((0, 0), it["sub"], font=f2, stroke_width=int(3 * p.k))
                p.d.text((it.get("x", p.BW / 2) * p.k - (bb2[2] - bb2[0]) / 2 - bb2[0], y + (bb[3] - bb[1]) + 26 * p.k), it["sub"], font=f2, fill=(255, 255, 255, int(255 * al)), stroke_width=int(3 * p.k), stroke_fill=(0, 0, 0, int(220 * al)))
        elif k == "scale":   # a screen-space scale bar: a line `px` long with its real length
            x0, y0, L_ = it.get("x", 120), it.get("y", p.BH - 220), it["px"]
            p.d.line([(x0 * p.k, y0 * p.k), ((x0 + L_) * p.k, y0 * p.k)], fill=ca, width=int(8 * p.k))
            for e in (x0, x0 + L_): p.d.line([(e * p.k, (y0 - 18) * p.k), (e * p.k, (y0 + 18) * p.k)], fill=ca, width=int(8 * p.k))
            p.tag(x0 * p.k, (y0 - 30) * p.k, it["text"], col, al)
        elif k == "germany":   # the outline of Germany (approx.), filling the frame, with a pin for the 0.1 mm bump
            pts = [(6.1, 51.9), (6.8, 52.2), (7.0, 53.3), (8.0, 53.6), (8.6, 54.9), (9.9, 54.8), (11.1, 54.0), (12.5, 54.4), (14.1, 53.9), (14.4, 53.1), (14.6, 52.6), (14.7, 51.4), (15.0, 51.1), (13.0, 50.4), (12.1, 50.3), (13.8, 48.8), (13.0, 47.5), (11.1, 47.4), (10.2, 47.3), (9.6, 47.5), (8.4, 47.6), (7.6, 47.6), (7.5, 48.4), (8.2, 49.0), (6.4, 49.5), (6.1, 50.8), (5.9, 51.0)]
            cx, cy, sc_ = it.get("x", 540), it.get("y", 860), it.get("s", 95)
            poly = [((cx + (lo - 10.4) * sc_ * 0.66) * p.k, (cy - (la - 51.1) * sc_) * p.k) for (lo, la) in pts]
            p.d.polygon(poly, fill=(40, 70, 120, int(150 * al)), outline=(140, 190, 255, int(255 * al)), width=int(5 * p.k))
            bx, by = (cx + 0.3 * sc_) * p.k, (cy + 0.2 * sc_) * p.k; r = 12 * p.k
            p.d.ellipse([bx - r, by - r, bx + r, by + r], fill=hexc("#ff5a4d", int(255 * al)))
            p.tag(bx + 30 * p.k, by + 10 * p.k, it.get("text", "biggest bump: 0.1 mm"), hexc("#ff5a4d"), al)
        elif k == "headline":
            f = p.font(F800, it.get("px", 64) * p.k); txt = it["text"]; bb = p.d.textbbox((0, 0), txt, font=f, stroke_width=int(4 * p.k))
            p.d.text(((p.img.width - (bb[2] - bb[0])) / 2 - bb[0], it.get("y", 230) * p.k - bb[1]), txt, font=f, fill=hexc(it.get("color", "#ffffff"), int(255 * al)), stroke_width=int(4 * p.k), stroke_fill=(0, 0, 0, int(220 * al)))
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
def comp_one(png, js, outp, clean=False):
    im = Image.open(png).convert("RGB"); d = json.load(open(js))
    bl = max([it.get("s", 0.0) for it in d["ov"] if it["k"] == "bloom"] + [0.0])
    if bl > 0: im = bloom(im, bl)
    ov = draw(d["t"], [it for it in d["ov"] if not clean or it["k"] in PICTURE], im.width, im.height, captions=not clean)
    im.paste(ov, (0, 0), ov); im.save(outp)
    return [it for it in d["ov"] if it["k"] not in PICTURE]
if __name__ == "__main__":
    if sys.argv[1] == "--still": comp_one(sys.argv[2], sys.argv[3], sys.argv[4])
    else:
        fr, ovd, od, a, b = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); os.makedirs(od, exist_ok=True)
        T = {f: comp_one(os.path.join(fr, f"{f:05d}.png"), os.path.join(ovd, f"{f:05d}.json"), os.path.join(od, f"{f:05d}.png"), clean=True) for f in range(a, b)}   # the wordless picture; the text layer goes to ov_<first>.json
        json.dump({f: v for f, v in T.items() if v}, open(os.path.join(od, f"ov_{a:05d}.json"), "w"))
