# NAPIER DELTIC — procedural engine sound, built to the owner's spec (2026-12-16, "Physically-informed Napier Deltic sound").
# 48 kHz. Five separate layers, each with its own controls, mixed at the end:
#   A COMBUSTION  — one pulse per cylinder per crank turn (the two opposed pistons share ONE combustion: never two bangs),
#                   p(t) = A·(exp(−t/τd) − exp(−t/τa))·u(t) as the envelope of a pressure thump + diesel grit + a short metallic
#                   ring + a low body. Triggered when the ACCUMULATED crank angle θ(t) = 360/60·∫RPM dt crosses each cylinder's
#                   firing angle (every 20°, in the solved firing order) — no random timing.
#   B EXHAUST     — each bank's blowdown pulse (when its exhaust ports uncover) through that bank's manifold resonances.
#     + HARMONIC  — x(t) = Σ a_k·sin(k·Φ + φ_k), Φ = 18·θ: the firing-rate tone and its harmonics, phase-continuous with any RPM
#                   (no pitch jumps), faded in as the pulses merge into a drone.
#   C BODY        — deep rumble: the low end of the pulses, the turn-rate and bank-rate (6 per turn) components, low rumble noise.
#   D BLOWER      — the engine-driven centrifugal scavenge blower on its OWN drive ratio: blade-pass whine + airflow.
#   E MECHANICAL  — phasing-gear mesh tone, gear rattle at light load, structural resonances of the casing.
# Frequencies, times, the blower ratio, blade and tooth counts are SOUND-DESIGN PARAMETERS (drawn), not measured Deltic data.
# Facts used: 18 cylinders, 3 banks of 6 (the spec's "six banks" is not right: the Deltic has three), 36 opposed pistons, three
# crankshafts, two-stroke, one firing per cylinder per turn, a firing every 20°; 1,500 rpm → 450 firings a second.
# No real Deltic recording was reachable from this machine (freesound: none; Commons: none found) — the balance follows the
# published descriptions ("even, buzzing", "high-revving drone", "roar") and the physics, and is NOT claimed to be measured.
#
# Standalone:  python3 deltic_synth.py --sweep OUT.wav [--set decay_ms=12 --set blower=0.3 …]
#   writes an idle→1,500 rpm sweep with holds at 300/500/750/1,000/1,250/1,500 rpm and prints the sync + spectrum checks.
import argparse, json, os, sys, wave
import numpy as np
from scipy import signal

SR = 48000
D = dict(                       # the controls (all adjustable; defaults tuned by ear-proxies: spectra + density checks)
    volume=0.9,                 # overall
    pulse_amp=1.0, attack_ms=1.0, decay_ms=11.0,        # A: combustion pulse amplitude and envelope
    w_thump=0.8, w_grit=0.8, w_metal=0.4, w_low=0.4,  # A: the pulse's ingredients
    exhaust=1.0, exhaust_res=1.0,                       # B: level, resonance sharpness (Q scale)
    harmonic=0.32, harmonics_n=14,                      # harmonic tone level and count
    body=0.8,                                           # C
    blower=0.3, blower_ratio=5.4, blower_blades=15,    # D (drawn ratio and blade count)
    mech=0.32, gear_teeth=47,                           # E (drawn tooth count)
    combustion=1.0,
)
BP = lambda lo, hi, o=2: signal.butter(o, [lo, hi], "bandpass", fs=SR, output="sos")
LP = lambda f, o=2: signal.butter(o, f, "lowpass", fs=SR, output="sos")
HP = lambda f, o=2: signal.butter(o, f, "highpass", fs=SR, output="sos")
BANK_MAN = {"A": 1.55, "B": 1.25, "C": 1.85}            # drawn manifold + run lengths (m): the banks do not sound alike
BANK_G = {"A": 1.0, "B": 0.82, "C": 1.12}
C_GAS = 560.0                                           # speed of sound in hot exhaust gas (m/s, approx.)

