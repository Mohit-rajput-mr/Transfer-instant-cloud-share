#!/tmp/cb/bin/python
# Builds the portrait short's voice track from this film's raw takes: the lines marked "short" in script.json, a bit
# faster (atempo), tighter holds. Writes ../../ai-chip-film-short/source/vo/{key}.wav + lines.json. Usage: python3 short_vo.py [tempo]
import json, os, subprocess, sys
import soundfile as sf
K = float(sys.argv[1]) if len(sys.argv) > 1 else 1.12
D = "../../ai-chip-film-short/source/vo"; os.makedirs(D, exist_ok=True)
at = 0.3; out = []
for l in json.load(open("script.json")):
    if not l.get("short"): continue
    k = l["key"]
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f"vo/raw/{k}.wav", "-af", f"atempo={K}", f"{D}/{k}.wav"], check=True)
    d = sf.info(f"{D}/{k}.wav").duration
    out.append({"key": k, "text": l["text"], "dur": round(d, 3), "at": round(at, 3)}); at += d + 0.1 + min(0.25, l.get("hold", 0.0))
json.dump({"sr": 24000, "lines": out, "duration": round(at + 1.6, 2)}, open(f"{D}/lines.json", "w"), indent=1)
print("short duration", round(at + 1.6, 2))
