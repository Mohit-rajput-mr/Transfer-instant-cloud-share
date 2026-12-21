# Crowd voices for the park panic: each line is one person (Chatterbox, two base voices, then a pitch + formant shift so
# every voice is its own man / woman / teen). Our own lines. Writes vo/crowd/NN.wav (24 kHz mono) + vo/crowd/crowd.json.
import json, os, numpy as np, soundfile as sf, librosa, copy
from chatterbox.tts import ChatterboxTTS
tts = ChatterboxTTS.from_pretrained(device="cpu"); C0 = copy.deepcopy(tts.conds)
G = "kit/ref_george.wav"
# (text, base voice, semitones, formant resample factor, exaggeration)
L = [("Oh my god! Run! RUN!", G, -2, 1.0, 1.6), ("Is that a flamingo?!", "default", 0, 1.0, 1.4),
     ("AAAAAAH!", "default", 3, 1.08, 2.0), ("Get inside! Get inside now!", G, 1, 0.97, 1.7),
     ("Where is my dog?!", "default", -2, 0.95, 1.5), ("It's pink! Why is it pink?!", G, 4, 1.06, 1.8),
     ("Nooooo!", G, -4, 0.93, 2.0), ("Somebody call nine one one!", "default", 2, 1.04, 1.6),
     ("Move! Move! Move!", G, 0, 1.0, 1.9), ("Mommy!", "default", 6, 1.12, 2.0),
     ("I just bought this house!", G, 2, 1.03, 1.6), ("AAAH! AAAH!", G, -1, 0.98, 2.0),
     ("Not the flamingo!", "default", -3, 0.94, 1.7), ("Run for the hills!", G, 5, 1.08, 1.8),
     ("Oh no, no, no, no!", "default", 1, 1.02, 1.8), ("Take cover!", G, -3, 0.95, 1.9)]
meta = []
for i, (txt, vp, st, fm, ex) in enumerate(L):
    if vp == "default": tts.conds = copy.deepcopy(C0)
    w = tts.generate(txt, audio_prompt_path=None if vp == "default" else vp, exaggeration=ex, cfg_weight=0.3, temperature=0.9)
    y = w.squeeze().numpy().astype(np.float32); sr = tts.sr
    if st: y = librosa.effects.pitch_shift(y, sr=sr, n_steps=st)
    if fm != 1.0: y = librosa.resample(y, orig_sr=sr, target_sr=int(sr / fm)); y = librosa.effects.pitch_shift(y, sr=sr, n_steps=-12 * np.log2(fm))
    y = y / (np.abs(y).max() + 1e-9) * 0.9
    f = f"vo/crowd/{i:02d}.wav"; sf.write(f, y, sr); meta.append(dict(f=f, text=txt, dur=len(y) / sr)); print(i, txt, round(len(y) / sr, 2), flush=True)
json.dump(meta, open("vo/crowd/crowd.json", "w"), indent=1)