def pulse(P, seed):
    """one combustion pulse: envelope p(t) = A(exp(−t/τd) − exp(−t/τa)) on a pressure thump, diesel grit, metal ring, low body"""
    r = np.random.default_rng(seed); L = int(0.09 * SR); t = np.arange(L) / SR
    ta, td = P["attack_ms"] / 1000, P["decay_ms"] / 1000
    env = np.exp(-t / td) - np.exp(-t / ta); env /= env.max()
    thump = env                                                                      # the pressure step itself (low-mid energy)
    e2 = np.exp(-t / (td * 0.6)) - np.exp(-t / ta); e2 /= e2.max()
    grit = signal.sosfilt(BP(400, 3200), r.standard_normal(L)) * e2                  # a dense, slightly gritty diesel texture
    grit /= np.abs(grit).max() + 1e-9
    metal = sum(g * np.sin(2 * np.pi * f * t + r.random() * 6) for f, g in ((1180, 1.0), (1930, 0.7), (2870, 0.45))) * (np.exp(-t / 0.0045) - np.exp(-t / ta))
    metal /= np.abs(metal).max() + 1e-9
    low = np.sin(2 * np.pi * (58 + 6 * r.random()) * t) * (np.exp(-t / (td * 3.2)) - np.exp(-t / 0.0025)); low /= np.abs(low).max() + 1e-9
    y = P["w_thump"] * thump + P["w_grit"] * grit + P["w_metal"] * metal + P["w_low"] * low
    y = signal.sosfilt(HP(28), y); return y / np.abs(y).max()

def blowdown(seed, L=0.03):
    r = np.random.default_rng(seed); n = int(L * SR); t = np.arange(n) / SR
    y = signal.sosfilt(BP(120, 3000), r.standard_normal(n)) * (np.exp(-t / 0.005) - np.exp(-t / 0.0005)); return y / np.abs(y).max()

def bank_ir(b, P, L=0.3):
    """the bank's exhaust: quarter-wave modes of manifold + pipe, plus metallic mid resonances of the drums; LP ~2.5 kHz"""
    t = np.arange(int(L * SR)) / SR; f1 = C_GAS / (4 * (BANK_MAN[b] + 1.6)); y = np.zeros_like(t); qs = P["exhaust_res"]
    for q in range(1, 60):
        f = (2 * q - 1) * f1
        if f > 2600: break
        Q = (4.0 + 0.35 * q) * qs; y += np.sin(2 * np.pi * f * t) * np.exp(-t * np.pi * f / Q) / q ** 0.75
    for f, g, Q in ((720, 0.7, 14), (1260, 0.6, 18), (1880, 0.5, 20), (2600, 0.3, 22)):                 # the "diesel midrange, metallic" colour
        y += g * np.sin(2 * np.pi * f * t) * np.exp(-t * np.pi * f / (Q * qs))
    y = signal.sosfilt(LP(2600), y) * np.minimum(1, t / 0.0006); y = signal.sosfilt(HP(32), y); return y / np.abs(y).max()

def crossings(theta, ang, tq, IS):
    """times at which the accumulated crank angle θ (deg) passes ang + n·360 (sub-step interpolated)"""
    c = np.floor((theta - ang) / 360.0); idx = np.where(np.diff(c) > 0)[0] + 1
    return tq[idx - 1] + ((c[idx] * 360 + ang) - theta[idx - 1]) / np.maximum(1e-9, theta[idx] - theta[idx - 1]) / IS

