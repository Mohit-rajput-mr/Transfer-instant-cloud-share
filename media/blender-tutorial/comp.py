# turns a raw Blender screen take + its action log into a tutorial clip: smooth auto-zoom, a crisp cursor with click rings,
# keystroke chips, step titles; skip/fast marks remap time. usage: comp.py take.mkv take.json out.mp4 [portrait]
import sys, json, subprocess, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
src, logf, out = sys.argv[1:4]; PORTRAIT = len(sys.argv) > 4
L = json.load(open(logf)); W0, H0 = 1920, 1080
pts = [float(l.split(",")[0]) for l in subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "frame=pts_time", "-of", "csv=p=0", src], capture_output=True, text=True).stdout.split()]
t0 = next(e["t"] for e in L if e["kind"] == "rec") - 0.2; t1 = L[-1]["t"] + 0.3
# time map: skip0..skip1 removed (a 0.25 s whip), fast0..fast1 at speed k
segs = []; cur = t0; sp = None
for e in L:
    if e["kind"] == "mark" and e["name"] in ("skip0", "fast0"): segs.append((cur, e["t"], 1.0)); cur = e["t"]; sp = 40.0 if e["name"] == "skip0" else e.get("k", 3.0)
    if e["kind"] == "mark" and e["name"] in ("skip1", "fast1"): segs.append((cur, e["t"], sp)); cur = e["t"]
segs.append((cur, t1, 1.0))
def outdur(): return sum((b - a) / k for a, b, k in segs)
def src_t(u):
    for a, b, k in segs:
        d = (b - a) / k
        if u <= d: return a + u * k
        u -= d
    return t1
FPS = 30; N = int(outdur() * FPS)
moves = [(e["t"], e["x"], e["y"]) for e in L if e["kind"] in ("m", "click", "down", "up", "key", "rec")]
mt = np.array([m[0] for m in moves]); mx = np.array([m[1] for m in moves]); my = np.array([m[2] for m in moves])
clicks = [(e["t"], e["x"], e["y"], e.get("b", 1)) for e in L if e["kind"] in ("click", "down")]
keys = [(e["t"], e["label"]) for e in L if e["kind"] == "key"]
steps = [(e["t"], e["text"]) for e in L if e["kind"] == "mark" and e["name"] == "step"]
zooms = [(t0, 1.0, 960, 540)] + [(e["t"], e["z"], e["cx"], e["cy"]) for e in L if e["kind"] == "mark" and e["name"] == "zoom"]
def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
def zoom_at(t):
    z, cx, cy = 1.0, 960, 540
    for (tz, zz, zx, zy) in zooms:
        if t >= tz: k = ease((t - tz) / 0.7); z, cx, cy = z + (zz - z) * k, cx + (zx - cx) * k, cy + (zy - cy) * k
    return z, cx, cy
