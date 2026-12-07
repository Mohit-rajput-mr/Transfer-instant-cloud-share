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

# ------------------------------------------------------------------ ONE clock (owner v3): picture speed = sound speed everywhere
# Structure follows the owner's reference: the whole engine → ONE cylinder, slow, every bang heard → slow motion inside it →
# cylinders added ONE BY ONE (the camera goes to each new one; each adds its own bang) → all 18 → run-up to the Class 55's
# real 1,500 rpm (Wikipedia "Napier Deltic": D18-25, 1,650 hp at 1,500 rpm), shown at true speed with motion blur.
PERM = [0, 4, 2, 5, 1, 3]; FIRE = [[(PERM[k] * 60 + [0, -40, 40][b]) % 360 for k in range(6)] for b in range(3)]
FB, FK = 0, 5; FF = FIRE[FB][FK]
RPM_TOP = float(os.environ.get('TOP', 600))     # owner v6: top speed 600 rpm (the Deltic's idle; full power is 1,500)
EPO, IPO = 112.0, 132.0          # exhaust / inlet ports start to open, degrees after firing (from the liner geometry, see crown())
def clock():
    s0, s1 = T["slow"]; keys = np.array(T["slowKeys"], float); w = np.zeros(N)
    sm = lambda x: x * x * (3 - 2 * x); cl = lambda x: np.clip(x, 0, 1); o0 = T["one"][0]
    p0, p1 = T["power"]; off = T["end"] + 0.25; top = RPM_TOP * 6
    for i in range(N):
        ti = t[i]
        if ti < T["iso"]: w[i] = top                                      # opens on the whole engine at full power (owner v5, as the reference)
        elif ti < s0: w[i] = 120 * sm(cl((ti - T["iso"]) / 0.8)) + (24 - 120) * sm(cl((ti - (s0 - 0.6)) / 0.6))
    phi = np.cumsum(w) / IS; i0 = int(s0 * IS)
    # the featured cylinder fires on the first frame it runs alone (o0), and lands on the first slow-motion key at s0
    phi += -float(np.interp(o0, t, phi))
    d = (keys[0, 1] - phi[i0]) % 360; d = d - 360 if d > 180 else d
    bump = np.where((t > o0 + 0.3) & (t < s0 - 0.6), np.sin(np.pi * cl((t - o0 - 0.3) / (s0 - 0.9 - o0))) ** 2, 0)
    phi = phi + np.cumsum(d * bump / (bump.sum() / IS)) / IS
    base = phi[i0] - keys[0, 1]; P = PchipInterpolator(keys[:, 0], keys[:, 1]); m = (t >= s0) & (t <= s1); phi[m] = base + P(t[m])
    i1 = int(s1 * IS); v1 = float(P.derivative()(s1)); a = phi[i1]; wv = v1
    for i in range(i1 + 1, N):
        ti = t[i]
        tr = T["track"]
        if ti < tr: wv = v1 + (180 - v1) * sm(cl((ti - s1) / 1.5))          # cylinders 2 and 3: one turn every 2 s
        elif ti < p0: wv = 180 + 180 * sm(cl((ti - tr) / 1.0))              # adding 4..18: one turn a second, each new one fires on camera
        elif ti < p1: x = (ti - p0) / (p1 - p0); wv = 360 * (top / 360) ** (x ** 1.35)
        elif ti < off: wv = top * (1 + 0.004 * np.sin(ti * 1.9))
        else: wv = max(0.0, wv - (wv * 1.3 + 300) / IS)
        a += wv / IS; phi[i] = a
    rpm = np.gradient(phi) * IS / 6
    return phi, base, rpm

