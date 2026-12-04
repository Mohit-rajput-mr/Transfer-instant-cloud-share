# Re-times the voice to a target film length (owner 2026-12-04: "speed up to 2:30"). From the untouched takes in vo/raw:
# trims the silence at both ends, shortens long pauses inside a line, time-stretches with rubberband (pitch kept), and
# scales the script's gaps. Writes vo/<key>.wav + vo/lines.json (same format as kit/vo.py), so story.js and sand_score.py
# follow the new timing.   Run:  python3 vo_retime.py 150      (needs numpy, ffmpeg with rubberband)
import json, sys, wave, subprocess, os
import numpy as np

TARGET = float(sys.argv[1]) if len(sys.argv) > 1 else 150.0
GAPK, GAPMIN, START, TAIL = 0.45, 0.25, 0.35, 1.8
S = json.load(open("script.json"))


def read(p):
    w = wave.open(p); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32) / 32768
    return x, sr


def tighten(x, sr, squeeze=True):
    e = np.convolve(np.abs(x), np.ones(480) / 480, "same"); idx = np.where(e > 0.01)[0]
    a, b = max(0, idx[0] - int(0.03 * sr)), min(len(x), idx[-1] + int(0.16 * sr)); x, e = x[a:b], e[a:b]
    out, i, n = [], 0, len(x); quiet = e < 0.006
    while i < n:                                   # pauses longer than 0.25 s keep 0.12 s + 40 % of the rest
        if quiet[i]:
            j = i
            while j < n and quiet[j]: j += 1
            run = j - i
            if squeeze and run > 0.25 * sr:
                keep = int(0.12 * sr + (run - 0.12 * sr) * 0.4); h = keep // 2
                seg = np.concatenate([x[i:i + h], x[j - (keep - h):j]]); f = min(240, h)
                if f > 0: seg[h - f:h] *= np.linspace(1, 0, f); seg[h:h + f] *= np.linspace(0, 1, f)
                out.append(seg)
            else: out.append(x[i:j])
            i = j
        else:
            j = i
            while j < n and not quiet[j]: j += 1
            out.append(x[i:j]); i = j
    return np.concatenate(out)


speech = {}
for l in S:
    x, sr = read(f"vo/raw/{l['key']}.wav"); speech[l["key"]] = (x if l["key"] == "d2" else tighten(x, sr), sr)   # d2: any trim turns "AND gate" into "AND guide"
SLOW = {"c4": 1.1, "d2": 1.25, "i2": 1.2}          # lines the recogniser could not hear clearly at the full tempo (fixed tempo)
GK = lambda k: 0.75 if k[0] == "a" else 0.6 if k == "k4" else GAPK     # act A and the finale keep more room to breathe
G = sum(max(GAPMIN, l["gap"] * GK(l["key"])) for l in S[:-1])
VF = sum(len(speech[k][0]) / speech[k][1] / t for k, t in SLOW.items()); V = sum(len(x) / sr for k, (x, sr) in speech.items() if k not in SLOW)
TEMPO = V / (TARGET - START - TAIL - G - VF)
print(f"speech {V:.1f}s gaps {G:.1f}s → tempo {TEMPO:.3f}")
tmp = "/tmp/vo_rt"; os.makedirs(tmp, exist_ok=True)
lines, at = [], START
for i, l in enumerate(S):
    x, sr = speech[l["key"]]; k = l["key"]
    with wave.open(f"{tmp}/{k}.wav", "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{tmp}/{k}.wav", "-af", f"rubberband=tempo={SLOW.get(k, TEMPO):.4f}:transients=mixed:window=standard:formant=preserved:pitchq=quality",
                    "-ar", str(sr), "-ac", "1", f"vo/{k}.wav"], check=True)
    d = wave.open(f"vo/{k}.wav"); dur = d.getnframes() / d.getframerate()
    lines.append({"key": k, "text": l["text"], "dur": round(dur, 3), "at": round(at, 3)})
    at += dur + (max(GAPMIN, l["gap"] * GK(k)) if i < len(S) - 1 else 0)
json.dump({"sr": sr, "lines": lines, "duration": round(at + TAIL, 2), "tempo": round(TEMPO, 4)}, open("vo/lines.json", "w"), indent=1)
print("duration", round(at + TAIL, 2))