def render(tq, theta, rpm, cyl, fire, eo_deg, NS, P=None, vis=None, load=None, skip=None, IS=2000, ref=None, bank_of=lambda c: c[0], seed=1, follow=True):
    """tq, theta (deg), rpm at IS Hz (the ONE clock); cyl: names in firing order; fire[c]: firing angle (deg); eo_deg: exhaust ports open
    (deg after firing); vis(c, t) → audible?; load(t) → 0..1; skip(c, t) → True to leave a firing out (slow motion); ref: sample mask for
    the layer levels. Returns (mix, layers dict, list of (t, cylinder) firings)."""
    P = dict(D, **(P or {})); rng = np.random.default_rng(seed)
    vis = vis or (lambda c, x: True); load = load or (lambda x: 1.0); skip = skip or (lambda c, x: False)
    ts = np.arange(NS) / SR; r_s = np.interp(ts, tq, rpm); th_s = np.interp(ts, tq, theta)
    ld_s = np.interp(ts, ts[::480], [load(x) for x in ts[::480]])
    PU = [pulse(P, s) for s in range(8)]; BD = [blowdown(s + 40) for s in range(8)]; tp = np.arange(len(PU[0])) / SR
    gain = {c: BANK_G[bank_of(c)] * (1 + 0.1 * np.random.default_rng(sum(ord(ch) * 31 ** i for i, ch in enumerate(c))).standard_normal()) for c in cyl}   # no two cylinders exactly alike (fixed, not random per firing)
    A = np.zeros(NS + SR); trains = {b: np.zeros(NS + SR) for b in "ABC"}; kicks = np.zeros(NS + SR); log = []; n = 0
    for c in cyl:
        for tf in crossings(theta, fire[c], tq, IS):
            if tf >= ts[-1] or not vis(c, tf) or skip(c, tf): continue
            r = float(np.interp(tf, tq, rpm))
            if r < 5: continue
            ld = load(tf); amp = P["pulse_amp"] * gain[c] * (0.45 + 0.55 * ld)
            s = int(round(tf * SR)); n += 1; log.append((float(tf), c))
            # the pulse tail shortens as the firings crowd together, so 450 a second stay a buzz, not a smear
            gap = 60.0 / (18 * r); k = PU[(n + cyl.index(c)) % 8] * np.exp(-tp / max(0.004, 3.0 * gap)); m = min(len(k), NS + SR - s)
            A[s:s + m] += amp * k[:m]; kicks[s] += amp
            sb = int(round((tf + eo_deg / (6 * r)) * SR))                              # its exhaust ports uncover eo° later
            if sb < NS: trains[bank_of(c)][sb] += amp
    A = A[:NS]; kicks = kicks[:NS]
    # B: each bank's blowdowns (a short burst each) through its own manifold
    B = np.zeros(NS)
    for b, tr in trains.items():
        burst = signal.fftconvolve(tr[:NS], BD[ord(b) % 8])[:NS]; B += BANK_G[b] * signal.fftconvolve(burst, bank_ir(b, P))[:NS]
    # harmonic tone: Φ = 18·θ (rad), phase-continuous; a_k falls with k and above ~2.5 kHz; it grows as the pulses merge
    Phi = 18 * np.deg2rad(th_s); f0 = 18 * r_s / 60; Hn = np.zeros(NS)
    for k in range(1, int(P["harmonics_n"]) + 1):
        ak = k ** -1.25 / (1 + (k * f0 / 2500) ** 2); Hn += ak * np.sin(k * Phi + 0.7 * k * k)
    dens = np.clip((r_s - 300) / 900, 0, 1) ** 1.2; Hn *= dens * (0.5 + 0.5 * ld_s)
    # C: body — the low end of the pulses + turn-rate (imbalance) and bank-rate components + a low rumble noise
    th_r = np.deg2rad(th_s); spin = np.clip(r_s / 1500, 0, 1.1)
    Cb = signal.sosfilt(BP(35, 120, 2), A) * 2.0 * np.clip(r_s / 1100, 0.35, 1) + (0.05 * np.sin(th_r) + 0.08 * np.sin(2 * th_r + 0.5) + 0.22 * np.sin(6 * th_r + 1.1)) * spin * (r_s > 5)
    Cb += signal.sosfilt(BP(35, 120), rng.standard_normal(NS)) * 2.0 * spin ** 1.5 * (0.5 + 0.5 * ld_s)   # the frame roars with the revs
    # D: blower on its own drive ratio: blade-pass whine + airflow (low rush + 1–8 kHz texture), both rising with its speed
    bl = np.deg2rad(th_s) * P["blower_ratio"] * P["blower_blades"]; fl = np.clip(r_s / 1500, 0, 1.1)
    Dw = (np.sin(bl) + 0.35 * np.sin(2 * bl + 0.4)) * fl ** 2.0
    air = signal.sosfilt(BP(1000, 8000), rng.standard_normal(NS)) * 0.6 + signal.sosfilt(BP(200, 1000), rng.standard_normal(NS))
    Dl = Dw * 0.5 + air * fl ** 1.8 * 0.6
    # E: mechanical — gear mesh tone, rattle at light load (backlash: each firing's kick rings the gear case), casing resonances
    gm = np.deg2rad(th_s) * P["gear_teeth"]; mesh = (np.sin(gm) + 0.3 * np.sin(2 * gm + 0.9)) * np.clip((r_s - 400) / 1100, 0, 1) * (0.4 + 0.6 * ld_s)
    tt = np.arange(int(0.05 * SR)) / SR
    rat_ir = sum(g * np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) for f, g, d in ((1650, 1.0, 0.004), (2450, 0.6, 0.003), (980, 0.7, 0.006), (3400, 0.35, 0.002)))
    rat = signal.fftconvolve(kicks * (0.6 + 0.8 * rng.random(NS)) * np.clip(1.2 - 1.3 * ld_s, 0, 1) * np.clip(1.4 - r_s / 1000, 0, 1), rat_ir)[:NS]
    st_ir = sum(g * np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) for f, g, d in ((320, 1.0, 0.05), (610, 0.8, 0.04), (1040, 0.6, 0.03), (1730, 0.45, 0.02), (2650, 0.3, 0.015), (3900, 0.2, 0.01)))
    struct = signal.fftconvolve(signal.sosfilt(HP(200), A), st_ir)[:NS]
    nr = lambda x, w: x / (np.sqrt(np.mean(x[w] ** 2)) + 1e-9)
    w = ref if ref is not None else (r_s > 0.9 * np.max(r_s))
    allw = np.ones(NS, bool); E = 0.45 * nr(mesh, allw) + 0.36 * nr(rat, allw) + 0.5 * nr(struct, allw)   # each part on its own whole-run level
    layers = dict(A=nr(A, w) * P["combustion"], B=nr(B, w) * P["exhaust"], H=nr(Hn, w) * P["harmonic"], C=nr(Cb, w) * P["body"], D=nr(Dl, w) * P["blower"], E=nr(E, w) * P["mech"])
    # frequency processing: each layer in its band (soft, adjustable): A/B full with a gentle top cut, C deep, D/E upper bands
    layers["A"] = signal.sosfilt(LP(6000), layers["A"]); layers["B"] = signal.sosfilt(LP(4000), layers["B"]); layers["C"] = signal.sosfilt(BP(32, 160), layers["C"])
    layers["D"] = signal.sosfilt(HP(180), layers["D"]); layers["E"] = signal.sosfilt(BP(250, 6000), layers["E"])
    mix = signal.sosfilt(HP(30, 4), sum(layers.values()))                 # no sub-sonic drift from the dense pulse train
    # loudness follows the engine: louder with revs and load (a big diesel is quiet-ish at idle, a roar at full power)
    if follow:   # (the film does its own loudness: it turns this off)
        tgt = (np.clip(r_s, 150, None) / 1500) ** 0.85 * (0.6 + 0.4 * ld_s) * (r_s > 5)
        env = np.sqrt(signal.sosfiltfilt(LP(3.0, 1), mix ** 2) + 1e-12); g = tgt / env; g = g / np.median(g[w])
        g = signal.sosfiltfilt(LP(4.0, 1), np.clip(g, 0.05, 4.0)); mix = mix * g
    mix *= P["volume"] / (np.sqrt(np.mean(mix[w] ** 2)) + 1e-9) * 0.25
    log.sort(); return mix, layers, log