# ------------------------------------------------------------------ the adds, timed so every new cylinder FIRES on camera
# (owner v4: one by one, 2, 3, 4 … 18, the camera on each, its bang seen and heard). Each appears 0.45 s before its own bang.
def schedule(phi):
    th = phi + FF; order = [(b, k) for b, k, _ in T["adds"]]; out = []; prev = None
    for i, (b, k) in enumerate(order):
        early = T["tri"] + 0.2 if i == 0 else prev + 2.0 if i == 1 else T["track"] + 0.5 if i == 2 else prev + 0.85
        fires = [x for x in crossings_of(th, FIRE[b][k]) if x >= early + 0.45]; a = round(fires[0] - 0.45, 3); out.append([b, k, a]); prev = a
    allT = round(prev + 1.6, 2); p0 = allT + 0.5
    return dict(adds=out, all=allT, power=[p0, p0 + 7.0], pay=p0 + 7.0, end=p0 + 28.5, dur=round(p0 + 31.0, 1))     # owner v5: full power held ~20 s longer

# ------------------------------------------------------------------ the PICTURE's crank at speed (owner v4 + reference measured)
# The reference at full power moves the crank ≈60° per frame, every frame sharp (a 6-frame loop at 30 fps) → it reads FAST.
# True 1,500 rpm at 50 fps is 180° a frame: the pistons flip between two positions and read as SLOW. So the picture's crank
# speed eases into a cap of 60° a frame (as a camera strobe would show it); the SOUND stays at the true 1,500 rpm.
CAP = 60.0 * 50
def picture_phase(phi):
    """capped picture crank. The angle it loses while capped is rounded to WHOLE turns in each fast stretch, so the picture is
    exactly in phase with the sound again afterwards (v6 bug: the full-speed opening left it 186° off → slow-mo bang out of sync)"""
    w = np.gradient(phi) * IS; kn = 0.5 * CAP; wp = np.where(w > kn, kn + (CAP - kn) * np.tanh((w - kn) / (CAP - kn)), w)   # exact below the knee
    G = np.cumsum(w - wp) / IS; G -= G[0]
    fast = w > kn; i = 0; n = len(w); shift = 0.0; out = G.copy()
    while i < n:
        if not fast[i]: out[i] = G[i] + shift; i += 1; continue
        a = i
        while i < n and fast[i]: i += 1
        b = i - 1; g0 = G[a - 1] if a > 0 else 0.0; d = G[b] - g0; tgt = round(d / 360) * 360
        k = tgt / d if abs(d) > 1e-9 else 1.0
        out[a:b + 1] = g0 + shift + (G[a:b + 1] - g0) * k
        shift += tgt - d
    return phi - out

def lag(b, k): return (k * 3 + b) * 0.04
def visibility():
    """when each cylinder is on screen (story.js reads this same list): [[b, k, [[in, out], ...]], ...]"""
    add = {(b, k): ta for b, k, ta in T["adds"]}; V = []
    for b in range(3):
        for k in range(6):
            iv = [[-1, 1e9]] if (b, k) == (FB, FK) else [[-1, T["iso"] + lag(b, k) * 0.5], [add[(b, k)], 1e9]]
            V.append([b, k, iv])
    return V
def audible(iv, x): return any(a + 0.1 <= x < b + 0.1 for a, b in iv)

# ------------------------------------------------------------------ one bang (colour measured from the CC0 two-stroke diesel)
def bang_bank():
    cwd = os.getcwd(); os.chdir(ENG); sys.path.insert(0, ENG)
    cwd = os.getcwd(); os.chdir(ENG); sys.path.insert(0, ENG); import pistonsound as ps; os.chdir(cwd)
    ps.VOICE["deltic"] = dict(pitch=VOICE["pitch"], crack=VOICE["crack"], air=VOICE["air"], pipe=VOICE["pipe"], bass=VOICE["bass"], top=VOICE["top"], wind=(180, 1600, 0.0))
    ps.PITCH["deltic"] = VOICE["pitch"]; ps.TAU["deltic"] = VOICE["tau"]
    b = ps.grain_bank("deltic"); os.chdir(cwd); return b, ps

