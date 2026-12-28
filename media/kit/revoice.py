# Change one spoken line of a finished film without touching the picture (owner 2026-12-22): new words, or the same words said
# differently. Makes the new take in the house voice (kit/vo.py, checked by the speech recogniser), times every word so the
# captions follow by themselves, and fits it into the line's place in the film. Then run kit/edit.py to put the film together again.
#   cd <film>/source && /tmp/cb/bin/python kit/revoice.py <key> ["new words"] [--say "how to say it"] [--emo 1.0] [--seed 3]
# The picture keeps the timing it was rendered with (vo/lock_*.json): the shots and their sound effects never move.
import argparse, difflib, json, os, shutil, subprocess, sys, tempfile
os.environ.setdefault("HF_HUB_OFFLINE", "1")   # the voice and the recogniser are on this machine (first time on a new one: HF_HUB_OFFLINE=0)
import numpy as np, soundfile as sf, librosa
A = argparse.ArgumentParser(); A.add_argument("key"); A.add_argument("text", nargs="?"); A.add_argument("--say"); A.add_argument("--emo", type=float); A.add_argument("--seed", default="0"); a = A.parse_args()
D = json.load(open("vo/lines.json")); W = json.load(open("vo/words.json")); S = {l["key"]: l for l in json.load(open("script.json"))}; L = D["lines"]
i = next((n for n, l in enumerate(L) if l["key"] == a.key), None)
if i is None: sys.exit(f"no line '{a.key}'; the lines are: " + ", ".join(f"{l['key']} = {l['text']}" for l in L))
for n in ("lines", "words"):   # what the picture was rendered with
    if not os.path.exists(f"vo/lock_{n}.json"): shutil.copy(f"vo/{n}.json", f"vo/lock_{n}.json")
ln = L[i]; text = a.text or ln["text"]; say = a.say or (S.get(a.key, {}).get("say") if text == ln["text"] else None)
job = {"key": a.key, "text": text, "emo": a.emo or S.get(a.key, {}).get("emo", 0.95), "gap": 0.2, **({"say": say} if say else {}), **({"voice": S[a.key]["voice"]} if "voice" in S.get(a.key, {}) else {})}
with tempfile.TemporaryDirectory(dir="vo") as T:
    os.makedirs(f"{T}/vo"); os.symlink(os.path.realpath("kit"), f"{T}/kit"); [os.symlink(os.path.realpath(x), f"{T}/{x}") for x in ("voices",) if os.path.exists(x)]; json.dump([job], open(f"{T}/script.json", "w"))
    subprocess.run([sys.executable, "kit/vo.py", a.key], cwd=T, check=True, env={**os.environ, "SEED": a.seed}); y, sr = sf.read(f"{T}/vo/{a.key}.wav")
end = L[i + 1]["at"] if i + 1 < len(L) else D["duration"]; room = max(end - ln["at"] - 0.10, ln["dur"]); k = len(y) / sr / room
if k > 1.12: sys.exit(f"'{text}' takes {len(y) / sr:.1f} s and the film has {room:.1f} s there: use fewer words (nothing was changed)")
if k > 1: y = librosa.effects.time_stretch(y, rate=k)   # up to 12% faster: not heard as a change
from faster_whisper import WhisperModel
seg, _ = WhisperModel("small.en", device="cpu", compute_type="int8").transcribe(librosa.resample(y.astype(np.float32), orig_sr=sr, target_sr=16000), language="en", word_timestamps=True)
H = [(w.word.strip(), float(w.start), float(w.end)) for s in seg for w in s.words]; R = text.split(); n_ = lambda s: "".join(c for c in s.lower() if c.isalnum())
# the captions show OUR spelling, at the times the recogniser heard; words it wrote differently share the gap between their neighbours
T_ = [None] * len(R)
for m in difflib.SequenceMatcher(None, [n_(r) for r in R], [n_(h[0]) for h in H], autojunk=False).get_matching_blocks():
    for q in range(m.size): T_[m.a + q] = H[m.b + q][1:]
j = 0
while j < len(R):
    if T_[j]: j += 1; continue
    e = j
    while e < len(R) and not T_[e]: e += 1
    t0 = T_[j - 1][1] if j else (H[0][1] if H else 0.0); t1 = T_[e][0] if e < len(R) else (max(H[-1][2], t0 + 0.2) if H else len(y) / sr); c = np.cumsum([0] + [len(n_(r)) + 1 for r in R[j:e]]); c = t0 + (t1 - t0) * c / c[-1]
    for q in range(j, e): T_[q] = (float(c[q - j]), float(c[q - j + 1]))
    j = e
if os.path.exists(f"vo/{a.key}.wav"): shutil.copy(f"vo/{a.key}.wav", f"vo/{a.key}_before.wav")
sf.write(f"vo/{a.key}.wav", y, sr, subtype="PCM_16"); ln.update(text=text, dur=round(len(y) / sr, 3)); W[a.key] = [[r, round(p, 3), round(q, 3)] for r, (p, q) in zip(R, T_)]
json.dump(D, open("vo/lines.json", "w"), indent=1); json.dump(W, open("vo/words.json", "w"))
if a.key in S: S[a.key].update({k_: v for k_, v in job.items() if k_ not in ("key", "gap")}); json.dump(list(S.values()), open("script.json", "w"), indent=1)
print(f"{a.key}: {ln['dur']} s at {ln['at']} s", W[a.key])
