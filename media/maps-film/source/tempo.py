# Speeds the voice up a little (pitch kept, ffmpeg atempo) to the reference's pace, and rebuilds vo/lines.json.
# Raw takes stay in vo/raw/. Usage: python3 tempo.py 1.15 [gap]
import json, os, subprocess, sys, shutil
import soundfile as sf
K = float(sys.argv[1]); GAP = float(sys.argv[2]) if len(sys.argv) > 2 else 0.08
S = json.load(open("script.json")); os.makedirs("vo/raw", exist_ok=True)
at = 0.3; out = []
for l in S:
    k = l["key"]; raw = f"vo/raw/{k}.wav"
    if not os.path.exists(raw) or os.path.getmtime(f"vo/{k}.wav") > os.path.getmtime(raw) + 5: shutil.copy(f"vo/{k}.wav", raw)   # a new take from vo.py
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", raw, "-af", f"atempo={K}", f"vo/{k}.wav"], check=True)
    os.utime(raw)
    d = sf.info(f"vo/{k}.wav").duration
    out.append({"key": k, "text": l["text"], "dur": round(d, 3), "at": round(at, 3)}); at += d + GAP + l.get("hold", 0.0)
json.dump({"sr": 24000, "lines": out, "duration": round(at + 1.8, 2)}, open("vo/lines.json", "w"), indent=1)
print("duration", round(at + 1.8, 2))