# ------------------------------------------------------------------ THE PISTON SOUND (physics, owner v3: "the engine sounds because of its pistons")
# Measured in the owner's reference: every slow bang = a sharp crack + a deep ring at 60–66 Hz dying in ~30 ms (1/e), with
# overtones; at speed those pulses fuse into a harmonic drone (lines every bang-rate Hz). Physics of one cylinder's firing:
#  1. combustion knock at θ = firing angle: the pressure rise (diesel ignition) rings the liner/crankcase → a sharp click
#  2. exhaust blow-down at θ = firing + 112° (exhaust ports uncover): a pressure pulse into that bank's exhaust pipe, which
#     rings at its quarter-wave modes f = (2n−1)·c / 4L (hot gas c ≈ 550 m/s, L ≈ 2.0–2.2 m → ≈ 63–69 Hz, 190–205, 315–345 …),
#     Q ≈ 6 (τ = Q/πf ≈ 30 ms, the reference's decay); the open end radiates ∝ d/dt (the higher modes come through), plus the
#     gas's own turbulent rush
#  3. inlet ports open at +132°: the blower air breathes in (soft)
# One bank = one pipe length (three manifolds → three slightly different notes, like the real engine's three exhausts).
REFBANG = True; MATCH = os.environ.get('MATCH', '1') == '1'; ROUGH = os.environ.get('ROUGH', '1') == '1'
C_GAS = 550.0; PIPE_L = [1.90, 1.83, 1.97]   # f1 ≈ 72/75/70 Hz, 3·f1 ≈ 210–225 Hz (the reference's full-power lines sit at 150–280 Hz)
def piston_bank():
    def ring(f1, n=4, Q=6.0, L=0.45):
        tt = np.arange(int(L * SR)) / SR; y = np.zeros_like(tt)
        for q in range(1, n + 1):
            f = (2 * q - 1) * f1; tau = Q / (np.pi * f); y += np.sin(2 * np.pi * f * tt) * np.exp(-tt / tau) * (1.0 / q ** 0.6)
        return y * np.minimum(1, tt / 0.0008)
    out = {"knock": [], "modes": [[], [], []], "rush": [], "breath": [], "f1": []}
    for v in range(8):
        L = int(0.06 * SR); tt = np.arange(L) / SR; n = rng.standard_normal(L)
        k = signal.sosfilt(signal.butter(2, [1100, 5200], "bandpass", fs=SR, output="sos"), n) * np.exp(-tt / 0.0045)
        k += np.sin(2 * np.pi * (1650 + 300 * rng.random()) * tt) * np.exp(-tt / 0.006) * 0.6
        k = signal.sosfilt(signal.butter(2, 400, "highpass", fs=SR, output="sos"), np.concatenate([[3.0], k[1:]]))
        out["knock"].append(k / np.abs(k).max())
        Lt = int(0.35 * SR); tt2 = np.arange(Lt) / SR; ft = 44 + 30 * np.exp(-tt2 / 0.05)
        th_ = np.sin(2 * np.pi * np.cumsum(ft) / SR) * np.exp(-tt2 / 0.09) * np.minimum(1, tt2 / 0.0015); out.setdefault("thump", []).append(th_ / np.abs(th_).max())
        for b in range(3):
            f1 = C_GAS / (4 * PIPE_L[b]) * (0.98 + 0.04 * rng.random()); Lr = int(0.32 * SR); tt = np.arange(Lr) / SR; M = []
            for q in range(1, 5):
                f = (2 * q - 1) * f1; tau = 6.0 / (np.pi * f); m = np.sin(2 * np.pi * f * tt) * np.exp(-tt / tau) * np.minimum(1, tt / 0.0008) / q ** 0.6
                m = m + 0.35 * np.gradient(m) * SR / (2 * np.pi * 300)               # radiation from the open pipe end
                M.append(m - np.linspace(m.mean() * 2, 0, Lr))                       # no DC
            out["modes"][b].append((np.array(M), f1))
        Ln = int(0.2 * SR); tn = np.arange(Ln) / SR
        out["rush"].append(signal.sosfilt(signal.butter(2, [180, 1300], "bandpass", fs=SR, output="sos"), rng.standard_normal(Ln)) * np.exp(-tn / 0.018))
        L = int(0.15 * SR); tt = np.arange(L) / SR
        out["breath"].append(signal.sosfilt(signal.butter(2, [400, 2200], "bandpass", fs=SR, output="sos"), rng.standard_normal(L)) * np.sin(np.pi * tt / tt[-1]) ** 2)
    pk = max(np.abs(M.sum(0)).max() for bb in out["modes"] for M, _ in bb)
    out["modes"] = [[(M / pk, f1) for M, f1 in bb] for bb in out["modes"]]
    out["rush"] = [x / np.abs(x).max() for x in out["rush"]]
    # owner v6: "use the reference's single bang for all" — 5 isolated bangs cut from the owner's reference (sounds/ref_bangs.json)
    meta = json.load(open(os.path.join(HERE, "sounds/ref_bangs.json"))); w = wave.open(os.path.join(HERE, "sounds/ref_bangs.wav"))
    z = np.frombuffer(w.readframes(w.getnframes()), "<i2") / 32000; Ls = int(meta["slot"] * meta["sr"])
    out["ref"] = [z[i * Ls:(i + 1) * Ls] for i in range(meta["n"])]
    # owner v8: on a phone the 62 Hz body is inaudible → a "phone" version of each bang: + harmonics of its own ring (soft
    # saturation, heard as the same deep note through small speakers) + the reference's sharp crack (12.383 s) on top
    wc = wave.open(os.path.join(HERE, "sounds/ref_crack.wav")); cr = np.frombuffer(wc.readframes(wc.getnframes()), "<i2") / 32000
    hp = lambda v, f: signal.sosfilt(signal.butter(2, f, "highpass", fs=SR, output="sos"), v)
    out["refP"] = []
    for r_ in out["ref"]:
        h = hp(np.tanh(5 * r_), 160); c = np.zeros_like(r_); c[:min(len(cr), len(r_))] = cr[:len(r_)]
        v = 0.55 * r_ + 1.1 * h / (np.abs(h).max() + 1e-9) + 0.9 * c; out["refP"].append(v / np.abs(v).max())
    for kk in ("knock", "breath"): out[kk] = [x / (np.abs(x).max() + 1e-9) for x in out[kk]]
    return out

