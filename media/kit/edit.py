# The film editor (owner 2026-12-22): the 3D render is a clean picture with no words; everything else is a layer in
# <film>/source/edit.json, changed in a minute or two without rendering anything again.
#   /tmp/cb/bin/python media/kit/edit.py <film source dir> <clean.mp4> <out.mp4> [--ov dir] [--no-mix] [--crf 21] [--size 720]
#   … --part 5486 7280 --first 5486   the clean clip holds only a piece of the film that starts at film frame 5486
#   … --part 0 7506         only these frames, picture without sound: finish a long film in pieces side by side, join with ffmpeg concat
#   … --still 32.5 out.png      one finished frame at a film time, to look at a change first
# edit.json (all times are FILM times: the times of the clean picture; speed and cuts are applied last, so nothing drifts)
#   layers   on / off: voice, crowd, effects, music, captions, titles, images
#   volume   voice, crowd, effects, music (1 = as mixed)
#   captions {"y": 1400, "size": 1.0};  their words and times come from vo/words.json (kit/revoice.py changes a spoken line)
#            "at": [{"t0", "t1", "y"}] moves them for a while, when they would cover something that matters
#   titles   [{"text", "t0", "t1", "y", "px", "grad": [top, bottom], "tilt", "shake"}] on a 1080x1920 (or 1920x1080) frame
#   images   [{"file", "t0", "t1", "x", "y", "w", "opacity"}] a logo / sticker (png), x y = its centre
#   photos   [{"file", "t0", "t1", "from": [cx, cy, w], "to": [cx, cy, w], "mode": "full" | "print", "fade": 0.4}] real photographs laid over the
#            render with a slow move: cx cy w = the part shown, as fractions of the photo; "print" = the whole photo on a dark, blurred copy of itself.
#            A .mp4 file plays as real footage: "start" = seconds into the clip, "speed"; "size": how much of the frame a print fills (0.76).
#            Never graded or retouched: they are evidence. (layer switch: photos)
#   look     {"exposure": stops, "contrast": 1, "saturation": 1, "warmth": -1..1} for the whole film
#   shots    [{"from", "to", "speed": 1, "cut": false, "zoom": 1.2 or [1, 1.2], "x": 0.5, "y": 0.5, "look": {…}}]
#   text_from  frames before this one already carry their text in the picture (films from before the clean render)
import argparse, glob, json, multiprocessing as mp, os, subprocess, sys, tempfile
import cv2, numpy as np
A = argparse.ArgumentParser(); A.add_argument("src"); A.add_argument("clean"); A.add_argument("out"); A.add_argument("--ov"); A.add_argument("--no-mix", action="store_true"); A.add_argument("--crf", default="21"); A.add_argument("--size", type=int); A.add_argument("--still", type=float); A.add_argument("--part", type=int, nargs=2); A.add_argument("--preset", default="medium"); A.add_argument("--first", type=int, default=0); a = A.parse_args()
a.src = os.path.abspath(a.src); sys.path.insert(0, a.src); import comp   # the film's own fonts, caption style and title style
from PIL import Image
C = json.load(open(os.path.join(a.src, "edit.json"))); on = lambda k: C.get("layers", {}).get(k, True); SH = sorted(C.get("shots", []), key=lambda s: s["from"]); FIRST = C.get("text_from", 0); OV = {}
for k in ("titles", "images", "photos", "shots"):
    for x in C.get(k, []):
        t0, t1 = (x["from"], x["to"]) if k == "shots" else (x["t0"], x["t1"])
        if t1 <= t0: sys.exit(f"edit.json: {k}: {x} ends before it starts")
