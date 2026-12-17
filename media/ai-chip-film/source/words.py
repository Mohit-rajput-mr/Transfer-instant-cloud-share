# Word time stamps of our own voice takes (faster-whisper small.en) → vo/words.json {key: [[word, start, end], ...]} (s from line start)
import json, soundfile as sf, librosa
from faster_whisper import WhisperModel
asr = WhisperModel("small.en", device="cpu", compute_type="int8")
L = json.load(open("vo/lines.json"))["lines"]; out = {}
for l in L:
    y, sr = sf.read(f"vo/{l['key']}.wav", dtype="float32")
    segs, _ = asr.transcribe(librosa.resample(y, orig_sr=sr, target_sr=16000), language="en", word_timestamps=True)
    out[l["key"]] = [[w.word.strip(), round(w.start, 3), round(w.end, 3)] for s in segs for w in s.words]
json.dump(out, open("vo/words.json", "w"), indent=0)
print({k: len(v) for k, v in out.items()})