def crossings_of(theta, ang):
    c = np.floor((theta - ang) / 360); idx = np.where(np.diff(c) > 0)[0] + 1
    return [((i - 1) + ((c[i] * 360 + ang) - theta[i - 1]) / max(1e-9, theta[i] - theta[i - 1])) / IS for i in idx]

def engine_track(theta, rpm, vis, PB, skip=None, every=False):
    """every VISIBLE cylinder: knock on its firing angle, blow-down ring when its exhaust ports open, a breath at the inlet"""
    NS = int(DUR * SR); y = np.zeros(NS + SR); gc = 1 + float(os.environ.get('SPREAD', 0.25)) * rng.standard_normal(18); n = 0
    def put(sig, tx, a):
        s = int(tx * SR)
        if 0 <= s < NS: m = min(len(sig), NS + SR - s); y[s:s + m] += a * sig[:m]
    for j, (b, k, iv) in enumerate(vis):
        F = FIRE[b][k]
        for tf in crossings_of(theta, F):
            if not every and not audible(iv, tf): continue
            if skip and skip[0] <= tf <= skip[1] and (b, k) == (FB, FK): continue
            r = float(np.interp(tf, t, rpm))
            if r < 1: continue
            nvis = 18 if every else sum(audible(v[2], tf) for v in vis); rate = max(0.3, nvis * r / 60)
            a = min(1.0, (10 / rate) ** 0.33) * gc[j] * (0.9 + 0.2 * rng.random()) ** (1 - min(1.0, rate / 120)); ld = float(np.clip(0.55 + 0.45 * r / RPM_TOP, 0, 1))
            if REFBANG:                                                       # the reference's own bang, exactly on this cylinder's firing
                if rate < 40:   # single, countable bangs (one cylinder … adding): the phone-audible bang, louder (+8 dB when alone)
                    put(PB["refP"][j % len(PB["refP"])], tf, a * ld * (1 + 2.1 * (1 - rate / 40))); n += 1; continue
                if ROUGH:   # a real engine is never a perfect pulse train: each firing a different bang, ±0.6 ms, ±15 % → a rumble, not one tone
                    put(PB["ref"][rng.integers(len(PB["ref"]))], tf + rng.uniform(-6e-4, 6e-4), a * ld * rng.uniform(0.85, 1.15)); n += 1; continue
                put(PB["ref"][j % len(PB["ref"])], tf, a * ld); n += 1; continue
            put(PB["knock"][rng.integers(8)], tf, a * 0.75 * ld); n += 1
            # the exhaust blow-down happens when the ports uncover: 112° later at this crank speed. The pipe is driven by its bank's
            # pulses at rb = (bank firing rate); a pipe mode below the drive rate can't build up between pulses → weight 1/(1+(rb/f)^2)
            M, f1 = PB["modes"][b][j % 8]; rb = rate / 3; wq = [1 / (1 + (rb / ((2 * q - 1) * f1)) ** 2) * (1 / q) ** (1.6 * min(1.0, rate / 120)) for q in range(1, 5)]
            br = min(1.0, rate / 60); dt = EPO / (6 * max(r, 1))
            put(np.tensordot(wq, M, 1), tf + dt, a * ld * (1.0 + 0.3 * br)); put(PB["rush"][rng.integers(8)], tf + dt, a * ld * (0.45 - 0.3 * br))
            put(PB["thump"][j % 8], tf, a * 0.5 * (1 - br) ** 2)        # the combustion itself: a deep body thump ON the bang
            put(PB["knock"][rng.integers(8)], tf, a * 0.22 * ld * (1 - 0.7 * br))
            dt2 = IPO / (6 * max(r, 1)); put(PB["breath"][rng.integers(8)], tf + dt2, a * 0.12)
    y = signal.sosfilt(signal.butter(4, 30, "highpass", fs=SR, output="sos"), y[:NS])
    # the room: a few early reflections and a short tail (a big engine shed), nothing else added
    lvl = np.sqrt(np.mean(y ** 2)) + 1e-9; Lr = int(0.7 * SR); tr = np.arange(Lr) / SR; ir = rng.standard_normal(Lr) * np.exp(-tr / 0.12) * 0.08; ir[0] = 0
    for dly, gn in ((0.017, 0.35), (0.029, 0.25), (0.043, 0.18)): ir[int(dly * SR)] += gn
    ir = signal.sosfilt(signal.butter(2, 3500, "lowpass", fs=SR, output="sos"), ir); hall = signal.fftconvolve(y, ir)[:NS]
    y = y + hall * lvl / (np.sqrt(np.mean(hall ** 2)) + 1e-9) * (0.0 if REFBANG else 0.3)
    print(f"  piston firings placed: {n}")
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
    boom = sum(np.sin(2 * np.pi * (2 * q - 1) * 52 * tb) * np.exp(-tb / (0.16 / (2 * q - 1) ** 0.5)) / q for q in (1, 2, 3)) * np.minimum(1, tb / 0.002)   # the reference's 63 Hz ring, slowed
    roar = lp(rng.standard_normal(len(tb)), 1400) * np.exp(-tb / 0.45) * np.minimum(1, tb / 0.003)
    crack = signal.sosfilt(signal.butter(2, 1800, "highpass", fs=SR, output="sos"), rng.standard_normal(len(tb))) * np.exp(-tb / 0.03)
    b = boom * 1.0 + roar * 0.8 + crack * 0.9
    if REFBANG:   # owner v6: the reference's own bang, plus the same bang played at half speed (an octave deeper) for the slow motion
        meta = json.load(open(os.path.join(HERE, "sounds/ref_bangs.json"))); w_ = wave.open(os.path.join(HERE, "sounds/ref_bangs.wav"))
        z = np.frombuffer(w_.readframes(w_.getnframes()), "<i2") / 32000; Ls = int(meta["slot"] * meta["sr"]); rb_ = z[Ls:2 * Ls]; rb_ = rb_ + 0.9 * signal.sosfilt(signal.butter(2, 160, "highpass", fs=SR, output="sos"), np.tanh(5 * rb_)) / 1.5
        slow = signal.resample(rb_, 2 * len(rb_)); b = np.zeros(len(tb)); b[:len(rb_)] += rb_; b[:len(slow)] += 0.8 * slow; b += 0.25 * roar   # slight bass (owner rule): the punch comes from the roar and the crack
    ir = rng.standard_normal(int(3.0 * SR)) * np.exp(-np.arange(int(3.0 * SR)) / SR / 0.7); ir[0] = 0; ir = lp(ir, 2500); tail = signal.fftconvolve(b, ir)[:len(tb) + 2 * SR]
    tail *= np.sqrt(np.mean(b ** 2)) / (np.sqrt(np.mean(tail ** 2)) + 1e-9) * 0.5
    put(b, ev["bang"], 1.0); put(tail, ev["bang"], 1.0)
    # whooshes on the big camera moves (into the cylinder, into slow motion, out to the triangle, out to all 18)
    for at_, g in ((T["iso"] - 0.15, 0.25), (s0 - 0.5, 0.3), (T["tri"] - 0.1, 0.22), (T["track"] - 0.1, 0.2), (T["all"] - 0.1, 0.2)):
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

