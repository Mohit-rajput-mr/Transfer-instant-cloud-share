# DELTIC SOUND — one clock for picture and sound (ENGINE_FILM_RULES: every bang on its piston's firing angle, no metal
# vibration, slight bass, the engine's own researched voice).
#
# Real engine: Napier Deltic D18-25 (British Rail Class 55): 18 cylinders, 36 opposed pistons, 3 crankshafts, two-stroke
# uniflow diesel, mechanically blown, 1,650 hp at 1,500 rpm. Every cylinder fires once per turn and the 18 firings are 20°
# apart, so the firing rate is 18 × rpm / 60 = 180 Hz at a 600 rpm idle and 450 Hz at full power — that pulse rate IS the
# famous Deltic howl. No free Deltic recording exists (Freesound / Wikimedia searched): the bang's colour is measured (linear
# prediction) from a CC0 recording of another two-stroke diesel (James2nd, Freesound 433655), then given the Deltic's own voice
# (below) and placed on the Deltic's real firing angles. Nothing of any video's audio is used.
#
# 1. real rpm R(t): stopped → starter cranks (compression chuffs) → catches (misfires, smoke) → idle 600 → 900 → idle → ramp
#    to 1,500 → a second engine joins (a Class 55 has two, never in step: the slow "warble") → shut off.
# 2. real θ(t) integrated from R(t); a bang every time θ passes a multiple of 20° while it fires.
# 3. picture: the crank is shown slowed (a 1,500 rpm crank turns 25×/s); φ(t) = phase of the featured cylinder, integrated from
#    a capped picture speed, and in the slow-motion part keyed to the cycle (ports, compression, injection, bang). The slow-mo
#    sound effects are placed from the same φ(t) — exhaust port opens, inlet opens, ports close, injection, BANG.
# Run: python3 deltic_sound.py → score.wav, sync.json, vo/lines.json
import json, os, sys, wave, numpy as np
from scipy import signal
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__)); ENG = os.path.join(HERE, "../../engine-usa-film/source")
T = json.load(open(os.path.join(HERE, "timeline.json"))); DUR = T["dur"]
SR = 48000; IS = 2000; FS = 250; N = int(DUR * IS); t = np.arange(N) / IS
rng = np.random.default_rng(7)
# ---- the Deltic's own voice (researched): big two-stroke diesel bark, three short exhaust manifolds (one per bank) into the
# roof silencer → a mid "honk" ~520 Hz; the blower (centrifugal, ~6× crank) whistles; slight bass only.
VOICE = dict(pitch=1.0, crack=0.9, air=1.25, pipe=(520, 0.55), bass=(1.3, 110), top=0.35, tau=0.032)
BLOWER = 6.1 * 12          # impeller speed × blades → blade-pass whistle (≈1.8 kHz at 1,500 rpm)
GEAR = 31                  # crank-gear teeth → phasing-gear mesh whine (≈775 Hz at 1,500 rpm)
# ---- geometry (same numbers as deltic.js): crown distance from the liner middle vs phase φ
r_, l_, hC, gap = 0.092, 0.40, 0.075, 0.010; half = r_ + l_ + hC + gap; bdc = gap + 2 * r_; portA = bdc - 0.040
def crown(a): a = np.radians(a); return half - (r_ * np.cos(a) + np.sqrt(l_ ** 2 - (r_ * np.sin(a)) ** 2) + hC)
eX = lambda phi: crown(phi + 10); iN = lambda phi: crown(phi - 10)

