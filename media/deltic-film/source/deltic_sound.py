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

# ------------------------------------------------------------------ ONE clock (owner v2): picture speed = sound speed everywhere
# φ(t) = phase of the featured cylinder; the whole engine turns at θ = φ + its firing angle, and the sound's bangs are placed on
# the same θ — so what you see turning is exactly what you hear. It starts from rest and turns slowly (each bang on its own),
# then runs up to the Class 55's real full power, 1,500 rpm (Wikipedia "Napier Deltic": D18-25 1,650 hp at 1,500 rpm), shown
# at true speed (motion blur in the picture). Only the slow-motion part (labelled) leaves real time.
PERM = [0, 4, 2, 5, 1, 3]; FIRE = [[(PERM[k] * 60 + [0, -40, 40][b]) % 360 for k in range(6)] for b in range(3)]
FB, FK = 0, 5; FF = FIRE[FB][FK]
RPM_TOP = 1500.0
def clock():
    s0, s1 = T["slow"]; keys = np.array(T["slowKeys"], float); w = np.zeros(N)
    sm = lambda x: x * x * (3 - 2 * x); cl = lambda x: np.clip(x, 0, 1)
    p0, p1 = T["power"]; off = T["end"] + 0.25; top = RPM_TOP * 6
    for i in range(N):
        ti = t[i]
        if ti < T["iso"]: w[i] = 150 * sm(cl((ti - 0.6) / 2.4)) + 90 * sm(cl((ti - 3.0) / 5.5))
        elif ti < s0: w[i] = 240 + (24 - 240) * sm(cl((ti - (s0 - 0.6)) / 0.6))
    phi = np.cumsum(w) / IS; i0 = int(s0 * IS)
    d = (keys[0, 1] - phi[i0]) % 360; d = d - 360 if d > 180 else d               # land on the first slow-mo key: a few % over 9.5–12
    bump = np.where((t > T["iso"] + 1.0) & (t < s0 - 0.6), np.sin(np.pi * cl((t - T["iso"] - 1.0) / (s0 - 0.6 - T["iso"] - 1.0))) ** 2, 0)
    phi = np.cumsum(w + d * bump / (bump.sum() / IS)) / IS
    base = phi[i0] - keys[0, 1]; P = PchipInterpolator(keys[:, 0], keys[:, 1]); m = (t >= s0) & (t <= s1); phi[m] = base + P(t[m])
    i1 = int(s1 * IS); v1 = float(P.derivative()(s1)); a = phi[i1]; wv = v1
    for i in range(i1 + 1, N):
        ti = t[i]
        if ti < T["all"]: wv = v1 + (180 - v1) * sm(cl((ti - s1) / 1.2))
        elif ti < p0: wv = 180 + 120 * sm(cl((ti - T["all"]) / 3.0))
        elif ti < p1: x = (ti - p0) / (p1 - p0); wv = 300 * (top / 300) ** (x ** 1.35)
        elif ti < off: wv = top * (1 + 0.004 * np.sin(ti * 1.9))
        else: wv = max(0.0, wv - (wv * 1.3 + 300) / IS)
        a += wv / IS; phi[i] = a
    rpm = np.gradient(phi) * IS / 6
    return phi, base, rpm

def lag(b, k): return (k * 3 + b) * 0.055
def visibility():
    """when each cylinder is on screen (story.js reads the same list): [[b, k, [[in, out], ...]], ...]"""
    V = []
    for b in range(3):
        for k in range(6):
            if (b, k) == (FB, FK): iv = [[-1, 1e9]]
            else: iv = [[-1, T["iso"] + lag(b, k) * 0.5], [T["tri"] + 0.3 + b * 0.25, 1e9] if k == FK else [T["all"] + lag(b, k), 1e9]]
            V.append([b, k, iv])
    return V
def audible(iv, x): return any(a + 0.12 <= x < b + 0.12 for a, b in iv)