# ------------------------------------------------------------------ standalone: idle → 1,500 rpm sweep + checks
ORDER = ["C1", "A6", "B1", "C5", "A1", "B5", "C3", "A5", "B3", "C4", "A3", "B4", "C2", "A4", "B2", "C6", "A2", "B6"]
FIRE = {c: 20 * k for k, c in enumerate(ORDER)}
HOLDS = [300, 500, 750, 1000, 1250, 1500]

def sweep_rpm(IS=2000, hold=3.0, ramp=2.5):
    pts = [(0.0, HOLDS[0])]; x = 0.0
    for i, r in enumerate(HOLDS):
        x += hold; pts.append((x, r))
        if i + 1 < len(HOLDS): x += ramp; pts.append((x, HOLDS[i + 1]))
    x += 1.0; pts.append((x, HOLDS[-1])); tq = np.arange(int(x * IS)) / IS
    from scipy.interpolate import PchipInterpolator
    rpm = PchipInterpolator([p[0] for p in pts], [p[1] for p in pts])(tq); return tq, rpm, pts

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--sweep", default="deltic_sweep.wav"); ap.add_argument("--set", action="append", default=[])
    a = ap.parse_args(); P = dict(D)
    for kv in a.set: k, v = kv.split("="); P[k] = float(v)
    IS = 2000; tq, rpm, pts = sweep_rpm(IS); theta = np.cumsum(rpm * 6.0) / IS              # θ = 360/60 · ∫RPM dt (deg)
    NS = int(tq[-1] * SR); ts = np.arange(NS) / SR; r_s = np.interp(ts, tq, rpm)
    load = lambda x: float(np.clip((np.interp(x, tq, rpm) - 300) / 1200, 0, 1)) * 0.8 + 0.2
    mix, layers, log = render(tq, theta, rpm, ORDER, FIRE, 110.0, NS, P, load=load, IS=IS)
    out = np.tanh(mix * 1.6) / 1.6; out *= 0.89 / np.abs(out).max(); out *= np.clip(np.minimum(ts / 0.05, (ts[-1] - ts) / 0.4), 0, 1)
    with wave.open(a.sweep, "wb") as wv: wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes((out * 32767).astype("<i2").tobytes())
    # checks: firings per second at each hold = 18·rpm/60; every gap = 20° of crank; firing order kept; spectrum per hold
    ft = np.array([x for x, _ in log]); names = [c for _, c in log]; rep = []
    hold_at = [(pts[2 * i][0], pts[2 * i + 1][0], r) for i, r in enumerate(HOLDS)]
    for a0, b0, r in hold_at:
        m = (ft >= a0 + 0.2) & (ft < b0 - 0.2); rate = m.sum() / (b0 - a0 - 0.4); gaps = np.diff(ft[m]); dth = gaps * r * 6
        s = out[int((a0 + 0.2) * SR):int((b0 - 0.2) * SR)]; F = np.abs(np.fft.rfft(s * np.hanning(len(s)))) ** 2; f = np.fft.rfftfreq(len(s), 1 / SR)
        band = lambda lo, hi: 100 * F[(f >= lo) & (f < hi)].sum() / F.sum()
        rep.append(dict(rpm=r, firings_per_s=round(float(rate), 1), expected=round(18 * r / 60, 1), gap_deg_mean=round(float(dth.mean()), 2), gap_deg_max_err=round(float(np.abs(dth - 20).max()), 3),
                        db=round(float(20 * np.log10(np.sqrt(np.mean(s ** 2)))), 1), centroid=round(float((F * f).sum() / F.sum())),
                        b35_120=round(band(35, 120), 1), b120_500=round(band(120, 500), 1), b500_2k5=round(band(500, 2500), 1), b2k5_8k=round(band(2500, 8000), 1), above8k=round(band(8000, 24000), 2)))
    seq_ok = all(ORDER.index(names[i + 1]) == (ORDER.index(names[i]) + 1) % 18 for i in range(len(names) - 1))
    for q in rep: print(q)
    print("firing order kept through the whole sweep:", seq_ok, "| firings:", len(log), "| wav:", a.sweep, f"{tq[-1]:.1f}s")
    json.dump(dict(params=P, holds=rep, order_ok=seq_ok), open(os.path.splitext(a.sweep)[0] + "_check.json", "w"), indent=1)

if __name__ == "__main__":
    main()