# ------------------------------------------------------------------ real rpm
def real_rpm(scale=1.0):
    rpm = np.zeros(N); ld = np.zeros(N); fire = np.zeros(N, bool); crk = np.zeros(N, bool); r = 0.0
    c0, c1 = T["crank"]; v0, v1 = T["rev"]; p0, p1 = T["power"]; off = T["end"] + 0.25
    for i in range(N):
        ti = t[i]; dt = 1 / IS
        if ti < c0: r = 0; tgt = 0; l = 0; f = False
        elif ti < c1: tgt = 95 * min(1, (ti - c0) / 0.35); r += (tgt - r) * min(1, dt / 0.06); l = 0; f = False; crk[i] = True
        elif ti < v0: x = ti - c1; tgt = 600 + 190 * np.exp(-max(0, x - 0.5) / 0.5) * min(1, x / 0.25); tgt *= 1 + 0.03 * np.sin(ti * 6.1); l = 0.95 if x < 0.6 else 0.3; f = True; r += (tgt - r) * min(1, dt / 0.2)
        elif ti < v1: x = (ti - v0) / (v1 - v0); tgt = 600 + 300 * (0.5 - 0.5 * np.cos(np.pi * min(1, x * 1.4))); l = 0.8; f = True; r += (tgt - r) * min(1, dt / 0.15)
        elif ti < p0: tgt = 620 * (1 + 0.02 * np.sin(ti * 5.3)); l = 0.25; f = True; r += (tgt - r) * min(1, dt / 0.6)
        elif ti < off:
            x = min(1, (ti - p0) / (p1 - p0)); tgt = 620 + 880 * (0.5 - 0.5 * np.cos(np.pi * x)); tgt *= 1 + 0.004 * np.sin(ti * 1.7) * x; l = 1.0 if x < 1 else 0.9; f = True; r += (tgt - r) * min(1, dt / 0.12)
        else: l = 0; f = False; r = max(0.0, r - dt * (r * 1.1 + 40)); crk[i] = r > 1
        rpm[i] = r * scale; ld[i] = l; fire[i] = f
    th = np.zeros(N); a = 0.0
    for i in range(N):
        m = 1 + 0.13 * np.cos(np.radians(a) * 18) if crk[i] else 1.0       # cranking: each compression slows the crank
        a += rpm[i] * 6 / IS * m; th[i] = a
    return dict(rpm=rpm, ld=ld, fire=fire, crank=crk, th=th)

# ------------------------------------------------------------------ picture phase φ(t) of the featured cylinder
def picture(R):
    s0, s1 = T["slow"]; keys = np.array(T["slowKeys"], float); w = np.zeros(N); rpm = R["rpm"]
    sm = lambda x: x * x * (3 - 2 * x); cl = lambda x: np.clip(x, 0, 1)
    for i in range(N):
        ti = t[i]
        if ti < T["iso"]: w[i] = 540 * np.tanh(rpm[i] * 6 / 540)
        elif ti < s0: w[i] = 540 + (240 - 540) * sm(cl((ti - T["iso"]) / 1.0)) + (24 - 240) * sm(cl((ti - (s0 - 0.6)) / 0.6))
    phi = np.cumsum(w) / IS; i0 = int(s0 * IS)
    d = (keys[0, 1] - phi[i0]) % 360; d = d - 360 if d > 180 else d               # land on the first key: a few % over 9.5–12
    bump = np.where((t > T["iso"] + 1.0) & (t < s0 - 0.6), np.sin(np.pi * cl((t - T["iso"] - 1.0) / (s0 - 0.6 - T["iso"] - 1.0))) ** 2, 0)
    phi = np.cumsum(w + d * bump / (bump.sum() / IS)) / IS
    base = phi[i0] - keys[0, 1]; P = PchipInterpolator(keys[:, 0], keys[:, 1]); m = (t >= s0) & (t <= s1); phi[m] = base + P(t[m])
    i1 = int(s1 * IS); v1 = float(P.derivative()(s1)); a = phi[i1]
    for i in range(i1 + 1, N):
        ti = t[i]
        if ti < T["all"]: wv = v1 + (180 - v1) * sm(cl((ti - s1) / 1.2))
        elif ti < T["power"][0]: wv = 180 + 90 * sm(cl((ti - T["all"]) / 1.5))
        else: wv = 270 + (1080 - 270) * cl((rpm[i] - 620) / 880) if ti < T["end"] + 0.25 else 1080 * rpm[i] / max(1, rpm[int((T["end"] + 0.25) * IS)])
        a += wv / IS; phi[i] = a
    return phi, base

