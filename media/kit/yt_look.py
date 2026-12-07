# Look at a YouTube reference without downloading the video (YouTube blocks video downloads from cloud servers).
# Gets: title/description/chapters, the timeline preview frames (~every 2 s, 320x180) as numbered contact
# sheets with timestamps, and the captions as a timed transcript. For understanding only — never reuse.
#   pip install -U "yt-dlp[default]"      then      python3 media/kit/yt_look.py <url> <out_dir>
import json, os, re, subprocess, sys, time, urllib.request
from PIL import Image, ImageDraw

url, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
base = ["yt-dlp", "--js-runtimes", "node", "--skip-download", "--ignore-no-formats-error", "-o", os.path.join(out, "ref")]
for tries in range(3):
    subprocess.run(base + ["--write-info-json", url])
    if os.path.exists(os.path.join(out, "ref.info.json")): break
    time.sleep(15)
d = json.load(open(os.path.join(out, "ref.info.json")))
for tries in range(4):  # captions are rate-limited now and then (HTTP 429)
    r = subprocess.run(base + ["--write-subs", "--write-auto-subs", "--sub-langs", "en.*,en", "--sub-format", "vtt", url])
    if any(f.endswith(".vtt") for f in os.listdir(out)): break
    time.sleep(20 * (tries + 1))

# transcript
vtt = sorted(f for f in os.listdir(out) if f.endswith(".vtt"))
lines, last = [], ""
if vtt:
    for blk in open(os.path.join(out, vtt[0]), encoding="utf-8").read().split("\n\n"):
        m = re.search(r"(\d+):(\d+):(\d+)\.\d+ -->", blk)
        if not m: continue
        txt = " ".join(re.sub(r"<[^>]+>", "", l).strip() for l in blk.splitlines()[1:] if "-->" not in l).strip()
        if txt and txt != last and not last.endswith(txt):
            lines.append(f"[{int(m[1])*3600+int(m[2])*60+int(m[3]):>4}s] {txt}"); last = txt
open(os.path.join(out, "transcript.txt"), "w").write("\n".join(lines))

# preview frames -> contact sheets (4x3 frames per sheet, timestamped)
sb = sorted((f for f in d["formats"] if f["format_id"].startswith("sb")), key=lambda f: -(f.get("width") or 0))
frames = []
if sb:
    f = sb[0]; rows, cols, W, H = f["rows"], f["columns"], f["width"], f["height"]; t = 0.0
    per = d["duration"] / max(1, sum(rows * cols for _ in f["fragments"]))
    for i, fr in enumerate(f["fragments"]):
        p = os.path.join(out, f"sb_{i:03d}.jpg"); urllib.request.urlretrieve(fr["url"], p)
        im = Image.open(p).convert("RGB"); n = rows * cols
        step = fr.get("duration", per * n) / n
        for k in range(n):
            if t > d["duration"]: break
            frames.append((t, im.crop(((k % cols) * W, (k // cols) * H, (k % cols + 1) * W, (k // cols + 1) * H)))); t += step
        os.remove(p)
for s in range(0, len(frames), 12):
    sheet = Image.new("RGB", (4 * 320, 3 * 180))
    for j, (t, im) in enumerate(frames[s:s + 12]):
        im = im.resize((320, 180)); ImageDraw.Draw(im).text((4, 4), f"{int(t)//60}:{int(t)%60:02d}", fill="yellow")
        sheet.paste(im, ((j % 4) * 320, (j // 4) * 180))
    sheet.save(os.path.join(out, f"frames_{s // 12:02d}.jpg"), quality=88)
json.dump({"title": d.get("title"), "channel": d.get("channel"), "duration": d.get("duration"), "views": d.get("view_count"),
           "chapters": d.get("chapters"), "description": d.get("description")}, open(os.path.join(out, "about.json"), "w"), indent=1)
print(f"{d.get('title')} | {d.get('duration')} s | {len(frames)} frames in {(len(frames)+11)//12} sheets | {len(lines)} transcript lines")
