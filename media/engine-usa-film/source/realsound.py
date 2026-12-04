# REAL SOUND (owner 2026-12-04: "each sound must be the exact sound of that vehicle", "sync each fire beat with each piston").
# Every engine section is a real recording of that vehicle (Freesound, CC0 / CC BY: sounds/sources.json + CREDITS).
# This script cuts each section from its recording, finds every combustion bang in it (beat tracking) and writes sync.json:
# the bang times drive the crank angle in story.js, so cylinder k flashes on the very frame its bang is heard.
# The section ends on three real exhaust pops ("ta-ta-ta") with a flame from the exhaust outlet on each one.
# Run: python3 realsound.py  (needs numpy, scipy, ffmpeg)  → score.wav, sync.json, vo/lines.json (duration)
import json, subprocess, sys, numpy as np
from scipy import signal

SR = 48000; AS = 4000                       # output rate; analysis rate for the beat tracker
T0, FIN = 0.0, 7.0                          # sections start at 0 (the title is an overlay on engine 1), finale = all engines together
J = json.loads(subprocess.run(["node", "engines_json.cjs"], capture_output=True, text=True, check=True).stdout); E = J["E"]
# key: recording, pieces (s), firing window inside the section (s from its start; None = whole), pops from ("own" / "car" / "plane")
SEG = {
  "single":   ("450016", [(0.0, 44.0)], None, "car"),
  "vtwin":    ("502690", [(6.0, 19.8), (158.9, 161.6)], (0.0, 14.0), "car"),
  "i6d":      ("610771", [(0.0, 10.5)], (2.9, 10.5), "car"),
  "rotary":   ("205509", [(0.0, 11.5)], None, "car"),
  "flat4":    ("810715", [(5.0, 40.0)], None, "plane"),
  "radial36": ("142900", [(8.0, 20.5)], None, "plane"),
  "radial7":  ("437727", [(34.0, 45.5)], None, "plane"),
  "vette":    ("360451", [(15.0, 27.0)], None, "car"),
  "gt500":    ("205509", [(0.0, 11.5)], None, "car"),
  "sherman":  ("368670", [(3.0, 14.0)], (2.05, 11.0), "car"),
  "radial9":  ("391515", [(5.0, 16.5)], None, "plane"),
  "v12":      ("143561", [(9.0, 20.5)], None, "plane"),
  "radial14": ("142887", [(14.0, 25.5)], None, "plane"),
  "v16":      ("135700", [(13.0, 25.0)], None, "car"),
  "radial18": ("142900", [(8.0, 20.5)], None, "plane"),
  "jawa":     ("255703", [(1.5, 20.0)], None, "car"),
  "rotax":    ("369482", [(0.0, 27.0)], None, "plane"),
  "deltic":   ("433655", [(5.0, 60.0)], None, "car"),
}
# rpm range per section (from the spectrum's harmonic lines + the type's real figures): keeps the tracker off octave errors
RPM = {"jawa": (1300, 5500), "rotax": (1400, 5800), "duke": (900, 4500), "deltic": (600, 1500), "single": (1000, 6500), "rotary": (800, 8000), "flat4": (1200, 2700), "radial36": (500, 2600), "vtwin": (750, 3600), "i6d": (550, 1100), "radial7": (1600, 2200), "vette": (600, 6000), "gt500": (650, 6250),
       "sherman": (450, 900), "radial9": (1900, 2500), "v12": (2300, 3100), "radial14": (2100, 2700), "v16": (700, 1000), "radial18": (500, 1500)}
POPSRC = {"car": ("123717", None), "plane": ("437744", None)}
XF = 0.06; TAIL = 1.25                      # crossfade between pieces; the last TAIL s: engine lifts, then ta-ta-ta


def load(i, sr=SR):
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", f"sounds/{i}.ogg", "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(np.float64)


def cut(x, pieces):
    out = None; n = int(XF * SR)
    for a, b in pieces:
        p = x[int(a * SR):int(b * SR)].copy()
        if out is None: out = p; continue
        r = np.linspace(0, 1, n); out[-n:] = out[-n:] * np.sqrt(1 - r) + p[:n] * np.sqrt(r); out = np.concatenate([out, p[n:]])
    return out


def bandpass(x, lo, hi, sr):
    return signal.sosfiltfilt(signal.butter(4, [lo, hi], "bandpass", fs=sr, output="sos"), x)