# ------------------------------------------------------------------ one bang (colour measured from the CC0 two-stroke diesel)
def bang_bank():
    cwd = os.getcwd(); os.chdir(ENG); sys.path.insert(0, ENG)
    import pistonsound as ps
    ps.VOICE["deltic"] = dict(pitch=VOICE["pitch"], crack=VOICE["crack"], air=VOICE["air"], pipe=VOICE["pipe"], bass=VOICE["bass"], top=VOICE["top"], wind=(180, 1600, 0.0))
    ps.PITCH["deltic"] = VOICE["pitch"]; ps.TAU["deltic"] = VOICE["tau"]
    b = ps.grain_bank("deltic"); os.chdir(cwd); return b, ps

def engine_track(R, bank, ps, gain_db=0.0, phi=None):
    NS = int(DUR * SR); y = np.zeros(NS + SR); th = R["th"].copy()
    if phi is not None:   # cranking is shown at real speed: every chuff sits on the picture's crank angle (a piston on screen), then it runs on
        m = R["crank"] & (t < T["iso"]); last = np.where(m)[0][-1]; off = phi[last] - th[last]; th[m] = phi[m]; th[last + 1:] += off
    gcyl = 1 + 0.1 * rng.standard_normal(18); fire_s = []
    k = np.floor(th / 20); idx = np.where(np.diff(k) > 0)[0] + 1
    first = None
    for i in idx:
        frac = (k[i] * 20 - th[i - 1]) / max(1e-9, th[i] - th[i - 1]); tx = (i - 1 + frac) / IS; s = int(tx * SR); cyl = int(k[i]) % 18
        if R["fire"][i]:
            if first is None: first = tx
            if tx - first < 0.5 and rng.random() < 0.35: continue                   # catching: a few misfires first
            l = R["ld"][i]; gs, gh = bank["soft"][rng.integers(8)], bank["hard"][rng.integers(8)]; m = min(len(gs), len(gh)); g = gs[:m] * (1 - l) + gh[:m] * l
            a = (0.35 + 0.65 * l) * gcyl[cyl] * (0.88 + 0.24 * rng.random()); fire_s.append(s)
        elif R["crank"][i]: g = bank["soft"][rng.integers(8)] * np.exp(-np.arange(len(bank["soft"][0])) / (0.012 * SR)); a = 0.13
        else: continue
        y[s:s + len(g)] += a * g
    y = y[:NS]; tt = np.arange(NS) / SR; rpm = np.interp(tt, t, R["rpm"]); ld = np.interp(tt, t, R["ld"]); crk = np.interp(tt, t, R["crank"].astype(float))
    lvl = np.sqrt(np.mean(y ** 2)) + 1e-12
    bp = lambda x, lo, hi: signal.sosfilt(signal.butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
    y = y + VOICE["top"] * signal.sosfilt(signal.butter(2, 1800, "highpass", fs=SR, output="sos"), y)
    pf, pg = VOICE["pipe"]; y = y + pg * bp(y, pf / 1.25, pf * 1.25)
    ba, bf = VOICE["bass"]; lo = signal.sosfilt(signal.butter(2, bf, "lowpass", fs=SR, output="sos"), y); lv = np.sqrt(np.mean(lo ** 2)) + 1e-12
    y = y + ba * (0.4 * lo + 0.4 * np.tanh(lo / lv * 0.7) * lv)
    y = ps.bulk(y, 0.75, rpm)                                                   # body + short hall (no rattle: ps.bulk has none)
    tone = lambda f, h, tilt: sum(np.sin(2 * np.pi * q * np.cumsum(f) / SR) / q ** tilt for q in range(1, h + 1))
    # starter motor (24 V, ≈13:1 on the ring) while cranking
    y += (tone(np.maximum(1, rpm * crk) / 60 * 13 * 4 + 1, 8, 1.0) * 0.06 + bp(rng.standard_normal(NS), 400, 2500) * 0.15) * crk * lvl
    # mechanically driven scavenge blower: blade-pass whistle + air roar, both grow with speed²; phasing-gear mesh, very slight
    v = np.clip(rpm / 1500, 0, 1)
    y += np.sin(2 * np.pi * np.cumsum(rpm / 60 * BLOWER) / SR) * v ** 2 * 0.045 * lvl * 3
    y += bp(rng.standard_normal(NS), 700, 3500) * v ** 2 * 0.25 * lvl
    y += np.sin(2 * np.pi * np.cumsum(rpm / 60 * GEAR) / SR) * v ** 1.5 * 0.012 * lvl * 3
    return y * 10 ** (gain_db / 20), fire_s

# ------------------------------------------------------------------ slow-motion design (placed from φ(t))
def crossings(phi, f, level, lo, hi, up=True):
    """first time in [lo, hi] where f(φ) crosses level"""
    m = (t >= lo) & (t <= hi); x = f(phi[m]) - level; tt = t[m]
    s = np.where((x[:-1] < 0) & (x[1:] >= 0))[0] if up else np.where((x[:-1] >= 0) & (x[1:] < 0))[0]
    return float(tt[s[0]]) if len(s) else None

def slowmo(phi, base):
    NS = int(DUR * SR); o = np.zeros(NS + 6 * SR); s0, s1 = T["slow"]
    ev = {"eo": crossings(phi, eX, portA, s0, s1), "io": crossings(phi, iN, portA, s0, s1), "ec": crossings(phi, eX, portA, s0, s1, up=False),
          "ic": crossings(phi, iN, portA, s0, s1, up=False)}
    ph = lambda target: float(np.interp(base + target, phi[int(s0 * IS):int(s1 * IS)], t[int(s0 * IS):int(s1 * IS)]))
    ev["inj"] = ph(343); ev["bang"] = ph(360)
    def put(sig, at, g=1.0):
        i = int(at * SR); m = min(len(sig), len(o) - i)
        if m > 0: o[i:i + m] += sig[:m] * g
    nz = lambda L: rng.standard_normal(int(L * SR)); env = lambda L, a, d: (lambda tt: np.minimum(1, tt / a) * np.exp(-tt / d))(np.arange(int(L * SR)) / SR)
    bp = lambda x, lo, hi, o_=2: signal.sosfilt(signal.butter(o_, [lo, hi], "bandpass", fs=SR, output="sos"), x)
    lp = lambda x, f: signal.sosfilt(signal.butter(2, f, "lowpass", fs=SR, output="sos"), x)
    # exhaust blow-down: a deep warm "pffhhh" as the exhaust ports uncover (pressure falls fast)
    put(bp(nz(2.2), 90, 900) * env(2.2, 0.06, 0.55), ev["eo"], 0.55)
    put(lp(nz(1.0), 220) * env(1.0, 0.02, 0.18), ev["eo"], 0.9)
    # inlet: fresh air rushes in and swirls (the inlet ports are cut at an angle), as long as they stay open
    L = ev["ic"] - ev["io"] + 0.6; tt = np.arange(int(L * SR)) / SR; sw = 0.7 + 0.3 * np.sin(2 * np.pi * 2.6 * tt)
    put(bp(nz(L), 350, 1600) * np.minimum(1, tt / 0.35) * np.minimum(1, (L - tt) / 0.6) * sw, ev["io"], 0.24)
    # ports shut → the air is squeezed: a rising tension (filtered noise sweeping up + a low tone climbing)
    L = ev["bang"] - ev["ic"]; tt = np.arange(int(L * SR)) / SR; x = tt / L
    fc = 200 + 1600 * x ** 2; band = np.zeros_like(tt); nn = rng.standard_normal(len(tt))
    for j in range(0, len(tt), 2048): band[j:j + 2048] = bp(nn[j:j + 2048 + 512], fc[j] / 1.3, fc[j] * 1.3)[:len(band[j:j + 2048])]
    put(band * x ** 1.6 * 0.35 + np.sin(2 * np.pi * np.cumsum(110 + 90 * x) / SR) * x ** 2 * 0.08, ev["ic"])
    # injection: a needle click and a fine high hiss (diesel at ~1,000 bar through tiny holes)
    put(bp(nz(0.02), 2500, 9000) * env(0.02, 0.0005, 0.004), ev["inj"], 0.6)
    L = ev["bang"] - ev["inj"]; tt = np.arange(int(L * SR)) / SR; put(bp(nz(L), 3000, 8000) * np.minimum(1, tt / 0.08), ev["inj"], 0.09)
    # THE BANG, slowed: a crack, a hot roar and a deep boom that rolls round the hall (bass kept slight)
    tb = np.arange(int(3.5 * SR)) / SR
    boom = np.sin(2 * np.pi * np.cumsum(50 + 70 * np.exp(-tb / 0.08)) / SR) * np.exp(-tb / 0.45) * np.minimum(1, tb / 0.004)
    roar = lp(rng.standard_normal(len(tb)), 1400) * np.exp(-tb / 0.45) * np.minimum(1, tb / 0.003)
    crack = signal.sosfilt(signal.butter(2, 1800, "highpass", fs=SR, output="sos"), rng.standard_normal(len(tb))) * np.exp(-tb / 0.03)
    b = boom * 0.42 + roar * 1.0 + crack * 0.55   # slight bass (owner rule): the punch comes from the roar and the crack
    ir = rng.standard_normal(int(3.0 * SR)) * np.exp(-np.arange(int(3.0 * SR)) / SR / 0.7); ir[0] = 0; ir = lp(ir, 2500); tail = signal.fftconvolve(b, ir)[:len(tb) + 2 * SR]
    tail *= np.sqrt(np.mean(b ** 2)) / (np.sqrt(np.mean(tail ** 2)) + 1e-9) * 0.5
    put(b, ev["bang"], 1.0); put(tail, ev["bang"], 1.0)
    # whooshes on the big camera moves (into the cylinder, into slow motion, out to the triangle, out to all 18)
    for at_, g in ((T["iso"] - 0.15, 0.25), (s0 - 0.5, 0.3), (T["tri"] - 0.1, 0.22), (T["all"] - 0.1, 0.2)):
        L = 1.2; tt = np.arange(int(L * SR)) / SR; sh = np.sin(np.pi * tt / L) ** 2
        put(bp(nz(L), 250, 3000) * sh, at_, g)
    o = signal.sosfilt(signal.butter(2, 70, "highpass", fs=SR, output="sos"), o)   # slight bass only
    return o[:NS], ev

# ------------------------------------------------------------------ slight music bed (original): D minor pad, a pulse in the power run
def music():
    NS = int(DUR * SR); tt = np.arange(NS) / SR; o = np.zeros(NS); r2 = np.random.default_rng(3)
    lp = lambda x, f: signal.sosfilt(signal.butter(2, f, "lowpass", fs=SR, output="sos"), x)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12); bar = 2.0
    chords = [(50, 53, 57), (46, 50, 53), (48, 52, 55), (45, 49, 52)]                # Dm Bb C A
    for b in range(int(DUR / bar) + 1):
        c = chords[b % 4]; a0 = int(b * bar * SR); L = int(bar * 1.15 * SR); tq = np.arange(L) / SR
        ch = sum(np.sin(2 * np.pi * hz(m) * tq) + 0.3 * np.sin(2 * np.pi * hz(m + 12) * tq + 1) for m in c)
        e = np.minimum(1, tq / 0.5) * np.minimum(1, (L / SR - tq) / 0.5); m = min(L, NS - a0)
        if m > 0: o[a0:a0 + m] += ch[:m] * e[:m] * 0.05
    p0 = T["power"][0]; beat = 0.5
    for q in range(int((T["end"] - p0) / beat)):
        a0 = int((p0 + q * beat) * SR); L = int(0.3 * SR); tq = np.arange(L) / SR; k = np.sin(2 * np.pi * np.cumsum(48 + 90 * np.exp(-tq * 35)) / SR) * np.exp(-tq * 9)
        m = min(L, NS - a0); o[a0:a0 + m] += k[:m] * 0.25 * min(1, q / 6)
    o = lp(o, 3000); return o / (np.sqrt(np.mean(o ** 2)) + 1e-9)

