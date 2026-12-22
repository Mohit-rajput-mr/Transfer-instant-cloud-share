# Lays the narrator's takes on the film's timeline (after kit/vo.py + words.py): the hook take is cut at its own pause so she
# has time to eat between the question and "does she turn blue?"; the narration ends on "TSAR FLAMBOMBA!" (owner 2026-12-22:
# no script after that, the lift-off / drop / cloud play on sound alone). Writes vo/lines.json, vo/words.json, script.json order.
import json, os, soundfile as sf, numpy as np
CUT = 2.52   # s in the hook take, in the silence before "Does"
w = json.load(open("vo/words.json")); src = "vo/hook_full.wav"
if not os.path.exists(src): os.rename("vo/hook.wav", src); json.dump(w["hook"], open("vo/hook_full.json", "w"))
hw = json.load(open("vo/hook_full.json")); y, sr = sf.read(src); c = int(CUT * sr); f = int(0.02 * sr)
a, b = y[:c].copy(), y[c:].copy(); a[-f:] *= np.linspace(1, 0, f); b[:f] *= np.linspace(0, 1, f); sf.write("vo/hook.wav", a, sr, subtype="PCM_16"); sf.write("vo/blue.wav", b, sr, subtype="PCM_16")
fix = {"flamingo...": "flamingo", "Nothing": "nothing", "Nope,": "Nope!", "Does": "Does"}
w["hook"] = [[fix.get(t, t), p, q] for t, p, q in hw if p < CUT]; w["blue"] = [[t, round(p - CUT, 3), round(q - CUT, 3)] for t, p, q in hw if p >= CUT]
if not os.path.exists("vo/tsar_full.wav"): os.rename("vo/tsar.wav", "vo/tsar_full.wav")
y, sr = sf.read("vo/tsar_full.wav"); g = int(0.012 * sr); parts, p0 = [], 0
for a_, b_ in ((2.02, 2.20), (2.76, 2.98), (3.93, 9.0)):   # silent stretches of the take
    q = y[p0:int(a_ * sr)].copy(); q[-g:] *= np.linspace(1, 0, g); parts.append(q); p0 = int(b_ * sr)
if p0 < len(y): parts.append(y[p0:])
sf.write("vo/tsar.wav", np.concatenate(parts), sr, subtype="PCM_16"); w["tsar"] = [["She'd", 0.0, 0.4], ["become", 0.4, 0.78], ["the", 0.78, 1.10], ["TSAR", 1.14, 1.92], ["FLAMBOMBA!", 2.07, 3.50]]
w["grey"] = [[fix.get(t, t), p, q] for t, p, q in w["grey"]]
AT = [("hook", 0.30), ("blue", 5.35), ("grey", 7.25), ("food", 10.20), ("bomb", 15.00), ("tsar", 20.15)]; END = 33.4
TXT = {"hook": "Feed a flamingo nothing but blueberries...", "blue": "Does she turn blue?", "grey": "Nope! Every flamingo hatches grey.", "food": "All that pink comes from shrimp, packed with pigments called carotenoids.", "bomb": "So if a flamingo gobbled up a hydrogen bomb...", "tsar": "She'd become the TSAR FLAMBOMBA!"}
lines = [{"key": k, "text": TXT[k], "dur": round(sf.info(f"vo/{k}.wav").duration, 3), "at": t} for k, t in AT]
json.dump({"sr": sr, "lines": lines, "duration": END - 0.55}, open("vo/lines.json", "w"), indent=1); json.dump({k: w[k] for k, _ in AT}, open("vo/words.json", "w"))
for l in lines: print(l["key"], l["at"], round(l["at"] + l["dur"], 2), [(x[0], round(l["at"] + x[1], 2)) for x in w[l["key"]]])