def pops_from(i):
    """isolated loud transients in a backfire recording → list of 0.4 s clips (strongest first)"""
    x = load(i); e = np.sqrt(np.convolve(x ** 2, np.ones(96) / 96, "same")); bg = signal.medfilt(e[::48], 201).repeat(48)[:len(e)] + 1e-5
    r = e / bg; pk, pr = signal.find_peaks(r, height=6, distance=int(0.25 * SR)); order = np.argsort(-pr["peak_heights"])
    clips = []
    for k in order[:40]:
        a = pk[k] - int(0.012 * SR); seg = x[a:a + int(0.4 * SR)]
        if a < 0 or len(seg) < int(0.4 * SR): continue
        clips.append(seg * np.exp(-np.arange(len(seg)) / (0.09 * SR)) / (np.abs(seg).max() + 1e-9))
    return clips


def track(x, key, fwin):
    """bang times (s) inside fwin: average bang period by YIN in the engine's rpm range, then dynamic-programming beat tracking"""
    e = E[key]; n = len(e["fire"]); per_rev = n / (e["cyc"] / 360)                      # bangs per crank revolution
    fmin, fmax = RPM[key][0] / 60 * per_rev, RPM[key][1] / 60 * per_rev
    y = signal.resample_poly(x, AS, SR); y = bandpass(y, 15, min(AS / 2 - 50, 1500), AS)
    slow = fmax < 70                                     # slow engines: track the pulse ENVELOPE (the waveform rings at the pipe's resonance)
    unit = 2 if key == "vtwin" else 1                    # the uneven V-twin repeats every 2 bangs: track the cycle, split it 315/405
    env = np.convolve(np.abs(y), np.ones(int(0.005 * AS)) / int(0.005 * AS), "same")
    z = (env - np.convolve(env, np.ones(int(0.15 * AS)) / int(0.15 * AS), "same")) if slow else bandpass(y, max(15, fmin * 0.6), min(AS / 2 - 50, fmax * 3), AS)
    a0, a1 = (int(fwin[0] * AS), int(fwin[1] * AS)); hop = int(0.02 * AS); W = int((0.6 if slow else 0.3) * AS)
    lmin, lmax = int(AS * unit / fmax), int(np.ceil(AS * unit / fmin)); per = []
    for c in range(a0, a1, hop):
        w = z[max(0, c - W // 2):c + W // 2]
        if len(w) < W // 2 or lmax >= len(w) - 1: per.append(per[-1] if per else lmax / unit); continue
        d = np.array([np.sum((w[:-L] - w[L:]) ** 2) for L in range(1, lmax + 1)]); cm = d * np.arange(1, lmax + 1) / (np.cumsum(d) + 1e-12)   # YIN
        cand = np.arange(lmin - 1, lmax); v = cm[cand]; L = cand[np.argmin(v)] + 1
        for q in (3, 2):                                                               # prefer a sub-multiple only if it is as good
            Lq = int(round(L / q))
            if Lq >= lmin and cm[Lq - 1] <= v.min() + 0.04: L = Lq; break
        per.append(L / unit)
    per = signal.medfilt(signal.medfilt(np.array(per, float), 9), 15); tp = a0 + np.arange(len(per)) * hop
    T = np.interp(np.arange(len(y)), tp, per)
    # onset strength: rectified pressure pulse (slow engines: the envelope's rise)
    o = np.maximum(0, np.diff(np.convolve(env, np.ones(int(0.003 * AS)) / int(0.003 * AS), "same"), prepend=0)) if slow else np.maximum(0, z)
    o = o / (o[a0:a1].std() + 1e-12); lam = 4.0
    best = np.full(len(y), -1e9); prev = np.full(len(y), -1, int); best[a0] = o[a0]
    for t in range(a0 + 1, a1):
        Tt = T[t]; p0, p1 = int(t - 1.45 * Tt), int(t - 0.6 * Tt) + 1
        if p1 <= a0: best[t] = o[t]; continue
        p0 = max(a0, p0); ps = np.arange(p0, p1); sc = best[p0:p1] - lam * np.log((t - ps) / Tt) ** 2
        j = np.argmax(sc); best[t] = o[t] + sc[j]; prev[t] = ps[j]
    t = a1 - 1 - int(np.argmax(best[a1 - int(per[-1]) - 1:a1][::-1])); beats = []
    while t >= a0 and t != -1: beats.append(t); t = prev[t]
    return np.array(beats[::-1]) / AS, per


def main():
    keys = J["ORDER"]; secs = []; t = T0; mix = []; sync = {"T0": T0, "FIN": FIN, "segs": []}
    popclips = {k: pops_from(v[0]) for k, v in POPSRC.items()}
    for idx, k in enumerate(keys):
        src, pieces, fwin, pk = SEG[k]; x = cut(load(src), pieces); L = len(x) / SR
        x = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.12                                  # equal loudness per section
        fw = fwin or (0.0, L)
        beats, per = track(x, k, (fw[0], min(fw[1], L - (TAIL if pk != "own" else 0))))
        pops = []
        if pk != "own":                                                                  # lift-off: the engine fades, ta-ta-ta
            g = np.ones(len(x)); a = int((L - TAIL) * SR); g[a:] = np.linspace(1, 0.08, len(x) - a) ** 1.6; x = x * g
            cl = popclips[pk]
            for j, (dt, gain) in enumerate([(0.18, 0.9), (0.37, 0.75), (0.53, 1.0)]):
                p0 = L - TAIL + dt; c = cl[(idx * 3 + j) % len(cl)] * gain * 0.55; s = int(p0 * SR); n = min(len(c), len(x) - s)
                x[s:s + n] += c[:n]; pops.append(round(p0, 3))
        else:                                                                             # the mower's own shut-off pops
            e2 = np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, "same")); seg = int((L - 3.2) * SR)
            pk2, _ = signal.find_peaks(e2[seg:], height=e2[seg:].max() * 0.45, distance=int(0.12 * SR)); pops = [round((seg + p) / SR, 3) for p in pk2[:6]]
        secs.append(x); sync["segs"].append({"key": k, "start": round(t, 4), "len": round(L, 4), "fire": [round(fw[0], 3), round(beats[-1] + 1e-3, 3)],
                     "bangs": [round(b, 4) for b in beats], "pops": pops, "src": src})
        print(f"{k:9s} {L:5.2f}s  bangs {len(beats):5d}  rpm≈{60 / (np.median(np.diff(beats)) * len(E[k]['fire']) / (E[k]['cyc'] / 360)):6.0f}  pops {pops}", flush=True)
        t += L
    TF = t; sync["TF"] = round(TF, 4); dur = TF + FIN
    out = np.zeros(int((dur + 2.6) * SR))
    # intro: engine 1's first second plays under the title (the section starts at T0; the intro is its run-up, faded in)
    for s, x in zip(sync["segs"], secs): a = int(s["start"] * SR); out[a:a + len(x)] += x
    pre = secs[0][: int(T0 * SR)] * np.linspace(0, 1, int(T0 * SR)) ** 2 * 0.0; out[:len(pre)] += pre
    # finale: every engine at once, each from the loudest 6 s of its own section (its bangs stay in sync: offset per engine)
    fin = {}
    for s, x in zip(sync["segs"], secs):
        e2 = np.convolve(x ** 2, np.ones(SR) / SR, "same"); lo = int(s["fire"][0] * SR); hi = int((s["fire"][1] - FIN) * SR)
        off = (lo + int(np.argmax(e2[lo:max(lo + 1, hi)]))) / SR if hi > lo else s["fire"][0]; fin[s["key"]] = round(off, 3)
        a = int(TF * SR); seg = x[int(off * SR):int((off + FIN) * SR)] * 0.38; env = np.minimum(1, np.minimum(np.arange(len(seg)) / (0.4 * SR), (len(seg) - np.arange(len(seg))) / (1.6 * SR)))
        out[a:a + len(seg)] += seg * env
    sync["finale"] = fin
    pk = np.abs(out).max(); out = np.tanh(out / pk * 1.6) / np.tanh(1.6) * 0.93
    import wave
    with wave.open("score.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
    json.dump(sync, open("sync.json", "w"), default=float)
    lj = json.load(open("vo/lines.json")); lj["duration"] = round(dur + 2.4, 2); [l.update(at=round(dur - 0.3, 2)) for l in lj["lines"] if l["key"] == "end"]; json.dump(lj, open("vo/lines.json", "w"), indent=1)
    print(f"score.wav {dur:.1f}s   (sections end at {TF:.1f}s)")


if __name__ == "__main__":
    main()