def measure(x, a, b, name):
    s = x[int(a * SR):int(b * SR)]; F = np.abs(np.fft.rfft(s * np.hanning(len(s)))) ** 2; f = np.fft.rfftfreq(len(s), 1 / SR)
    c = (F * f).sum() / F.sum(); lo = F[(f >= 40) & (f < 200)].sum() / F.sum(); hi = F[f > 2000].sum() / F.sum()
    print(f"  {name:22s} centroid {c:6.0f} Hz   40–200 Hz {lo * 100:4.1f} %   >2 kHz {hi * 100:4.1f} %"); return dict(name=name, centroid=round(c), low=round(lo * 100, 1), high=round(hi * 100, 1))

def main():
    R = real_rpm(); phi, base = picture(R); bank, ps = bang_bank()
    eng, fire_s = engine_track(R, bank, ps, phi=phi)
    # the second engine of a Class 55 joins in the payoff (its own crank, 1.2 % faster: never in step → the warble)
    R2 = real_rpm(1.012); eng2, _ = engine_track(R2, bank, ps)
    NS = len(eng); tt = np.arange(NS) / SR; sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    s0, s1 = T["slow"]; k_slow = sm((tt - (s0 - 0.5)) / 0.5) * (1 - sm((tt - s1) / 0.8))
    k_two = 0.7 * sm((tt - T["iso"] - 0.4) / 0.8) * (1 - sm((tt - (s0 - 0.5)) / 0.5))   # "two pistons": the engine steps back a little
    lpE = signal.sosfilt(signal.butter(2, [110, 900], "bandpass", fs=SR, output="sos"), eng)   # slow-mo: the engine heard 'through the glass', no boom
    bed = eng * (1 - k_slow) * (1 - 0.45 * k_two) + lpE * 0.28 * k_slow
    bed += eng2 * 0.8 * sm((tt - T["pay"]) / 1.2)
    lvl = np.sqrt(np.mean(eng[int(39.5 * SR):int(45 * SR)] ** 2)) + 1e-9
    sl, ev = slowmo(phi, base); sl *= lvl / (np.sqrt(np.mean(sl[int(s0 * SR):int(s1 * SR)] ** 2)) + 1e-9) * 0.9
    mus = music() * lvl * 0.06 * (1 - 0.6 * k_slow)
    out = bed + sl + mus
    tb = ev["bang"]; pre = np.clip((tt - (tb - 0.35)) / 0.3, 0, 1) * (tt < tb)   # a breath-in before the bang: everything dips ~10 dB, then the bang hits on its frame
    out *= 1 - 0.68 * pre ** 1.5
    fade = np.clip(np.minimum(tt / 0.05, (DUR - tt) / 1.8), 0, 1); out *= fade
    print("slow-mo events (s):", {k: round(v, 2) for k, v in ev.items()})
    out = ps.loud(out, -13.0)
    print("spectra:"); tab = [measure(out, 2.6, 4.8, "idle (just started)"), measure(out, 6.5, 8.4, "900 rpm"), measure(out, s0, s1, "slow-mo"),
                              measure(out, 42.5, 44.8, "full power 1,500"), measure(out, 45.5, 48.8, "two engines")]
    with wave.open(os.path.join(HERE, "score.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
    d = lambda a, n=1: [round(float(v), n) for v in a]
    json.dump({"FS": FS, "phi": d(phi[:: IS // FS], 2), "rpm": d(R["rpm"][:: IS // 50]), "ld": d(R["ld"][:: IS // 50], 2), "fire0": round(float(t[np.argmax(R["fire"])]), 3),
               "ev": {k: round(v, 3) for k, v in ev.items()}, "spectra": tab}, open(os.path.join(HERE, "sync.json"), "w"), separators=(",", ":"))
    os.makedirs(os.path.join(HERE, "vo"), exist_ok=True)
    json.dump({"sr": 24000, "lines": [{"key": "end", "text": "", "dur": 2.4, "at": T["end"]}], "duration": DUR}, open(os.path.join(HERE, "vo/lines.json"), "w"), indent=1)
    print(f"score.wav {DUR:.1f}s")

if __name__ == "__main__":
    main()