if any(p["to"] > q["from"] + 1e-6 for p, q in zip(SH, SH[1:])): sys.exit("edit.json: two shots overlap")
for f in glob.glob(os.path.join(a.ov, "**", "ov_*.json"), recursive=True) if a.ov else []: OV.update({int(k): v for k, v in json.load(open(f)).items()})
probe = lambda e, *x: subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", *x, "-show_entries", f"stream={e}", "-of", "csv=p=0", a.clean], text=True).strip().strip(",").split(",")
W, H, r = probe("width,height,r_frame_rate")[:3]; W, H = int(W), int(H); FPS = int(r.split("/")[0]) / int(r.split("/")[1]); N = int(probe("nb_read_packets", "-count_packets")[0]) + a.first; BASE = 1920 if W > H else 1080
cs = C.get("captions", {}); NOW = [0.0]; _init, _cap = comp.Painter.__init__, getattr(comp.Painter, "caption", None)
def painter(self, w, h): _init(self, w, h); self.CY = next((m["y"] for m in cs.get("at", []) if m["t0"] <= NOW[0] < m["t1"]), cs.get("y", getattr(self, "CY", 0)))
def caption(self, *q_):   # size: the caption is drawn as designed, then scaled about its own line; each film's caption() has its own arguments
    s = cs.get("size", 1.0)
    if s == 1: return _cap(self, *q_)
    keep = self.img; self.img = Image.new("RGBA", keep.size, (0, 0, 0, 0)); self.d = comp.ImageDraw.Draw(self.img); _cap(self, *q_); L = self.img; self.img = keep; self.d = comp.ImageDraw.Draw(keep); bb = L.getbbox()
    if bb: q = L.crop(bb); q = q.resize((round(q.width * s), round(q.height * s)), Image.LANCZOS); keep.alpha_composite(q, (max(0, (keep.width - q.width) // 2), max(0, round(self.CY * self.k - q.height / 2))))
comp.Painter.__init__ = painter
if _cap: comp.Painter.caption = caption
shot = lambda t: next((s for s in SH if s["from"] <= t < s["to"]), {})
def times():
    """The film time of every output frame, and the kept stretches [(from, to, speed)] for the sound."""
    cuts, t = [], 0.0; end = N / FPS
    for s in SH + [{"from": end, "to": end}]:
        if s["from"] > t: cuts.append((t, min(s["from"], end), 1.0))
        if s["to"] > s["from"] and not s.get("cut"): cuts.append((s["from"], min(s["to"], end), float(s.get("speed", 1.0))))
        t = max(t, s["to"])
    T, o = [], 0.0; tot = sum((q - p) / v for p, q, v in cuts); j = 0
    for n in range(int(round(tot * FPS))):
        x = n / FPS + 1e-9
        while j < len(cuts) - 1 and x >= o + (cuts[j][1] - cuts[j][0]) / cuts[j][2]: o += (cuts[j][1] - cuts[j][0]) / cuts[j][2]; j += 1
        T.append(cuts[j][0] + (x - o) * cuts[j][2])
    return T, cuts
IM = {}
def layer(t):
    """Everything written on the picture at film time t: (box, premultiplied colour, 1 - alpha), or None."""
    f = int(t * FPS + 1e-4); NOW[0] = next((c[0] for c in getattr(comp, "CH", []) if c[0] <= t < c[1]), t)   # a caption keeps one place for its whole life
    if f < FIRST: return None
    it = [{"k": "title", **x} for x in C.get("titles", []) if on("titles") and x["t0"] <= t < x["t1"]] + OV.get(f, []); cap = on("captions"); im = None
    if it or (cap and any(c[0] <= t < c[1] for c in comp.CH)): im = comp.draw(t, it, W, H, captions=cap)
    for x in C.get("images", []) if on("images") else []:
        if not x["t0"] <= t < x["t1"]: continue
        key = x["file"], x["w"]
        if key not in IM: q = Image.open(os.path.join(a.src, x["file"])).convert("RGBA"); w = max(1, round(x["w"] * W / BASE)); IM[key] = q.resize((w, max(1, round(q.height * w / q.width))), Image.LANCZOS)
        q = IM[key]; al = x.get("opacity", 1.0) * min(1.0, (t - x["t0"]) / 0.2 + 0.01); im = im or Image.new("RGBA", (W, H), (0, 0, 0, 0)); g = q.copy(); g.putalpha(g.getchannel("A").point(lambda v: int(v * al))); full = Image.new("RGBA", (W, H), (0, 0, 0, 0)); full.paste(g, (round(x["x"] * W / BASE - g.width / 2), round(x["y"] * W / BASE - g.height / 2))); im.alpha_composite(full)
    bb = im.getchannel("A").getbbox() if im else None
    if not bb: return None
    q = np.asarray(im.crop(bb), np.float32); al = q[..., 3:] / 255; return bb, q[..., :3] * al, 1 - al
LUT = {}
def look(fr, L):
    """Exposure, contrast, warmth and saturation, on the clean picture (so the text keeps its colours)."""
    L = {k: v for k, v in L.items() if v != {"exposure": 0, "warmth": 0}.get(k, 1)}
    if not L: return fr
    key = json.dumps(L, sort_keys=True)
    if key not in LUT:
        x = np.linspace(0, 1, 256); lin = x ** 2.2 * 2 ** L.get("exposure", 0); w = L.get("warmth", 0) * 0.12; tab = []
        for g in (1 + w, 1.0, 1 - w): y = (lin * g); y = np.where(y > 0.8, 0.8 + 0.2 * np.tanh((y - 0.8) / 0.2), y) if L.get("exposure", 0) > 0 or w else y; y = np.clip(y, 0, 1) ** (1 / 2.2); tab.append(np.clip(0.42 + (y - 0.42) * L.get("contrast", 1), 0, 1) * 255 + 0.5)
        LUT[key] = np.stack(tab, 1).astype(np.uint8)[None]
    fr = cv2.LUT(fr, LUT[key]); s = L.get("saturation", 1)
    if s != 1: m = np.array([0.2126, 0.7152, 0.0722]); fr = cv2.transform(fr, (s * np.eye(3) + (1 - s) * np.ones((3, 1)) * m).astype(np.float32))
    return fr
def between(A_, B_, u):
    """A real in-between picture for slow motion: both neighbours moved along the optical flow, not a cross-fade."""
    g = [cv2.cvtColor(q, cv2.COLOR_RGB2GRAY) for q in (A_, B_)]; D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST); X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)); fw, bw = D.calc(g[0], g[1], None), D.calc(g[1], g[0], None)
    p = cv2.remap(A_, X + bw[..., 0] * u, Y + bw[..., 1] * u, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); q = cv2.remap(B_, X + fw[..., 0] * (1 - u), Y + fw[..., 1] * (1 - u), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return cv2.addWeighted(p, 1 - u, q, u, 0)
CL = {}
def clip(x, t):
    """One frame of a real film clip (.mp4) used like a photo; "start" = seconds into the clip."""
    f = os.path.join(a.src, x["file"]); k = x["file"], x["t0"]
    if k not in CL: c = cv2.VideoCapture(f); CL[k] = [c, c.get(cv2.CAP_PROP_FPS) or 25, int(c.get(cv2.CAP_PROP_FRAME_COUNT)), -1, None]
    q = CL[k]; n = int((t - x["t0"] + x.get("start", 0)) * q[1] * x.get("speed", 1) + 1e-4); n = min(n, q[2] - 2)
    if n < q[3]: q[0].set(cv2.CAP_PROP_POS_FRAMES, 0); q[3] = -1
    while q[3] < n:
        ok, fr = q[0].read(); q[3] += 1
        if ok: q[4] = fr
    return [cv2.cvtColor(q[4], cv2.COLOR_BGR2RGB)]
PH = {}; PS = sorted(C.get("photos", []), key=lambda x: x["t0"])
def photo(fr, t):
    for x in PS if on("photos") else []:
        if not x["t0"] <= t < x["t1"]: continue
        mv = x["file"].endswith(".mp4")
        if not mv and x["file"] not in PH:
            q = cv2.cvtColor(cv2.imread(os.path.join(a.src, x["file"])), cv2.COLOR_BGR2RGB); M = [q]
            while min(M[-1].shape[:2]) > 300: M.append(cv2.resize(M[-1], None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA))
            PH[x["file"]] = M
        M = clip(x, t) if mv else PH[x["file"]]; h0, w0 = M[0].shape[:2]; f = x.get("fade", 0.4); u = (t - x["t0"]) / (x["t1"] - x["t0"]); u = 0.35 * u + 0.65 * u * u * (3 - 2 * u)
        al = min(1.0, (t - x["t0"] + 0.5 / FPS) / f) if f else 1.0
        if f and not any(y is not x and y["t0"] < x["t1"] <= y["t1"] and y["t0"] > x["t0"] for y in PS): al = min(al, (x["t1"] - t) / f)   # the next photo covers this one, no fade out
        def put(cx, cy, sc, ox, oy, border):
            i = 0
            while i + 1 < len(M) and sc * 2 ** (i + 1) <= 1.02: i += 1
            k = sc * w0 / M[i].shape[1]; return cv2.warpAffine(M[i], np.float32([[k, 0, ox - cx * w0 * sc + (k - 1) / 2], [0, k, oy - cy * h0 * sc + (k - 1) / 2]]), (W, H), flags=cv2.INTER_LANCZOS4 if k > 1 else cv2.INTER_LINEAR, borderMode=border)
        if x.get("mode", "full") == "full":
            p, q = x["from"], x["to"]; w = p[2] * (q[2] / p[2]) ** u; v = (p[2] - w) / (p[2] - q[2]) if abs(p[2] - q[2]) > 1e-4 else u; sc = W / (w * w0); hw, hh = w / 2, H / sc / h0 / 2
            if 2 * hh > 1.0001 or w > 1.0001: sys.exit(f"edit.json: photo {x['file']}: the frame is larger than the photo")
            cx, cy = (min(max(p[i] + (q[i] - p[i]) * v, e), 1 - e) for i, e in ((0, hw), (1, hh))); im = put(cx, cy, sc, W / 2, H / 2, cv2.BORDER_REPLICATE)
        else:
            key = x["file"], "bg"
            if key not in PH: s_ = max(W / w0, H / h0) * 1.1; b = put(0.5, 0.5, s_, W / 2, H / 2, cv2.BORDER_REPLICATE); b = cv2.resize(cv2.GaussianBlur(cv2.resize(b, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), W / 240), (W, H), interpolation=cv2.INTER_CUBIC); PH[key] = (b * 0.22).astype(np.uint8)
            z = x.get("zoom", [1.0, 1.06]); zz = x.get("size", 0.74); sc = min(W * (zz + 0.02) / w0, H * zz / h0 / max(z)) * (z[0] + (z[1] - z[0]) * u); oy = H * x.get("y", 0.468); hw, hh = w0 * sc / 2, h0 * sc / 2; e = 5 * W / 1920; X, Y = np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)[:, None]
            box = lambda g: np.clip(hw + g - np.abs(X + 0.5 - W / 2) + 0.5, 0, 1) * np.clip(hh + g - np.abs(Y + 0.5 - oy) + 0.5, 0, 1); dst = np.hypot(np.maximum(np.abs(X - W / 2) - hw, 0), np.maximum(np.abs(Y - oy - 0.012 * H) - hh, 0))
            im = PH[key].astype(np.float32) * (1 - 0.75 * np.exp(-dst / (0.022 * W)))[..., None]; m = box(e)[..., None]; im = im * (1 - m) + np.array([232, 228, 220], np.float32) * m; m = box(0)[..., None]; im = (im * (1 - m) + put(0.5, 0.5, sc, W / 2, oy, cv2.BORDER_REPLICATE) * m).astype(np.uint8)
        fr = cv2.addWeighted(im, max(0.0, al), fr, 1 - max(0.0, al), 0)
    return fr