# ------------------------------------------------------------------ one bang (colour measured from the CC0 two-stroke diesel)
def bang_bank():
    cwd = os.getcwd(); os.chdir(ENG); sys.path.insert(0, ENG)
    import pistonsound as ps
    ps.VOICE["deltic"] = dict(pitch=VOICE["pitch"], crack=VOICE["crack"], air=VOICE["air"], pipe=VOICE["pipe"], bass=VOICE["bass"], top=VOICE["top"], wind=(180, 1600, 0.0))
    ps.PITCH["deltic"] = VOICE["pitch"]; ps.TAU["deltic"] = VOICE["tau"]
    b = ps.grain_bank("deltic"); os.chdir(cwd); return b, ps

def puff_bank():
    """the 'puff' of one cylinder's exhaust heard on its own (owner: every bang must be heard when they are slow): a short
    burst of hot gas through the port belt and manifold — band-passed noise with a fast attack, a warm body and a slight thump"""
    out = []
    for v in range(8):
        L = int(0.22 * SR); tt = np.arange(L) / SR; n = rng.standard_normal(L)
        body = signal.sosfilt(signal.butter(2, [200 * (0.9 + 0.2 * rng.random()), 1500], "bandpass", fs=SR, output="sos"), n) * np.exp(-tt / 0.055)
        snap = signal.sosfilt(signal.butter(2, 1500, "highpass", fs=SR, output="sos"), n) * np.exp(-tt / 0.006)
        thump = np.sin(2 * np.pi * np.cumsum(62 + 50 * np.exp(-tt / 0.015)) / SR) * np.exp(-tt / 0.05)
        g = (body * 1.0 + snap * 0.18 + thump * 0.2) * np.minimum(1, tt / 0.0015); out.append(g / np.sqrt(np.mean(g[:int(0.05 * SR)] ** 2)))
    return out

