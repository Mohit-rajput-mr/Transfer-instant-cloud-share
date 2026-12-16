# Draws the overlays onto rendered frames: captions from the voice (vo/words.json + vo/lines.json, house style: Archivo 800,
# white, black stroke, 1-3 words per chunk at y~1190) and the labels / bars / arrows / lines that trench.py projected for
# each frame (build/ov/<frame>.json, coordinates in a 1080x1920 frame, z = depth). Drawn at 2x and scaled down (smooth edges).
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
        self.W, self.H = W, H; self.k = 2 * W / 1080.0   # frame px per 1080-base px, at 2x
        self.img = Image.new("RGBA", (2 * W, 2 * H), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.img)
        self.fonts = {}; self.boxes = []
    def font(self, path, px):
        key = (path, int(px))
        if key not in self.fonts: self.fonts[key] = ImageFont.truetype(path, int(px))
        return self.fonts[key]
    def P(self, q): return (q[0] * self.k, q[1] * self.k)
    def on(self, q, m=30): return q[2] > 0 and m < q[0] < 1080 - m and m < q[1] < 1920 - m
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
        tw = bb[2] - bb[0]; x = (self.img.width - tw) / 2 - bb[0]; y = 1190 * self.k - (bb[3] - bb[1]) / 2 - bb[1]
        self.d.text((x, y), text, font=f, fill=(255, 255, 255, 255), stroke_width=int(4 * self.k), stroke_fill=(0, 0, 0, 255))
    def out(self): return self.img.resize((self.W, self.H), Image.LANCZOS)

def fade(t, t0, t1, f=0.3): return max(0.0, min(1.0, (t - t0) / f, (t1 - t) / f))
def draw(t, items, W, H):
    p = Painter(W, H); edge = {"l": 0, "r": 0}
    cap = next((text for (t0, t1, text) in CH if t0 <= t < t1), None)
    if cap:   # labels keep clear of the caption
        f = p.font(F800, 70 * p.k); bb = p.d.textbbox((0, 0), cap, font=f, stroke_width=int(4 * p.k)); tw, th = bb[2] - bb[0], bb[3] - bb[1]
        p.boxes.append(((p.img.width - tw) / 2 - 20 * p.k, 1190 * p.k - th / 2 - 20 * p.k, (p.img.width + tw) / 2 + 20 * p.k, 1190 * p.k + th / 2 + 20 * p.k))
    for it in items:
        k = it["k"]; col = hexc(it.get("color", "#ffffff")); al = fade(t, it["t0"], it["t1"]); ca = col[:3] + (int(255 * al),)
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
                side = "l" if q[0] < 540 or q[2] <= 0 else "r"; y = 760 + 110 * edge[side]; edge[side] += 1
                X, Y, w, h = p.tag((62 if side == "l" else 1018) * p.k, y * p.k, it["text"], col, al, anchor="lt" if side == "l" else "rt")
                s_ = 16 * p.k; cy = Y + h / 2; ex = X - 12 * p.k if side == "l" else X + w + 12 * p.k; dx = -1 if side == "l" else 1
                p.d.polygon([(ex + dx * s_, cy), (ex, cy - s_), (ex, cy + s_)], fill=(255, 255, 255, int(255 * al)))
        elif k == "bar":
            a, b = it["a2"], it["b2"]; p.line(a, b, ca, 6)
            for e in (a, b):
                if e[2] > 0: E = p.P(e); p.d.line([(E[0] - 22 * p.k, E[1]), (E[0] + 22 * p.k, E[1])], fill=ca, width=int(6 * p.k))
            ya, yb = sorted([min(max(a[1], 60), 1860), min(max(b[1], 60), 1860)]); xm = (a[0] + b[0]) / 2
            if yb - ya > 20: p.tag((xm + 40) * p.k, ((ya + yb) / 2 + 30) * p.k, it["text"], col, al)
        elif k == "flow":
            pts = it["pts2"]
            for a, b in zip(pts, pts[1:]): p.line(a, b, hexc("#5ec8ff", int(255 * al)), 8, dash=(26, 18), phase=-t * 90)
            if len(pts) > 1: p.head(pts[-2], pts[-1], hexc("#5ec8ff", int(255 * al)))
        elif k == "arrow":
            a, b = it["a2"], it["b2"]; u = min(1.0, (t - it["t0"]) / 0.45); bb_ = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, b[2]]
            p.line(a, bb_, ca, 10); p.head(a, bb_, ca, 44)
            if it.get("text"):
                tx = min(max(bb_[0] + (a[0] - bb_[0]) * 0.35, 120), 960); ty = min(max(bb_[1] - 40, 140), 1800)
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
    if cap: p.caption(cap)
    return p.out()

def comp_one(png, js, outp):
    im = Image.open(png).convert("RGB"); d = json.load(open(js)); ov = draw(d["t"], d["ov"], im.width, im.height)
    im.paste(ov, (0, 0), ov); im.save(outp)
if __name__ == "__main__":
    if sys.argv[1] == "--still": comp_one(sys.argv[2], sys.argv[3], sys.argv[4])
    else:
        fr, ovd, od, a, b = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); os.makedirs(od, exist_ok=True)
        for f in range(a, b): comp_one(os.path.join(fr, f"{f:05d}.png"), os.path.join(ovd, f"{f:05d}.json"), os.path.join(od, f"{f:05d}.png"))