F = lambda w, s: ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter-{w}.otf", s)
fK, fS, fB = F("Bold", 34), F("ExtraBold", 40), F("SemiBold", 24)
def cursor_img(s=1.0):
    im = Image.new("RGBA", (60, 80), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    P = [(0, 0), (0, 36), (9, 28), (15, 42), (21, 39), (15, 26), (27, 26)]; P = [(4 + x * 1.25, 4 + y * 1.25) for x, y in P]
    sh = Image.new("RGBA", im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).polygon([(x + 2, y + 3) for x, y in P], fill=(0, 0, 0, 110)); sh = sh.filter(ImageFilter.GaussianBlur(2.5))
    im = Image.alpha_composite(sh, im); d = ImageDraw.Draw(im); d.polygon(P, fill=(255, 255, 255, 255)); d.line(P + [P[0]], fill=(0, 0, 0, 255), width=3, joint="curve"); return im
CUR = cursor_img()
OW, OH = (1080, 1920) if PORTRAIT else (1920, 1080)
enc = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{OW}x{OH}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
dec = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-i", src, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
fi, frame = -1, None
def next_frame():
    global fi, frame
    b = dec.stdout.read(W0 * H0 * 3)
    if len(b) < W0 * H0 * 3: return False
    fi += 1; frame = b; return True
next_frame()
for n in range(N):
    u = n / FPS; t = src_t(u)
    while fi + 1 < len(pts) and pts[fi + 1] <= t:
        if not next_frame(): break
    img = Image.frombytes("RGB", (W0, H0), frame)
    z, cx, cy = zoom_at(t)
    if PORTRAIT: z = max(z, 1.0) * 1.0
    cw, ch = (W0 / z, H0 / z) if not PORTRAIT else (min(W0, H0 / z * 9 / 16 * 1.0 / 1.0 * 1.0), H0 / z)
    if PORTRAIT: cw = H0 / z * (OW / OH) * 1.0; ch = H0 / z
    x0 = min(max(cx - cw / 2, 0), W0 - cw); y0 = min(max(cy - ch / 2, 0), H0 - ch)
    if PORTRAIT:   # follow the cursor sideways inside the 9:16 window
        px = float(np.interp(t, mt, mx)); x0 = min(max(px - cw / 2, 0), W0 - cw)
    view = img.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch))).resize((OW, OH) if not PORTRAIT else (OW, int(OW * ch / cw)), Image.BILINEAR)
    if PORTRAIT:
        canvas = Image.new("RGB", (OW, OH), (18, 19, 22)); vy = (OH - view.height) // 2; canvas.paste(view, (0, vy)); sx = OW / cw; offy = vy
    else: canvas = view; sx = OW / cw; offy = 0
    def P(x, y): return ((x - x0) * sx, (y - y0) * sx + offy)
    ov = Image.new("RGBA", (OW, OH), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    for (tc, x, y, b) in clicks:
        a = t - tc
        if 0 <= a < 0.45:
            r = 14 + 46 * ease(a / 0.45); X, Y = P(x, y); col = (255, 210, 63) if b == 1 else (125, 211, 255)
            d.ellipse((X - r, Y - r, X + r, Y + r), outline=col + (int(255 * (1 - a / 0.45)),), width=5)
    act = [(tk, lb) for tk, lb in keys if 0 <= t - tk < 1.5][-2:]
    yb = OH - (190 if PORTRAIT else 120)
    for i, (tk, lb) in enumerate(reversed(act)):
        a = t - tk; al = min(1, a / 0.12, (1.5 - a) / 0.3); w = d.textlength(lb, font=fK) + 48; X = OW / 2 - w / 2; Y = yb - i * 76
        d.rounded_rectangle((X, Y, X + w, Y + 62), 14, fill=(14, 15, 18, int(225 * al)), outline=(255, 255, 255, int(70 * al)), width=2)
        d.text((X + 24, Y + 11), lb, font=fK, fill=(255, 255, 255, int(255 * al)))
    st = [(ts, tx) for ts, tx in steps if ts <= t]
    if st:
        ts, tx = st[-1]; a = min(1, (t - ts) / 0.25); w = d.textlength(tx, font=fS) + 56; Y = (150 if PORTRAIT else 34); X = (OW - w) / 2 if PORTRAIT else 34
        d.rounded_rectangle((X, Y, X + w, Y + 68), 16, fill=(255, 210, 63, int(240 * a))); d.text((X + 28, Y + 11), tx, font=fS, fill=(17, 17, 17, int(255 * a)))
    d.text((OW - 230, OH - 52) if not PORTRAIT else (OW / 2 - 70, OH - 70), "OrbiTransfer", font=fB, fill=(255, 255, 255, 150))
    canvas = canvas.convert("RGBA"); canvas.alpha_composite(ov)
    X, Y = P(float(np.interp(t, mt, mx)), float(np.interp(t, mt, my))); canvas.alpha_composite(CUR, (int(X - 4), int(Y - 4)))
    enc.stdin.write(canvas.convert("RGB").tobytes())
enc.stdin.close(); enc.wait(); dec.kill(); print("frames", N, "dur", N / FPS)
