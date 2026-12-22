# Draws the overlays onto rendered frames: captions from the voice (vo/words.json + vo/lines.json, house style: Archivo 800,
# white, black stroke, 1-3 words per chunk at y~1190) and the labels / bars / arrows / lines that trench.py projected for
# each frame (build/ov/<frame>.json, coordinates in a 1080x1920 portrait or 1920x1080 landscape frame, z = depth). Drawn at 2x and scaled down (smooth edges).
#   python3 comp.py <frames dir> <ov dir> <out dir> <first> <last+1> [fps]    -> <out>/<frame>.png
#   python3 comp.py --still <png> <json> <out.png>
import json, math, os, re, sys
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
F800 = os.path.join(HERE, "fonts", "archivo_800.ttf"); NUN = os.path.join(HERE, "fonts", "nunito_900.ttf"); LIL = os.path.join(HERE, "fonts", "lilita_one.ttf"); F75 = os.path.join(HERE, "fonts", "archivo_800_75.ttf")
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
        res.append((t0, t1, c))
    return res
TITLED = ("tsar", "flambomba")   # these two are the big title, not a caption
CH = [(t0, min([t1] + [a for (w, a, _) in c if w.lower().strip("!.,") in TITLED]), [x for x in c if x[0].lower().strip("!.,") not in TITLED]) for (t0, t1, c) in chunks()]; CH = [x for x in CH if x[2]]
KEYC = {"blueberries": "#a3bcff", "blue": "#6f9bff", "grey": "#c3c7d2", "pink": "#ff7db0", "shrimp": "#ff9a6b", "carotenoids": "#ff5f9e", "pigments": "#ff7db0", "hydrogen": "#ffd34d", "bomb": "#ff5a3c"}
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
    def caption(self, t, words):
        """Words appear as they are spoken (each pops in), key words in their own colour."""
        px = 88; full = " ".join(w for (w, _, _) in words); st = int(9 * self.k); f = self.font(NUN, px * self.k)
        while self.d.textlength(full, font=f) > (self.BW - 150) * self.k: px -= 3; f = self.font(NUN, px * self.k)
        gap = 0.10 * px * self.k; x = (self.img.width - self.d.textlength(full, font=f) - gap * (len(words) - 1)) / 2; y = self.CY * self.k
        for (w, a, _) in words:
            adv = self.d.textlength(w + " ", font=f) + gap; u = (t - a + 0.04) / 0.12
            if u >= 0:
                s = 1 + 0.09 * math.sin(math.pi * min(1, u)) if u < 1 else 1.0; g = self.font(NUN, px * self.k * s); cx = x + self.d.textlength(w, font=f) / 2; col = hexc(KEYC.get(re.sub(r"[^a-z]", "", w.lower()), "#ffffff"))
                self.d.text((cx, y + 5 * self.k), w, font=g, fill=(0, 0, 0, 120), stroke_width=st, stroke_fill=(0, 0, 0, 120), anchor="mm"); self.d.text((cx, y), w, font=g, fill=col, stroke_width=st, stroke_fill=(16, 14, 24, 255), anchor="mm")
            x += adv
    def title(self, t, it):
        """A big comic title: gradient letters, thick dark outline, a drop shadow; pops in with an overshoot and can shake."""
        u = (t - it["t0"]) / 0.30; s = 1.0
        if it.get("pop", True): s = 1 - math.exp(-6 * u) * math.cos(2 * math.pi * 1.5 * u) if u < 2.5 else 1.0; s = max(0.02, 0.35 + 0.65 * s) if u < 2.5 else 1.0
        px = it["px"]; f = self.font(LIL, px * self.k)
        while self.d.textlength(it["text"], font=f) > (self.BW - 110) * self.k: px -= 3; f = self.font(LIL, px * self.k)
        sw = int(px * 0.085 * self.k); bb = self.d.textbbox((0, 0), it["text"], font=f, stroke_width=sw); w, h = bb[2] - bb[0], bb[3] - bb[1]; pad = int(30 * self.k); L = Image.new("RGBA", (int(w + 2 * pad), int(h + 2 * pad)), (0, 0, 0, 0)); d = ImageDraw.Draw(L); o = (pad - bb[0], pad - bb[1])
        d.text((o[0], o[1] + 10 * self.k), it["text"], font=f, fill=(20, 6, 26, 255), stroke_width=sw, stroke_fill=(20, 6, 26, 255)); d.text(o, it["text"], font=f, fill=(46, 10, 48, 255), stroke_width=sw, stroke_fill=(46, 10, 48, 255)); d.text(o, it["text"], font=f, fill=(255, 255, 255, 255), stroke_width=int(sw * 0.30), stroke_fill=(255, 255, 255, 255))
        m = Image.new("L", L.size, 0); ImageDraw.Draw(m).text(o, it["text"], font=f, fill=255); c0, c1 = hexc(it["grad"][0]), hexc(it["grad"][1]); G = Image.new("RGBA", (1, L.height)); y0, y1 = pad + sw, L.height - pad - sw
        for y in range(L.height): k = min(1, max(0, (y - y0) / max(1, y1 - y0))); G.putpixel((0, y), tuple(int(c0[i] + (c1[i] - c0[i]) * k) for i in range(3)) + (255,))
        L.paste(G.resize(L.size), (0, 0), m)
        if s != 1.0: L = L.resize((max(1, int(L.width * s)), max(1, int(L.height * s))), Image.BICUBIC)
        L = L.rotate(it.get("tilt", 0), expand=True, resample=Image.BICUBIC); a = it.get("shake", 0) * self.k; dx, dy = a * math.sin(t * 71), a * math.cos(t * 83)
        self.img.alpha_composite(L, (max(0, int((self.img.width - L.width) / 2 + dx)), max(0, int(it["y"] * self.k - L.height / 2 + dy))))
    def out(self): return self.img.resize((self.W, self.H), Image.LANCZOS)

