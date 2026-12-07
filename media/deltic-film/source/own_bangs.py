"""Our own Deltic bang (copyright-safe, owner 2026-12-07): NOT a copy of the reference recording.
Only coarse numbers are measured from the reference (1/3-octave loudness every 5 ms + the low ring's pitch/decay); the sound
itself is built fresh from new random noise and new sine rings. Run once: writes sounds/own_bangs.wav (+json) and own_crack.wav."""
import os, sys, json, wave, numpy as np
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000; SLOT = 0.42; HOP = 0.005
CF = 1000 * 2 ** (np.arange(-17, 13) / 3)            # 1/3-octave centres 20 Hz … 16 kHz
rng = np.random.default_rng(55)
def bp(x, fc):
    lo, hi = fc / 2 ** (1 / 6), min(fc * 2 ** (1 / 6), SR / 2 - 100)
    return signal.sosfiltfilt(signal.butter(3, [lo, hi], "bandpass", fs=SR, output="sos"), x)
def measure(s):
    n = int(HOP * SR); F = len(s) // n
    E = np.array([[np.sqrt(np.mean(b[i * n:(i + 1) * n] ** 2)) for i in range(F)] for b in (bp(s, f) for f in CF)])
    X = np.abs(np.fft.rfft(s * np.hanning(len(s)), 8 * len(s))); fr = np.fft.rfftfreq(8 * len(s), 1 / SR)
    m = (fr > 35) & (fr < 300); pk, _ = signal.find_peaks(X[m], distance=40); pk = pk[np.argsort(X[m][pk])[::-1][:3]]
    return dict(E=np.round(20 * np.log10(E + 1e-9), 1).tolist(), ring=[round(float(f), 1) for f in fr[m][pk]])
def synth(M, seed):
    r = np.random.default_rng(seed); L = int(SLOT * SR); E = 10 ** (np.array(M["E"]) / 20); F = E.shape[1]
    tf = (np.arange(F) + 0.5) * HOP; t = np.arange(L) / SR; y = np.zeros(L)
    for k, fc in enumerate(CF):
        env = np.interp(t, tf, E[k]) * r.uniform(0.85, 1.15)
        if fc < 160:                                  # low bands: fresh tonal ring at the measured pitch (new phase, slight detune)
            f0 = min(M["ring"], key=lambda f: abs(f - fc)) if M["ring"] else fc
            f0 = f0 if abs(np.log2(f0 / fc)) < 1 / 6 else fc
            y += env * np.sqrt(2) * np.sin(2 * np.pi * f0 * r.uniform(0.97, 1.03) * t + r.uniform(0, 2 * np.pi))
        else:                                         # everything above: brand-new noise shaped to the measured loudness
            nz = bp(r.standard_normal(L), fc); y += env * nz / (np.sqrt(np.mean(nz ** 2)) + 1e-12)
    f = int(0.06 * SR); y[-f:] *= np.linspace(1, 0, f) ** 2; y[:48] *= np.linspace(0, 1, 48)
    return y / np.abs(y).max()
if __name__ == "__main__":
    ref = sys.argv[1]; w = wave.open(ref); x = np.frombuffer(w.readframes(w.getnframes()), "<i2").reshape(-1, w.getnchannels()).mean(1) / 32768
    times = [10.719, 16.457, 19.010, 19.238, 19.459]; L = int(SLOT * SR); outs = []; meas = []
    for i, t0 in enumerate(times):
        s = x[int((t0 - 0.004) * SR):int((t0 - 0.004) * SR) + L]; M = measure(s); meas.append(M); outs.append(synth(M, 100 + i))
    cs = x[int((12.383 - 0.004) * SR):int((12.383 - 0.004) * SR) + int(0.404 * SR)]; Mc = measure(cs); crack = synth(Mc, 999)[:len(cs)]
    def wr(p, v):
        with wave.open(os.path.join(HERE, p), "wb") as q: q.setnchannels(1); q.setsampwidth(2); q.setframerate(SR); q.writeframes((v * 32000).astype("<i2").tobytes())
    wr("sounds/own_bangs.wav", np.concatenate(outs)); wr("sounds/own_crack.wav", crack)
    json.dump(dict(sr=SR, slot=SLOT, n=5, how="synthesised fresh (new noise + new sine rings); only coarse 1/3-octave loudness and ring pitch measured from the reference", measured=meas, crack=Mc),
              open(os.path.join(HERE, "sounds/own_bangs.json"), "w"))
    # proof it is not the recording: waveform similarity to the reference bang (1.0 = identical, ~0 = unrelated)
    for i, t0 in enumerate(times):
        s = x[int((t0 - 0.004) * SR):int((t0 - 0.004) * SR) + L]; c = signal.correlate(outs[i], s, "full") / (np.linalg.norm(outs[i]) * np.linalg.norm(s))
        print(f"bang {i}: max waveform similarity {np.abs(c).max():.2f}, ring {meas[i]['ring']}")
