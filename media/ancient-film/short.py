# 2:30 vertical (1080x1920) cut of "Before Jobs Existed" for TikTok / Instagram Reels / Facebook Reels.
# Cuts the chosen VO lines (picture + full mix) out of the finished 1080p landscape film, joins them,
# frames them 9:16 (blurred fill, picture in the middle, "LIFE BEFORE JOBS" title on top, burned captions below).
#   python3 short.py <film-1080p.mp4> <workdir> <out.mp4>
import json, os, subprocess, sys

SRC, WD, OUT = sys.argv[1:4]
os.makedirs(WD, exist_ok=True)
D = json.load(open(os.path.join(os.path.dirname(__file__), "source/vo/lines.json")))
L = D["lines"]; IDX = {l["key"]: i for i, l in enumerate(L)}
KEYS = ("a1 a2 a5 a6 a8 a9 b2 b3 b4 b6 b8 b9 b10 e2 e5 e8 e10 e13 f1 f2 g6 g7 "
        "j3 j6 j7 j8 k4 k7 l4 l5 l7").split()
LEAD, TAIL = 0.25, 0.35

def run(*a): subprocess.run(a, check=True)

segs, t = [], 0.0
for k in KEYS:
    l = L[IDX[k]]; nxt = L[IDX[k] + 1]["at"] if IDX[k] + 1 < len(L) else D["duration"]
    s = l["at"] - LEAD; e = min(l["at"] + l["dur"] + TAIL, nxt - LEAD - 0.04)  # never show the next shot's first frames
    segs.append((k, s, e, t, l)); t += e - s
print("short length", round(t, 1), "s,", len(segs), "lines")

# 1) cut each line (re-encode: frame-exact), tiny audio fades so the joins don't click
lst = open(os.path.join(WD, "list.txt"), "w")
for i, (k, s, e, _, _) in enumerate(segs):
    f = os.path.join(WD, f"s{i:02d}.mp4"); d = e - s
    run("ffmpeg", "-y", "-loglevel", "error", "-ss", f"{s:.3f}", "-i", SRC, "-t", f"{d:.3f}",
        "-af", f"afade=t=in:d=0.04,afade=t=out:st={d - 0.06:.3f}:d=0.06", "-r", "30",
        "-c:v", "libx264", "-preset", "fast", "-crf", "14", "-pix_fmt", "yuv420p", "-c:a", "pcm_s16le", f.replace(".mp4", ".mov"))
    lst.write(f"file '{os.path.abspath(f.replace('.mp4', '.mov'))}'\n")
lst.close()
JOIN = os.path.join(WD, "join.mov")
run("ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", os.path.join(WD, "list.txt"), "-c", "copy", JOIN)

# 2) captions (3-word chunks timed by letters) + title, as ASS
def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); return f"{h}:{m:02d}:{x % 60:05.2f}"
ass = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "WrapStyle: 0", "",
       "[V4+ Styles]",
       "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
       "Style: Title,Inter Black,150,&H001AE2FF,&H000000FF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,11,7,8,40,40,190,1",
       "Style: Cap,Inter Black,78,&H00FFFFFF,&H000000FF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,8,4,8,60,60,1370,1",
       "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
       f"Dialogue: 0,{ts(0)},{ts(t)},Title,,0,0,0,,LIFE BEFORE\\NJOBS"]
for k, s, e, t0, l in segs:
    words = l["text"].split(); chunks = [" ".join(words[i:i + 3]) for i in range(0, len(words), 3)]
    tot = sum(len(c) + 2 for c in chunks); a = t0 + LEAD
    for c in chunks:
        d = l["dur"] * (len(c) + 2) / tot
        ass.append(f"Dialogue: 0,{ts(a)},{ts(min(a + d, t0 + e - s))},Cap,,0,0,0,,{c.upper()}"); a += d
open(os.path.join(WD, "caps.ass"), "w").write("\n".join(ass) + "\n")

# 3) 9:16 frame: blurred fill + picture (1280x720 → centre 1080x720) + title + captions
fc = ("[0:v]split[a][b];[a]scale=-2:1920,crop=1080:1920,boxblur=28:2,eq=brightness=-0.22:saturation=0.8[bg];"
      "[b]scale=1280:720,crop=1080:720[fg];[bg][fg]overlay=0:590,"
      f"ass={os.path.join(WD, 'caps.ass')}[v]")
run("ffmpeg", "-y", "-loglevel", "error", "-i", JOIN, "-filter_complex", fc, "-map", "[v]", "-map", "0:a",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30",
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", OUT)
print("wrote", OUT)
