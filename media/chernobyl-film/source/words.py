# Word time stamps of every voice take (faster-whisper small.en) -> vo/words_all.json {key: [[word, start, end], ...]}; words are then matched to the script's spelling
import json, sys, difflib, re, numpy as np, soundfile as sf, librosa
from faster_whisper import WhisperModel
asr = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=4); out = json.load(open("vo/words.json")) if len(sys.argv) > 1 else {}      # words.py key key: only these lines, the rest stays
n = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
import os
for l in json.load(open("script.json")):
    if not os.path.exists(f"vo/{l['key']}.wav") or (len(sys.argv) > 1 and l['key'] not in sys.argv[1:]): continue
    y, sr = sf.read(f"vo/{l['key']}.wav", dtype="float32"); segs, _ = asr.transcribe(np.asarray(librosa.resample(y, orig_sr=sr, target_sr=16000)), language="en", word_timestamps=True)
    H = [[w.word.strip(), float(w.start), float(w.end)] for s in segs for w in s.words]; W = l["text"].split(); D = len(y) / sr; T = [None] * len(W)
    for a, b, c in difflib.SequenceMatcher(None, [n(h[0]) for h in H], [n(w) for w in W], autojunk=False).get_matching_blocks():
        for i in range(c): T[b + i] = (H[a + i][1], H[a + i][2])
    i = 0
    while i < len(W):   # words heard differently: spread over the gap between their matched neighbours, by length
        if T[i] is None:
            j = i
            while j < len(W) and T[j] is None: j += 1
            a = T[i - 1][1] if i else (H[0][1] if H else 0); b = T[j][0] if j < len(W) else (H[-1][2] if H else D); L = [len(w) + 1 for w in W[i:j]]; t = a
            for k in range(i, j): d = (b - a) * L[k - i] / sum(L); T[k] = (t, t + d); t += d
            i = j
        else: i += 1
    out[l["key"]] = [[w, round(a, 3), round(b, 3)] for w, (a, b) in zip(W, T)]
json.dump(out, open("vo/words.json", "w"), indent=0); print({k: len(v) for k, v in out.items()})