def finish(fr, t, l):
    s = shot(t); fr = look(look(fr, C.get("look", {})), s.get("look", {})); z = s.get("zoom", 1)
    if isinstance(z, list): u = (t - s["from"]) / (s["to"] - s["from"]); z = z[0] + (z[1] - z[0]) * u * u * (3 - 2 * u)
    if z < 1: sys.exit("edit.json: zoom below 1 would show the edge of the picture")
    if z > 1: cx, cy = (min(max(s.get(k, 0.5) * d, d / 2 / z), d - d / 2 / z) for k, d in (("x", W), ("y", H))); fr = cv2.warpAffine(fr, np.float32([[z, 0, W / 2 - z * cx], [0, z, H / 2 - z * cy]]), (W, H), flags=cv2.INTER_CUBIC)
    if PS: fr = photo(fr, t)
    if l is not None: (x0, y0, x1, y1), c, k = l; fr = fr.copy(); fr[y0:y1, x0:x1] = (fr[y0:y1, x0:x1] * k + c + 0.5).astype(np.uint8)
    return fr
def sound(cuts, tmp):
    """Mix the layers that are on, then apply the same cuts and speeds as the picture (pitch kept)."""
    if not a.no_mix: subprocess.run(["bash", "build_audio.sh"], cwd=a.src, check=True, stdout=subprocess.DEVNULL)
    wav = os.path.join(a.src, "score.wav")
    if all(v == 1 for _, _, v in cuts) and len(cuts) == 1: return wav
    import soundfile as sf; y, sr = sf.read(wav, always_2d=True); out = []; g = int(0.008 * sr)
    for i, (p, q, v) in enumerate(cuts):
        s = y[int(p * sr):int(q * sr)].copy(); want = int(round((q - p) / v * sr))
        if not len(s): out.append(np.zeros((want, y.shape[1]))); continue
        if v != 1:
            sf.write(f"{tmp}/a.wav", s, sr); f, x = [], v
            while x > 2: f.append("atempo=2"); x /= 2
            while x < 0.5: f.append("atempo=0.5"); x *= 2
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f"{tmp}/a.wav", "-af", ",".join(f + [f"atempo={x}"]), f"{tmp}/b.wav"], check=True); s = sf.read(f"{tmp}/b.wav", always_2d=True)[0]
        s = np.pad(s[:want], ((0, max(0, want - len(s))), (0, 0)))
        if i: s[:g] *= np.linspace(0, 1, g)[:, None]
        if i < len(cuts) - 1: s[-g:] *= np.linspace(1, 0, g)[:, None]
        out.append(s)
    sf.write(f"{tmp}/score.wav", np.concatenate(out), sr); return f"{tmp}/score.wav"