REF = "/tmp/claude-0/-home-user-Transfer-instant-cloud-share/e16ec05d-62c3-5828-85fc-a93bf045b589/scratchpad/ra/ref.wav"
def ltas(x, a, b, n=8192):
    s = x[int(a * SR):int(b * SR)]; return np.mean([np.abs(np.fft.rfft(s[i:i + n] * np.hanning(n))) ** 2 for i in range(0, len(s) - n, n // 2)], 0)
def match_ref(y, rpm):
    """EQ the full-power engine so its long-term spectrum (1/3-octave) has the reference's tonal balance; fades in with rpm"""
    if not MATCH or not os.path.exists(REF): print("  (EQ skipped)"); return y
    w = wave.open(REF); x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(float); x = x[::w.getnchannels()] / 32768
    f = np.fft.rfftfreq(8192, 1 / SR); R = ltas(x, 35.8, 38.5); O = ltas(y, T["pay"] + 1, T["end"] - 1)
    g = np.ones_like(f)
    for i, fc in enumerate(f):
        if fc < 25: g[i] = 0; continue
        m = (f > fc / 2 ** (1 / 6)) & (f < fc * 2 ** (1 / 6)); g[i] = np.sqrt(R[m].sum() / R.sum() / (O[m].sum() / O.sum() + 1e-12))
    g = np.clip(g, 10 ** (-15 / 20), 10 ** (15 / 20)); g[f < 25] = 0
    h = signal.firwin2(4097, f / (SR / 2), g); ye = signal.fftconvolve(y, h)[2048:2048 + len(y)]
    i0, i1 = int((T["pay"] + 1) * SR), int((T["end"] - 1) * SR); ye *= np.sqrt(np.mean(y[i0:i1] ** 2) / (np.mean(ye[i0:i1] ** 2) + 1e-12))
    r = np.interp(np.arange(len(y)) / SR, t, rpm); wk = np.clip((r - 500) / 700, 0, 1); return y * (1 - wk) + ye * wk

def measure(x, a, b, name):
    s = x[int(a * SR):int(b * SR)]; F = np.abs(np.fft.rfft(s * np.hanning(len(s)))) ** 2; f = np.fft.rfftfreq(len(s), 1 / SR)
    c = (F * f).sum() / F.sum(); lo = F[(f >= 40) & (f < 200)].sum() / F.sum(); hi = F[f > 2000].sum() / F.sum(); mid = F[(f >= 200) & (f < 800)].sum() / F.sum(); sub = F[f < 40].sum() / F.sum()
    print(f"  {name:22s} centroid {c:6.0f} Hz  <40 {sub*100:4.1f}  40–200 Hz {lo * 100:4.1f} %  200-800 {mid*100:4.1f}  >2 kHz {hi * 100:4.1f} %"); return dict(name=name, centroid=round(c), low=round(lo * 100, 1), high=round(hi * 100, 1))

def main():
    phi, base, rpm = clock(); sc = schedule(phi)
    if any(sc[k] != T[k] for k in sc):                                    # the adds move "all"/"power"/"dur": write and run again
        T.update(sc); json.dump(T, open(os.path.join(HERE, "timeline.json"), "w"), indent=0); print("timeline updated → rerun"); os.execv(sys.executable, [sys.executable] + sys.argv)
    phiP = picture_phase(phi); theta = phi + FF; vis = visibility(); PB = piston_bank(); s0, s1 = T["slow"]
    eng = engine_track(theta, rpm, vis, PB, skip=(s0 - 0.05, s1 + 0.05))
    NS = len(eng); tt = np.arange(NS) / SR
    lvl = np.sqrt(np.mean(eng[int(45 * SR):int(48 * SR)] ** 2)) + 1e-9
    eng = match_ref(eng, rpm)
    sl, ev = slowmo(phi, base); sl *= lvl / (np.sqrt(np.mean(sl[int(s0 * SR):int(s1 * SR)] ** 2)) + 1e-9) * 0.7
    out = eng + sl
    tb = ev["bang"]; pre = np.clip((tt - (tb - 0.35)) / 0.3, 0, 1) * (tt < tb); out *= 1 - 0.68 * pre ** 1.5
    fade = np.clip(np.minimum(tt / 0.05, (DUR - tt) / 1.8), 0, 1); out *= fade
    print("slow-mo events (s):", {k: round(v, 2) for k, v in ev.items()})
    cwd = os.getcwd(); os.chdir(ENG); sys.path.insert(0, ENG); import pistonsound as ps; os.chdir(cwd)
    out = ps.loud(out, -13.0)
    print("spectra:"); tab = [measure(out, 0.3, T["iso"] - 0.1, "opening full power"), measure(out, T["one"][0] - 0.1, T["one"][1], "one cylinder"), measure(out, s0, s1, "slow-mo"), measure(out, T["tri"], T["track"], "cyl 2-3"), measure(out, T["track"], T["all"], "adding 4..18"),
                              measure(out, T["power"][0], T["power"][0] + 4, "run-up"), measure(out, T["pay"] + 1, T["end"] - 1, "1,500 rpm hold")]
    with wave.open(os.path.join(HERE, "score.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
    d = lambda a, n=1: [round(float(v), n) for v in a]
    json.dump({"FS": FS, "phi": d(phiP[:: IS // FS], 2), "phiTrue": d(phi[:: IS // FS], 1), "rpm": d(rpm[:: IS // 50]), "vis": vis, "ev": {k: round(v, 3) for k, v in ev.items()}, "spectra": tab},
              open(os.path.join(HERE, "sync.json"), "w"), separators=(",", ":"))
    os.makedirs(os.path.join(HERE, "vo"), exist_ok=True)
    json.dump({"sr": 24000, "lines": [{"key": "end", "text": "", "dur": 2.4, "at": T["end"]}], "duration": DUR}, open(os.path.join(HERE, "vo/lines.json"), "w"), indent=1)
    print(f"score.wav {DUR:.1f}s")

if __name__ == "__main__":
    main()