def engine_track(theta, rpm, vis, bank, puffs, ps, skip=None, two=False):
    """a bang every time θ passes a VISIBLE cylinder's firing angle; loud and long when they are few and slow (each one heard),
    shorter and quieter each as they crowd together, until at 450 a second they fuse into the Deltic howl"""
    NS = int(DUR * SR); y = np.zeros(NS + SR); gcyl = 1 + 0.1 * rng.standard_normal(18); n = 0
    for j, (b, k, iv) in enumerate(vis):
        F = FIRE[b][k]; c = np.floor((theta - F) / 360); idx = np.where(np.diff(c) > 0)[0] + 1
        for i in idx:
            if rpm[i] < 1: continue
            frac = ((c[i] * 360 + F) - theta[i - 1]) / max(1e-9, theta[i] - theta[i - 1]); tx = (i - 1 + frac) / IS
            if not two and not audible(iv, tx): continue
            if skip and skip[0] <= tx <= skip[1] and (b, k) == (FB, FK): continue
            nvis = 18 if two else sum(audible(v[2], tx) for v in vis); rate = max(0.3, nvis * rpm[i] / 60)
            l = float(np.clip(0.35 + 0.65 * rpm[i] / RPM_TOP, 0, 1)); gs, gh = bank["soft"][rng.integers(8)], bank["hard"][rng.integers(8)]
            m_ = min(len(gs), len(gh)); g = gs[:m_] * (1 - l) + gh[:m_] * l
            a = min(1.0, (14 / rate) ** 0.5) * gcyl[j] * (0.9 + 0.2 * rng.random()); s = int(tx * SR)
            ws = float(np.clip((1 / rate - 0.03) / 0.12, 0, 1))           # few & slow → each bang gets its full exhaust puff
            if ws > 0: pf = puffs[rng.integers(8)]; y[s:s + len(pf)] += a * ws * 0.9 * pf
            y[s:s + len(g)] += a * g; n += 1
    y = y[:NS]; tt = np.arange(NS) / SR; r = np.interp(tt, t, rpm); lvl = np.sqrt(np.mean(y ** 2)) + 1e-12
    bp = lambda x, lo, hi: signal.sosfilt(signal.butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
    y = y + VOICE["top"] * signal.sosfilt(signal.butter(2, 1800, "highpass", fs=SR, output="sos"), y)
    pf_, pg = VOICE["pipe"]; y = y + pg * bp(y, pf_ / 1.25, pf_ * 1.25)
    ba, bf = VOICE["bass"]; lo = signal.sosfilt(signal.butter(2, bf, "lowpass", fs=SR, output="sos"), y); lv = np.sqrt(np.mean(lo ** 2)) + 1e-12
    dens = np.clip(np.interp(tt, t, rpm) / 600, 0, 1)                             # bass shelf only once the bangs crowd together
    y = y + ba * dens * (0.4 * lo + 0.4 * np.tanh(lo / lv * 0.7) * lv)
    y = ps.bulk(y, 0.75, r)                                                    # body + short hall (no metal rattle)
    lvl = np.sqrt(np.mean(y[int(44 * SR):int(48 * SR)] ** 2)) + 1e-12; v = np.clip(r / RPM_TOP, 0, 1)
    y += np.sin(2 * np.pi * np.cumsum(r / 60 * BLOWER) / SR) * v ** 2 * 0.045 * lvl * 3        # blower blade-pass whistle
    y += bp(rng.standard_normal(NS), 700, 3500) * v ** 2 * 0.25 * lvl                          # blower air
    y += np.sin(2 * np.pi * np.cumsum(r / 60 * GEAR) / SR) * v ** 1.5 * 0.012 * lvl * 3        # phasing-gear mesh, very slight
    print(f"  bangs placed: {n}")
    return y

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
    phi, base, rpm = clock(); theta = phi + FF; vis = visibility(); bank, ps = bang_bank(); puffs = puff_bank()
    s0, s1 = T["slow"]
    eng = engine_track(theta, rpm, vis, bank, puffs, ps, skip=(s0 - 0.2, s1 + 0.1))
    # the second engine of a Class 55 joins at full power (not shown): its own crank, 1.2 % faster, never in step → the warble
    th2 = np.cumsum(rpm * 1.012 * 6) / IS; m2 = t >= T["pay"] - 0.5
    eng2 = engine_track(th2, rpm * 1.012 * m2, vis, bank, puffs, ps, two=True)
    NS = len(eng); tt = np.arange(NS) / SR; sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    k_slow = sm((tt - (s0 - 0.5)) / 0.5) * (1 - sm((tt - s1) / 0.8))
    lvl = np.sqrt(np.mean(eng[int(44 * SR):int(48 * SR)] ** 2)) + 1e-9
    bed = eng + eng2 * 0.75 * sm((tt - T["pay"]) / 1.2)
    sl, ev = slowmo(phi, base); sl *= lvl / (np.sqrt(np.mean(sl[int(s0 * SR):int(s1 * SR)] ** 2)) + 1e-9) * 0.8
    mus = music() * lvl * 0.05 * (1 - 0.6 * k_slow)
    out = bed + sl + mus
    tb = ev["bang"]; pre = np.clip((tt - (tb - 0.35)) / 0.3, 0, 1) * (tt < tb)   # a breath-in before the slow-mo bang
    out *= 1 - 0.68 * pre ** 1.5
    fade = np.clip(np.minimum(tt / 0.05, (DUR - tt) / 1.8), 0, 1); out *= fade
    print("slow-mo events (s):", {k: round(v, 2) for k, v in ev.items()})
    out = ps.loud(out, -13.0)
    print("spectra:"); tab = [measure(out, 1.5, 8.4, "slow start (each bang)"), measure(out, s0, s1, "slow-mo"), measure(out, 35.5, 39.0, "18 added"),
                              measure(out, 42.0, 44.0, "run-up"), measure(out, 45.0, 47.0, "1,500 rpm"), measure(out, 47.5, 48.9, "two engines")]
    with wave.open(os.path.join(HERE, "score.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
    d = lambda a, n=1: [round(float(v), n) for v in a]
    json.dump({"FS": FS, "phi": d(phi[:: IS // FS], 2), "rpm": d(rpm[:: IS // 50]), "fire0": 0.6, "vis": vis, "ev": {k: round(v, 3) for k, v in ev.items()}, "spectra": tab},
              open(os.path.join(HERE, "sync.json"), "w"), separators=(",", ":"))
    os.makedirs(os.path.join(HERE, "vo"), exist_ok=True)
    json.dump({"sr": 24000, "lines": [{"key": "end", "text": "", "dur": 2.4, "at": T["end"]}], "duration": DUR}, open(os.path.join(HERE, "vo/lines.json"), "w"), indent=1)
    print(f"score.wav {DUR:.1f}s")

if __name__ == "__main__":
    main()
