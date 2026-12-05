# two takes of a whispered "Tuesday" (the hero, then the dentist): spoken by Chatterbox, whisperised in absurd_sfx.py
import numpy as np, soundfile as sf, torch, librosa
from chatterbox.tts import ChatterboxTTS
torch.set_num_threads(4); tts = ChatterboxTTS.from_pretrained(device="cpu")
for name, seed, ex in [("tuesday_hero", 3, 0.7), ("tuesday_doc", 11, 0.9)]:
    torch.manual_seed(seed); w = tts.generate("Tuesday.", audio_prompt_path="kit/ref_george.wav", exaggeration=ex, cfg_weight=0.4, temperature=0.8).squeeze(0).numpy()
    y, idx = librosa.effects.trim(w, top_db=38); sf.write(f"sfx/{name}.wav", y / np.abs(y).max() * 0.9, tts.sr); print(name, len(y) / tts.sr)