def fitpx(p, text, px, margin=70):
    """The largest size <= px at which text fits the frame's width (less a margin each side)."""
    while px > 20:
        bb = p.d.textbbox((0, 0), text, font=p.font(F800, px * p.k), stroke_width=int(5 * p.k))
        if bb[2] - bb[0] <= (p.BW - 2 * margin) * p.k: break
        px -= 2
    return px
def fade(t, t0, t1, f=0.3): return max(0.0, min(1.0, (t - t0) / f, (t1 - t) / f))
PICTURE = ("fill", "bloom")   # overlay kinds that belong to the picture; every other kind is text / graphics and stays on its own layer
def draw(t, items, W, H, captions=True):
    p = Painter(W, H); edge = {"l": 0, "r": 0}
    cap = next((c for (t0, t1, c) in CH if t0 <= t < t1), None) if captions else None
    if cap: p.boxes.append((90 * p.k, (p.CY - 70) * p.k, (p.BW - 90) * p.k, (p.CY + 70) * p.k))   # labels keep clear of the caption
    for it in items:   # big numbers first claim their space, so labels keep clear of them
        if it["k"] == "counter":
            f = p.font(F800, fitpx(p, it["text"], it.get("px", 92)) * p.k); bb = p.d.textbbox((0, 0), it["text"], font=f); tw, th = bb[2] - bb[0], bb[3] - bb[1]
            x = it.get("x", p.BW / 2) * p.k; y = it.get("y", 300) * p.k; p.boxes.append((x - tw / 2 - 20 * p.k, y - 20 * p.k, x + tw / 2 + 20 * p.k, y + th + (90 if it.get("sub") else 30) * p.k))
    for it in sorted(items, key=lambda i: 0 if i["k"] == "fill" else 1):
        k = it["k"]
        if k == "title": p.title(t, it); continue
        if k == "fillpct":
            q = it["p2"]; X, Y = q[0] * p.k, q[1] * p.k; f = p.font(NUN, 84 * p.k); f2 = p.font(NUN, 42 * p.k); sw = int(8 * p.k)
            p.d.text((X, Y), it["text"], font=f, fill=(255, 255, 255, 255), stroke_width=sw, stroke_fill=(120, 10, 52, 255), anchor="mm"); p.d.text((X, Y + 62 * p.k), it["sub"], font=f2, fill=(255, 255, 255, 255), stroke_width=int(sw * 0.7), stroke_fill=(120, 10, 52, 255), anchor="mm"); continue
        col = hexc(it.get("color", "#ffffff")); al = fade(t, it["t0"], it["t1"]); ca = col[:3] + (int(255 * al),)
        if al <= 0: continue
        if k == "label":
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
    if cap: p.caption(t, cap)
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
CUTS = [7.10, 10.10, 14.85, 20.00, 23.50, 24.45, 25.75, 26.45, 27.65, 29.75] + [1.13, 4.21, 6.18, 16.43, 17.42, 21.26]   # shot changes and inner cuts: never blur across them
def motion_blur(a, prev, nxt, taps=13, shutter=0.5):
    """Real-looking motion blur: each pixel is smeared along its own movement (optical flow to the frame before and after),
    half a frame of shutter. A flow that does not explain the next frame (a cut, a flash) is dropped."""
    import cv2, numpy as np
    A = np.asarray(a); h, w = A.shape[:2]; g = lambda im: cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2GRAY); ga = g(a); D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); fl = []
    for im, s in ((prev, -1.0), (nxt, 1.0)):
        if im is None: continue
        gi = g(im); f = D.calc(ga, gi, None); back = cv2.remap(gi, X + f[..., 0], Y + f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); d = np.abs(back.astype(np.float32) - ga)
        if d.mean() > 16: continue
        ok = cv2.GaussianBlur((cv2.GaussianBlur(d, (0, 0), 3) < 22).astype(np.float32), (0, 0), 4); fl.append(f * s * ok[..., None])
    if not fl: return a
    F = sum(fl) / len(fl); m = np.hypot(F[..., 0], F[..., 1]); cap = w * 0.06; F *= np.minimum(1, cap / np.maximum(m, 1e-3))[..., None]
    if (m * shutter > 1.0).mean() < 0.002: return a
    # a fast thing also smears over the edge of what is behind it: spread its flow outwards a little
    k = max(3, int(w * 0.012) | 1); m = np.hypot(F[..., 0], F[..., 1]); md = cv2.dilate(m, np.ones((k, k))); F = cv2.GaussianBlur(F, (0, 0), k * 0.35) * np.minimum(1.6, cv2.GaussianBlur(md, (0, 0), k * 0.35) / np.maximum(cv2.GaussianBlur(m, (0, 0), k * 0.35), 0.5))[..., None]
    L = (A.astype(np.float32) / 255) ** 2.2; acc = np.zeros_like(L)
    for i in range(taps): u = ((i + 0.5) / taps - 0.5) * shutter; acc += cv2.remap(L, X + F[..., 0] * u, Y + F[..., 1] * u, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return Image.fromarray((np.clip(acc / taps, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8))
def comp_one(png, js, outp, prev=None, nxt=None, clean=False):
    im = Image.open(png).convert("RGB"); d = json.load(open(js)); t = d["t"]; near = lambda p, a, b: Image.open(p).convert("RGB") if p and os.path.exists(p) and not any(a < c + 1e-4 and c - 1e-4 <= b for c in CUTS) else None; dt = 1 / 25
    if prev or nxt: im = motion_blur(im, near(prev, t - dt + 2e-4, t), near(nxt, t + 2e-4, t + dt))
    bl = max([it.get("s", 0.0) for it in d["ov"] if it["k"] == "bloom"] + [0.0])
    if bl > 0: im = bloom(im, bl)
    ov = draw(d["t"], [it for it in d["ov"] if not clean or it["k"] in PICTURE], im.width, im.height, captions=not clean)
    im.paste(ov, (0, 0), ov); im.save(outp)
    return [it for it in d["ov"] if it["k"] not in PICTURE]
if __name__ == "__main__":
    if sys.argv[1] == "--still": comp_one(sys.argv[2], sys.argv[3], sys.argv[4])
    else:
        fr, ovd, od, a, b = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); os.makedirs(od, exist_ok=True)
        T = {}   # the picture without a word on it; what the text layer needs (tracked labels, counters) goes to ov_<first>.json
        for f in range(a, b): T[f] = comp_one(os.path.join(fr, f"{f:05d}.png"), os.path.join(ovd, f"{f:05d}.json"), os.path.join(od, f"{f:05d}.png"), os.path.join(fr, f"{f - 1:05d}.png"), os.path.join(fr, f"{f + 1:05d}.png"), clean=True)
        json.dump({f: v for f, v in T.items() if v}, open(os.path.join(od, f"ov_{a:05d}.json"), "w"))
