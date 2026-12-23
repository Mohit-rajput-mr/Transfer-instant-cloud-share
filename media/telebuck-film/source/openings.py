# Two more openings for the wide film, made from finished frames (nothing is rendered again), to test which one keeps people watching:
#   A  the film itself ............ "In 2020, England lost track of nearly 16,000 Covid cases."
#   B  the case first ............. "This order is about to disappear. Five suspects."  (telebuck-film-open's render) -> Tuesday, 9 a.m.
#   C  the dare first ............. "Don't take our word for it … try to lose it."      (this film's p_try)          -> the case
#   python openings.py b|c <wide clean.mp4> <wide ov dir> <out dir> [<opening clean.mp4> <opening ov dir>]
# Writes <out dir>/src (a film folder with its own voice times, so captions, effects and music are rebuilt for it), clean.mp4 and ov/.
import glob, json, math, os, subprocess, sys
import soundfile as sf
which, clean, ovd, out = sys.argv[1:5]; HERE = os.path.dirname(os.path.abspath(__file__)); FPS = 25; src = os.path.join(out, "src"); os.makedirs(os.path.join(src, "vo"), exist_ok=True)
L = json.load(open(os.path.join(HERE, "vo/lines.json"))); WD = json.load(open(os.path.join(HERE, "vo/words.json"))); A = {l["key"]: l for l in L["lines"]}; fr = lambda t: math.ceil(t * FPS - 1e-6)
ov = lambda d: {int(k): v for f in glob.glob(os.path.join(d, "**", "ov_*.json"), recursive=True) for k, v in json.load(open(f)).items()}
link = lambda a, b: (os.path.lexists(b) and os.remove(b), os.symlink(os.path.abspath(a), b))
for f in ("comp.py", "sfx.py", "make_events.py", "build_audio.sh", "edit.json", "kit", "fonts", "tfonts", "logo.png"): link(os.path.join(HERE, f), os.path.join(src, f))
wide = ov(ovd)
if which == "b":
    hook = json.load(open(os.path.join(HERE, "../../telebuck-film-short/source/vo/lines.json")))["lines"][0]; n = json.load(open(os.path.join(HERE, "../../telebuck-film-open/source/render.json")))["limit"]
    head, hov, ha, first, rest = sys.argv[5], ov(sys.argv[6]), 0, dict(hook), "m_tue"
else:   # the dare, without its first word ("But")
    t = A["p_try"]["at"] + WD["p_try"][1][1]; ha = fr(t); n = fr(A["a_end"]["at"]) - ha; cut = ha / FPS - A["p_try"]["at"]; y, sr = sf.read(os.path.join(HERE, "vo/p_try.wav")); y = y[int(cut * sr):]; k = int(0.012 * sr); y[:k] *= [i / k for i in range(k)]
    head, hov, rest = clean, wide, "m_case"; first = {"key": "c_try", "text": "Don't take our word for it. Open the demo. Type in an order. And try to lose it.", "at": 0.0, "dur": round(len(y) / sr, 3)}; sf.write(os.path.join(src, "vo/c_try.wav"), y, sr, subtype="PCM_16"); WD["c_try"] = [[w, max(0, a - cut), b - cut] for w, a, b in WD["p_try"][1:]]
b = fr(A[rest]["at"]); sh = (n - b) / FPS; lines = [first] + [{**l, "at": round(l["at"] + sh, 3)} for l in L["lines"] if l["at"] >= A[rest]["at"] - 1e-6]
json.dump({"sr": L["sr"], "lines": lines, "duration": round(L["duration"] + sh, 2)}, open(os.path.join(src, "vo/lines.json"), "w"), indent=1); json.dump(WD, open(os.path.join(src, "vo/words.json"), "w"))
for l in lines:
    if l["key"] != "c_try": link(os.path.join(HERE, "../../telebuck-film-short/source/vo" if l["key"] == "m_hook" else "vo", l["key"] + ".wav"), os.path.join(src, "vo", l["key"] + ".wav"))
os.makedirs(os.path.join(out, "ov"), exist_ok=True); mv = lambda v, d: [{**x, "t0": x["t0"] + d, "t1": x["t1"] + d} for x in v]   # titles fade by film time, so their times move with their frames
O = {f: mv(hov.get(f + ha, []), -ha / FPS) for f in range(n)}; O.update({f - b + n: mv(v, sh) for f, v in wide.items() if f >= b}); assert all(x["t0"] <= f / FPS + 0.05 and f / FPS <= x["t1"] + 0.05 for f, v in O.items() for x in v), "a title is outside its own time"; json.dump(O, open(os.path.join(out, "ov/ov_all.json"), "w"))
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", head, "-i", clean, "-filter_complex", f"[0:v]trim=start_frame={ha}:end_frame={ha + n},setpts=PTS-STARTPTS[a];[1:v]trim=start_frame={b},setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1[v]", "-map", "[v]", "-r", str(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-pix_fmt", "yuv420p", os.path.join(out, "clean.mp4")], check=True)
if which == "c":   # the dare opens on a title too (house rule: the first frame works as a thumbnail)
    E = json.load(open(os.path.join(HERE, "edit.json"))); E["titles"] = [{"text": "TRY TO LOSE IT", "t0": 0.0, "t1": min([x["t0"] for f in range(n) for x in O[f]] + [n / FPS]) - 0.1, "y": 120, "px": 150}] + E["titles"]; os.remove(os.path.join(src, "edit.json")); json.dump(E, open(os.path.join(src, "edit.json"), "w"), indent=1)
print(which, "opening", n, "frames, film", round(L["duration"] + sh, 1), "s")