if __name__ == "__main__":
    if a.still is not None:
        f = min(N - 1, int(a.still * FPS + 1e-4)); raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-ss", f"{max(0, (f - a.first - 0.4) / FPS):.4f}", "-i", a.clean, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
        Image.fromarray(finish(np.frombuffer(raw, np.uint8).reshape(H, W, 3), a.still, layer(a.still))).save(a.out); sys.exit()
    if a.part and SH: sys.exit("--part needs a film without shots (cuts / speeds)")
    T, cuts = times(); P0 = 0; tmp = tempfile.mkdtemp(); vf = ["-vf", f"scale={a.size}:-2"] if a.size else []
    if a.part: P0 = a.part[0]; T = T[P0:a.part[1]]; snd = ["-an"]; ss = ["-ss", f"{max(0, (P0 - a.first - 0.4) / FPS):.4f}"] if P0 > a.first else []
    else: snd = ["-i", sound(cuts, tmp), "-af", "volume=-1.2dB", "-c:a", "aac", "-b:a", "192k", "-shortest"]; ss = []
    rd = subprocess.Popen(["ffmpeg", "-loglevel", "error", *ss, "-i", a.clean, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE); buf = {}; got = P0 - 1
    def frame(i):
        global got
        while got < i:
            raw = rd.stdout.read(W * H * 3)
            if len(raw) < W * H * 3: sys.exit(f"the picture ended at frame {got} of {N}")
            got += 1; buf[got] = np.frombuffer(raw, np.uint8).reshape(H, W, 3); buf.pop(got - 3, None)
        return buf[i]
    wr = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", r, "-i", "-", *snd, *vf, "-c:v", "libx264", "-preset", a.preset, "-crf", a.crf, "-pix_fmt", "yuv420p", "-movflags", "+faststart", a.out], stdin=subprocess.PIPE); text = 0
    with mp.Pool(max(1, (os.cpu_count() or 2) - 2)) as pool:
        for t, l in zip(T, pool.imap(layer, T, chunksize=2)):
            p = t * FPS; i = min(N - 1, int(p + 1e-4)); u = p - i; s = shot(t); fr = frame(i)
            if s.get("speed", 1) < 1 and u > 0.04 and i + 1 < N and (i + 1) / FPS < s["to"]: fr = between(fr, frame(i + 1), u)
            wr.stdin.write(finish(fr, t, l).tobytes()); text += l is not None
    wr.stdin.close(); rc = wr.wait(); print(f"{a.out}: {len(T)} frames ({len(T) / FPS:.2f} s), text on {text}"); sys.exit(rc)
