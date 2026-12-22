# Word time stamps of our own voice takes (faster-whisper small.en) → vo/words.json {key: [[word, start, end], ...]} (s from line start)
import json, soundfile as sf, librosa
from faster_whisper import WhisperModel
asr = WhisperModel("small.en", device="cpu", compute_type="int8")
L = json.load(open("vo/lines.json"))["lines"]; out = {}
for l in L:
    y, sr = sf.read(f"vo/{l['key']}.wav", dtype="float32")
    segs, _ = asr.transcribe(librosa.resample(y, orig_sr=sr, target_sr=16000), language="en", word_timestamps=True)
    out[l["key"]] = [[w.word.strip(), round(w.start, 3), round(w.end, 3)] for s in segs for w in s.words]
# what the recogniser spells differently from the script (times are kept)
for k, W in out.items():
    q = []
    for w in W:
        if q and w[0].startswith("%"): q[-1] = [q[-1][0] + w[0], q[-1][1], w[2]]
        elif q and q[-1][0].lower() == "super" and w[0].startswith("segments"): q[-1] = ["super" + w[0], q[-1][1], w[2]]
        elif q and q[-1][0].lower().startswith("orb") and w[0].lower().startswith(("transfer", ".com", "dot", "com")): q[-1] = ["orbitransfer.com.", q[-1][1], w[2]]
        else: q.append(w)
    for w in q:
        if w[0].lower().startswith("orb"): w[0] = "orbitransfer.com."
    if k == "q_future": q = [["could" if w[0] == "can" else w[0], *w[1:]] for w in q]
    if q: q[0][0] = q[0][0][0].upper() + q[0][0][1:]
    out[k] = q
json.dump(out, open("vo/words.json", "w"), indent=0)
print({k: len(v) for k, v in out.items()})
