# LAMBORGHINI V12 — one clock for picture and sound (ENGINE_FILM_RULES: every bang on its piston's firing angle, no metal
# vibration, slight bass, the engine's own researched voice). Structure as the Deltic film (owner 2026-12-14): the whole engine
# at full speed → ONE cylinder, then its four strokes in slow motion → the other 11 added one by one in firing order, each
# firing on camera, faster and faster → all 12 → run-up to 8,500 rpm.
#
# Real engine: Lamborghini L539 (Aventador SVJ): 6,498 cc 60° V12, naturally aspirated, bore 95 mm × stroke 76.4 mm,
# 770 PS at 8,500 rpm, firing order 1-12-4-9-2-11-6-7-3-10-5-8 (cylinders 1–6 left bank, 7–12 right bank, front to back).
# Four-stroke: each cylinder fires once every two crank turns; 12 cylinders → a bang every 60° of the crank.
# At 8,500 rpm that is 12 × 8,500 / 120 = 850 bangs a second: the pulse rate IS the V12 scream (each bank: 425 a second).
# No free recording of this exact engine was found, so the sound is MODELLED from the engine's own numbers: each firing sends
# a pressure pulse down that bank's short tuned headers (quarter-wave modes of hot gas), on the exact crank angle the picture
# shows. Nothing from any video or recording is used.
# Run: python3 v12_sound.py → score.wav, sync.json, timeline.json, vo/lines.json
import json, os, wave, numpy as np
from scipy import signal
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000; IS = 2000; FS = 250; FPS = 50
rng = np.random.default_rng(12)
ORDER = [1, 12, 4, 9, 2, 11, 6, 7, 3, 10, 5, 8]
FIRE = {c: k * 60 for k, c in enumerate(ORDER)}          # θ (deg, 720° cycle) at which cylinder c fires; cylinder 1 at 0
BANK = {c: (0 if c <= 6 else 1) for c in ORDER}
SEQ = list(range(1, 13))                                   # the order the cylinders are ADDED in (by position, not firing order)
TOP = 8500.0; IDLE = 1000.0

# ------------------------------------------------------------------ timeline (s)
T = dict(iso=4.4, one=[5.4, 9.2], slow=[9.2, 25.2])
S0, S1 = T["slow"]
# slow-motion keys: (t, pp) with pp = θ − firing angle of cylinder 1; valves (engines.js): intake open 340–580, exhaust 140–380
KEYS = [(0.0, 330), (1.2, 382), (4.2, 570), (7.0, 698), (7.9, 720), (8.5, 737), (11.0, 850), (12.3, 900), (15.6, 1075), (16.0, 1100)]
KEYS = [(S0 + a, b) for a, b in KEYS]

sm = lambda x: x * x * (3 - 2 * x); cl = lambda x: np.clip(x, 0, 1)

def crossings_of(theta, ang, t):
    c = np.floor((theta - ang) / 720); idx = np.where(np.diff(c) > 0)[0] + 1
    return [float(t[i - 1] + ((c[i] * 720 + ang) - theta[i - 1]) / max(1e-9, theta[i] - theta[i - 1]) / IS) for i in idx]

def clock(T, N):
    t = np.arange(N) / IS; w = np.zeros(N); top = TOP * 6; o0 = T["one"][0]
    for i in range(N):
        ti = t[i]
        if ti < T["iso"]: w[i] = top
        elif ti < S0: w[i] = top * np.exp(-(ti - T["iso"]) / 0.18) + 450 * sm(cl((ti - T["iso"]) / 0.9))   # 450°/s: one cycle every 1.6 s
    phi = np.cumsum(w) / IS
    phi -= float(np.interp(o0, t, phi))                    # cylinder 1 fires on the first frame it runs alone
    i0 = int(S0 * IS); key0 = KEYS[0][1]
    d = (key0 - phi[i0]) % 720; d = d - 720 if d > 360 else d
    bump = np.where((t > o0 + 0.3) & (t < S0 - 0.3), np.sin(np.pi * cl((t - o0 - 0.3) / (S0 - 0.6 - o0))) ** 2, 0)
    phi = phi + np.cumsum(d * bump / (bump.sum() / IS)) / IS
    base = phi[i0] - key0; P = PchipInterpolator([k[0] for k in KEYS], [k[1] for k in KEYS]); m = (t >= S0) & (t <= S1); phi[m] = base + P(t[m])
    i1 = int(S1 * IS); v1 = float(P.derivative()(S1)); a = phi[i1]; wv = v1
    for i in range(i1 + 1, N):
        ti = t[i]
        if ti < T["track"]: wv = v1 + (360 - v1) * sm(cl((ti - S1) / 1.2))              # first adds: one crank turn a second
        elif ti < T["all"]: wv = 360 + 540 * sm(cl((ti - T["track"]) / 6.0))             # then quicker and quicker: 900°/s (150 rpm)
        elif ti < T["power"][0]: wv = 900
        elif ti < T["off"]: wv = 6 * power_rpm(ti - T["power"][0], wv / 6, 1 / IS)

        else: wv = max(0.0, wv - (wv * 1.6 + 400) / IS)
        a += wv / IS; phi[i] = a
    rpm = np.gradient(phi) * IS / 6
    return t, phi, base, rpm

# ------------------------------------------------------------------ the run (owner 2026-12-14): idle → launch → 1st → shift → 2nd →
# shift → 3rd gear, one long full-power pull to 8,500 rpm, held. Aventador SVJ: 7-speed ISR (single-clutch, paddles). At the upshift the
# throttle/ignition backs off while the rpm falls by the ratio step, but the engine NEVER stops firing (owner 2026-12-14: a silent cut
# sounded like a hole — the other engine films keep firing at low load through the shift): the bangs go on, softer, + exhaust pops. Ratios (approx.,
# published Aventador ISR): 1st 3.91, 2nd 2.44, 3rd 1.81 → the rpm falls to ×0.62 (1→2) and ×0.74 (2→3).
G = [3.91, 2.44, 1.81]; UP = 8250.0; SHIFT_LOAD = 0.55
# owner 2026-12-14: "the acceleration should increase gradually, slowly" → a long, smooth run: 3 s up to idle, a slow clutch
# take-up, and each gear a steady climb that gathers pace (no jump), 3rd gear easing into the limiter
PW = dict(idle=3.0, launch=3.8, slip=0.9, g1=3.2, g2=3.8, g3=5.5, hold=4.0, drop=0.18)
def gear_times():
    L = PW["launch"]; s1 = L + PW["slip"] + PW["g1"]; s2 = s1 + PW["drop"] + PW["g2"]; top = s2 + PW["drop"] + PW["g3"]
    return dict(launch=L, s1=s1, s2=s2, top=top, off=top + PW["hold"])
GT = gear_times()
def power_rpm(x, r, dt):
    """rpm at x s after the run starts (r = the rpm a step before, for the falls)"""
    if x < PW["idle"]: return 150 + (IDLE - 150) * float(sm(cl(x / PW["idle"])))
    if x < GT["launch"]: return IDLE * (1 + 0.02 * np.sin(x * 9))
    if x < GT["launch"] + PW["slip"]: k = (x - GT["launch"]) / PW["slip"]; return IDLE + (3500 - IDLE) * float(sm(k))      # launch: the clutch takes up slowly
    def climb(a, b, x0, d, pw):   # pw 0: gathers pace (slope 0.6 → 1.4); pw 1: smooth start and a soft arrival at the top
        k = float(cl((x - x0) / d)); return a + (b - a) * (k * (0.6 + 0.4 * k) if pw == 0 else float(sm(k)))
    if x < GT["s1"]: return climb(3500, UP, GT["launch"] + PW["slip"], PW["g1"], 0)
    if x < GT["s1"] + PW["drop"]: return r + (UP * G[1] / G[0] - r) * min(1, dt / 0.045)                                    # shift 1 → 2
    if x < GT["s2"]: return climb(UP * G[1] / G[0], UP, GT["s1"] + PW["drop"], PW["g2"], 0)
    if x < GT["s2"] + PW["drop"]: return r + (UP * G[2] / G[1] - r) * min(1, dt / 0.045)                                    # shift 2 → 3
    if x < GT["top"]: return climb(UP * G[2] / G[1], TOP, GT["s2"] + PW["drop"], PW["g3"], 1)
    return TOP * (1 + 0.003 * np.sin(x * 2.3))

def schedule(t, phi):
    """the 11 adds IN SEQUENCE along the engine (owner 2026-12-14: no random positions): 2–6 down the left bank, then 7–12 down
    the right bank, front to back; each appears 0.45 s before its own bang (its own firing angle), so it comes in and fires on camera"""
    out = []; prev = S1 + 0.4
    for i, c in enumerate(SEQ[1:]):
        gap = 1.3 if i < 3 else 1.0 if i < 7 else 0.75
        early = prev + (0.0 if i == 0 else gap)
        fires = [x for x in crossings_of(phi, FIRE[c], t) if x >= early + 0.45]
        a = round(fires[0] - 0.45, 3); out.append([c, a]); prev = a
    allT = round(prev + 1.4, 2); p0 = round(allT + 2.6, 2); off = round(p0 + GT["off"], 3)
    return dict(adds=out, track=out[3][1] if len(out) > 3 else allT, all=allT, power=[p0, round(p0 + GT["top"], 3)], pay=round(p0 + GT["top"], 3), off=off, end=round(off + 1.0, 3), dur=round(off + 3.5, 1),
                gears=[[round(p0 + GT["launch"], 3), 1], [round(p0 + GT["s1"], 3), 2], [round(p0 + GT["s2"], 3), 3]],
                shifts=[[round(p0 + GT["s1"], 3), round(p0 + GT["s1"] + PW["drop"], 3)], [round(p0 + GT["s2"], 3), round(p0 + GT["s2"] + PW["drop"], 3)]])

def picture_phase(phi):   # owner 2026-12-14: the pistons run at the SOUND's speed — the picture is the true crank (motion blur in story.js)
    return phi.copy()
def picture_phase_capped(phi):
    """the picture's crank: exact below the knee, capped at CAP°/frame above it (a 8,500 rpm crank turns 142×/s); the angle lost
    while capped is rounded to WHOLE 720° cycles in each fast stretch, so pistons, valves and cams are exactly in phase again after"""
    CAP = 28.0 * FPS
    w = np.gradient(phi) * IS; kn = 0.5 * CAP; wp = np.where(w > kn, kn + (CAP - kn) * np.tanh((w - kn) / (CAP - kn)), w)
    G = np.cumsum(w - wp) / IS; G -= G[0]
    fast = w > kn; i = 0; n = len(w); shift = 0.0; out = G.copy()
    while i < n:
        if not fast[i]: out[i] = G[i] + shift; i += 1; continue
        a = i
        while i < n and fast[i]: i += 1
        b = i - 1; g0 = G[a - 1] if a > 0 else 0.0; d = G[b] - g0; tgt = round(d / 720) * 720
        k = tgt / d if abs(d) > 1e-9 else 1.0
        out[a:b + 1] = g0 + shift + (G[a:b + 1] - g0) * k
        shift += tgt - d
    return phi - out

def visibility(T):
    lag = lambda c: (ORDER.index(c)) * 0.04
    add = {c: a for c, a in T["adds"]}
    return [[c, [[-1, 1e9]] if c == 1 else [[-1, T["iso"] + lag(c)], [add[c], 1e9]]] for c in ORDER]
def audible(iv, x): return any(a + 0.1 <= x < b + 0.1 for a, b in iv)

# ------------------------------------------------------------------ the V12's own voice (modelled from its numbers)
# Short equal-length headers per bank into a 6-into-1 collector: hot gas c ≈ 600 m/s, primary + collector ≈ 1.05 / 1.1 m
# → quarter-wave modes ≈ 143 / 136 Hz, 3×, 5×, 7× … ; a light, high crack (small bore, high compression 11.8:1), a dry rasp.
C_GAS = 600.0; PIPE = [1.05, 1.10]
def bank_ir(b, L=0.22):
    tt = np.arange(int(L * SR)) / SR; f1 = C_GAS / (4 * PIPE[b]); y = np.zeros_like(tt)
    for q in range(1, 9):
        f = (2 * q - 1) * f1; Q = 5.5 + q * 0.8; tau = Q / (np.pi * f); y += np.sin(2 * np.pi * f * tt) * np.exp(-tt / tau) / q ** 0.55
    y = y + 0.5 * np.gradient(y) * SR / (2 * np.pi * 900)                   # radiation from the open tail pipes (lifts the top)
    y *= np.minimum(1, tt / 0.0004); return y / np.abs(y).max()
def bark(seed):
    """one countable bang (one cylinder alone, the adds): crack + the bank's ring + a short low body — our own synthesis"""
    r = np.random.default_rng(seed); L = int(0.5 * SR); tt = np.arange(L) / SR
    crack = signal.sosfilt(signal.butter(2, [1500, 7000], "bandpass", fs=SR, output="sos"), r.standard_normal(L)) * np.exp(-tt / 0.006)
    f0 = 96 + 8 * r.random(); body = np.sin(2 * np.pi * np.cumsum(f0 + 50 * np.exp(-tt / 0.03)) / SR) * np.exp(-tt / 0.07) * np.minimum(1, tt / 0.001)
    ring = signal.fftconvolve(np.concatenate([[1.0], np.zeros(L - 1)]), bank_ir(seed % 2, 0.3))[:L]
    ring = signal.sosfilt(signal.butter(2, 220, "highpass", fs=SR, output="sos"), ring)                # slight bass only (owner rule)
    rush = signal.sosfilt(signal.butter(2, [250, 2400], "bandpass", fs=SR, output="sos"), r.standard_normal(L)) * np.exp(-tt / 0.045) * np.minimum(1, tt / 0.004)
    y = 1.0 * crack + 0.3 * body + 1.0 * ring + 0.75 * rush; return y / np.abs(y).max()

def bang_core(seed):
    """the cylinder's own bang without the pipe: crack + short body + gas rush (the pipe ring is added by the bank's pipe below)"""
    r = np.random.default_rng(seed); L = int(0.3 * SR); tt = np.arange(L) / SR
    crack = signal.sosfilt(signal.butter(2, [1500, 7000], "bandpass", fs=SR, output="sos"), r.standard_normal(L)) * np.exp(-tt / 0.006)
    f0 = 96 + 8 * r.random(); body = np.sin(2 * np.pi * np.cumsum(f0 + 50 * np.exp(-tt / 0.03)) / SR) * np.exp(-tt / 0.07) * np.minimum(1, tt / 0.001)
    rush = signal.sosfilt(signal.butter(2, [250, 2400], "bandpass", fs=SR, output="sos"), r.standard_normal(L)) * np.exp(-tt / 0.045) * np.minimum(1, tt / 0.004)
    y = 1.0 * crack + 0.3 * body + 0.75 * rush; return y / np.abs(y).max()

def smoothstep_(x): return x * x * (3 - 2 * x)
def shift_load(tf):
    """1 at full throttle; during an upshift it eases down to SHIFT_LOAD and back up (20 ms edges) — the engine keeps firing"""
    k = 1.0
    for a, b in T.get("shifts", []):
        e = min(np.clip((tf - a) / 0.02, 0, 1), np.clip((b + 0.02 - tf) / 0.02, 0, 1)); k = min(k, 1 - (1 - SHIFT_LOAD) * e)
    return k

def engine_track(t, theta, rpm, vis, NS, skip):
    """ONE sound model for every firing at every speed (owner 2026-12-14: no switch of sound as it speeds up): each bang, on its
    cylinder's firing angle, is (a) a pressure pulse into its bank's tuned pipes — the pipe ring is the V12's voice, at 1 bang a
    second you hear it ring out, at 850 a second the rings overlap into the scream — and (b) the cylinder's own crack, whose
    weight and length shrink smoothly as the bangs come faster (it can never be longer than the gap to the next bang)."""
    out = np.zeros(NS + SR); trains = [np.zeros(NS + SR), np.zeros(NS + SR)]; rasp = np.zeros(NS + SR); n = 0
    BK = [bang_core(s) for s in range(8)]; tt = np.arange(len(BK[0])) / SR
    gain = {c: 1 + 0.08 * rng.standard_normal() for c in ORDER}
    for c, iv in vis:
        for tf in crossings_of(theta, FIRE[c], t):
            if not audible(iv, tf): continue
            if c == 1 and skip[0] <= tf <= skip[1]: continue
            r = float(np.interp(tf, t, rpm))
            if r < 1: continue
            nv = sum(audible(v[1], tf) for v in vis); rate = max(0.2, nv * r / 120)
            a = min(1.0, (8 / rate) ** 0.35) * gain[c] * (1 + 1.4 / (1 + (rate / 10) ** 2))   # louder alone, smoothly
            ld = float(np.clip(0.6 + 0.4 * r / TOP, 0, 1)) * shift_load(tf); s = int(tf * SR); n += 1
            jit = int(rng.uniform(-2e-4, 2e-4) * SR) if rate > 60 else 0                       # a real engine is never a perfect pulse train
            if 0 <= s + jit < NS: trains[BANK[c]][s + jit] += a * ld * rng.uniform(0.9, 1.1); rasp[s + jit] += a * ld
            wb = 0.4 + 0.6 / (1 + (rate / 80) ** 1.5)                                                   # the crack fades into the pipe voice
            if wb > 0.01:
                tau = float(np.clip(0.45 / rate, 0.004, 1.0)); b = BK[(n + c) % 8] * np.exp(-tt / tau) * a * wb * 1.3
                m = min(len(b), NS + SR - s); out[s:s + m] += b[:m]
    y = out.copy()
    HP = signal.butter(2, 200, "highpass", fs=SR, output="sos")                                # slight bass only (owner rule)
    for b in (0, 1): y += signal.fftconvolve(trains[b], signal.sosfilt(HP, bank_ir(b, 0.3)))[:NS + SR] * 0.9
    # dry rasp: turbulent gas after each pulse (stronger with throttle) — noise shaped by the pulse train
    env = signal.sosfilt(signal.butter(1, 300, "lowpass", fs=SR, output="sos"), rasp) * 60
    y += signal.sosfilt(signal.butter(2, [1200, 6000], "bandpass", fs=SR, output="sos"), rng.standard_normal(len(y))) * np.clip(env, 0, 3) * 0.06
    # intake roar: 12 throttle bodies breathing, rises with rpm
    r_s = np.interp(np.arange(len(y)) / SR, t, rpm); k = np.clip(r_s / TOP, 0, 1) ** 1.6
    y += signal.sosfilt(signal.butter(2, [180, 1400], "bandpass", fs=SR, output="sos"), rng.standard_normal(len(y))) * k * 0.05
    y = signal.sosfilt(signal.butter(4, 35, "highpass", fs=SR, output="sos"), y[:NS])
    # one smooth loudness from "all 12" to full power: no dip where the single cracks hand over to the pipe voice
    ts = np.arange(NS) / SR; env = np.sqrt(signal.sosfiltfilt(signal.butter(1, 1.2, "lowpass", fs=SR, output="sos"), y ** 2) + 1e-10)
    a0, a1 = int(T["all"] * SR), int((T["off"] - 0.5) * SR); e0, e1 = env[a0], np.median(env[int(T["pay"] * SR):a1])
    # the level follows the rpm (log scale), so the gear changes are still heard as falls and climbs
    fr = np.clip(np.log(np.maximum(r_s[:NS], 90) / 90) / np.log(TOP / 90), 0, 1); tgt = e0 * (e1 / e0) ** smoothstep_(fr)
    g = np.where((ts >= T["all"]) & (ts < T["off"] - 0.5), tgt / env, 1.0); g = np.clip(g, 0.5, 2.5)
    g = signal.sosfiltfilt(signal.butter(1, 3, "lowpass", fs=SR, output="sos"), g); y = y * g
    # gear changes: a soft thump of the dogs engaging + 3 exhaust pops (each through its bank's pipe) ON TOP of the running engine
    pops = []
    for a, b in T.get("shifts", []):
        lv = float(np.sqrt(np.mean(y[int((a - 0.3) * SR):int(a * SR)] ** 2)))
        n0 = int(a * SR); tq = np.arange(int(0.12 * SR)) / SR
        th_ = np.sin(2 * np.pi * np.cumsum(90 + 60 * np.exp(-tq / 0.01)) / SR) * np.exp(-tq / 0.04) * np.minimum(1, tq / 0.001)
        y[n0:n0 + len(tq)] += th_ * lv * 0.8
        tp = a + 0.02
        for j in range(3):
            core = bang_core(40 + j + int(a * 10)); m = min(len(core), int(0.08 * SR)); pc = core[:m] * np.exp(-np.arange(m) / SR / 0.012)
            pc = pc + signal.fftconvolve(pc, signal.sosfilt(HP, bank_ir(j % 2, 0.12)))[:m] * 0.5
            i0 = int(tp * SR); mm = min(m, len(y) - i0); y[i0:i0 + mm] += pc[:mm] / (np.abs(pc).max() + 1e-9) * lv * (1.8 - 0.35 * j)
            pops.append(round(tp, 3)); tp += 0.035 + 0.02 * rng.random()
    T["pops"] = pops
    print(f"  firings placed: {n}")
    return y

# ------------------------------------------------------------------ slow motion: the four strokes of cylinder 1 (placed from φ)
def slowmo(t, phi, base, NS):
    o = np.zeros(NS + 6 * SR)
    m = (t >= S0) & (t <= S1)
    ph = lambda pp: float(np.interp(base + pp, phi[m], t[m]))
    ev = dict(io=ph(340), ic=ph(580), spark=ph(716), bang=ph(720), eo=ph(860), ec=ph(1100))
    def put(sig, at, g=1.0):
        i = int(at * SR); mm = min(len(sig), len(o) - i)
        if mm > 0: o[i:i + mm] += sig[:mm] * g
    nz = lambda L: rng.standard_normal(int(L * SR)); bp = lambda x, lo, hi: signal.sosfilt(signal.butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
    lp = lambda x, f: signal.sosfilt(signal.butter(2, f, "lowpass", fs=SR, output="sos"), x)
    # intake: the valve opens, air and fuel rush in past it (a rising "hhhh", the piston pulling it down)
    L = ev["ic"] - ev["io"]; tt = np.arange(int(L * SR)) / SR
    put(bp(nz(L), 400, 2200) * np.minimum(1, tt / 0.4) * np.minimum(1, (L - tt) / 0.5) * (0.75 + 0.25 * np.sin(2 * np.pi * 1.8 * tt)), ev["io"], 0.28)
    put(np.sin(2 * np.pi * 1800 * np.arange(int(0.05 * SR)) / SR) * np.exp(-np.arange(int(0.05 * SR)) / SR / 0.004) * 0.0, ev["io"])   # (no metal tick: owner rule)
    # compression: valves shut, the mix is squeezed to 1/11.8: a rising tension
    L = ev["spark"] - ev["ic"]; tt = np.arange(int(L * SR)) / SR; x = tt / L; band = np.zeros_like(tt); nn = rng.standard_normal(len(tt)); fc = 220 + 1700 * x ** 2
    for j in range(0, len(tt), 2048): band[j:j + 2048] = bp(nn[j:j + 2048 + 512], fc[j] / 1.3, fc[j] * 1.3)[:len(band[j:j + 2048])]
    put(band * x ** 1.6 * 0.33 + np.sin(2 * np.pi * np.cumsum(120 + 110 * x) / SR) * x ** 2 * 0.07, ev["ic"])
    # the spark: a short electric snap
    put(bp(nz(0.03), 3000, 11000) * np.exp(-np.arange(int(0.03 * SR)) / SR / 0.003), ev["spark"], 0.7)
    # THE BANG, slowed: a crack, a hot roar, a deep boom that rolls round the hall (bass kept slight)
    tb = np.arange(int(3.2 * SR)) / SR
    boom = sum(np.sin(2 * np.pi * (2 * q - 1) * 58 * tb) * np.exp(-tb / (0.18 / (2 * q - 1) ** 0.5)) / q for q in (1, 2, 3)) * np.minimum(1, tb / 0.002)
    roar = lp(rng.standard_normal(len(tb)), 1600) * np.exp(-tb / 0.42) * np.minimum(1, tb / 0.003)
    crack = signal.sosfilt(signal.butter(2, 1800, "highpass", fs=SR, output="sos"), rng.standard_normal(len(tb))) * np.exp(-tb / 0.028)
    bk = bark(99); slow = signal.resample(bk, 2 * len(bk)); b = boom * 0.7 + roar * 0.8 + crack * 0.9; b[:len(slow)] += 0.9 * slow
    ir = rng.standard_normal(int(2.6 * SR)) * np.exp(-np.arange(int(2.6 * SR)) / SR / 0.6); ir[0] = 0; ir = lp(ir, 2600); tail = signal.fftconvolve(b, ir)[:len(tb) + 2 * SR]
    tail *= np.sqrt(np.mean(b ** 2)) / (np.sqrt(np.mean(tail ** 2)) + 1e-9) * 0.45
    put(b, ev["bang"]); put(tail, ev["bang"])
    # exhaust: the valve opens, the burnt gas blows down the header: a warm "pffhhh"
    L = ev["ec"] - ev["eo"]; tt = np.arange(int(L * SR)) / SR
    put(bp(nz(L), 120, 1100) * np.minimum(1, tt / 0.05) * np.exp(-tt / 0.9) * 1.0 + lp(nz(L), 240) * np.exp(-tt / 0.2) * 0.8, ev["eo"], 0.5)
    # whooshes on the big camera moves
    for at_, g in ((T["iso"] - 0.15, 0.25), (S0 - 0.5, 0.25), (S1 + 0.2, 0.2), (T["all"] - 0.1, 0.22)):
        L = 1.2; tt = np.arange(int(L * SR)) / SR; put(bp(nz(L), 250, 3000) * np.sin(np.pi * tt / L) ** 2, at_, g)
    o = signal.sosfilt(signal.butter(2, 70, "highpass", fs=SR, output="sos"), o)
    return o[:NS], ev

# ------------------------------------------------------------------ slight music bed (original): E minor pad, a pulse in the run-up
def music(DUR):
    NS = int(DUR * SR); o = np.zeros(NS)
    lp = lambda x, f: signal.sosfilt(signal.butter(2, f, "lowpass", fs=SR, output="sos"), x)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12); bar = 2.0
    chords = [(52, 55, 59), (48, 52, 55), (50, 54, 57), (47, 50, 54)]                # Em C D Bm
    for b in range(int(DUR / bar) + 1):
        c = chords[b % 4]; a0 = int(b * bar * SR); L = int(bar * 1.15 * SR); tq = np.arange(L) / SR
        ch = sum(np.sin(2 * np.pi * hz(m) * tq) + 0.3 * np.sin(2 * np.pi * hz(m + 12) * tq + 1) for m in c)
        e = np.minimum(1, tq / 0.5) * np.minimum(1, (L / SR - tq) / 0.5); mm = min(L, NS - a0)
        if mm > 0: o[a0:a0 + mm] += ch[:mm] * e[:mm] * 0.05
    p0 = T["power"][0]; beat = 0.5
    for q in range(int((T["off"] - p0) / beat)):
        a0 = int((p0 + q * beat) * SR); L = int(0.3 * SR); tq = np.arange(L) / SR; k = np.sin(2 * np.pi * np.cumsum(50 + 90 * np.exp(-tq * 35)) / SR) * np.exp(-tq * 9)
        mm = min(L, NS - a0); o[a0:a0 + mm] += k[:mm] * 0.25 * min(1, q / 6)
    o = lp(o, 3000); return o / (np.sqrt(np.mean(o ** 2)) + 1e-9)

def measure(x, a, b, name):
    s = x[int(a * SR):int(b * SR)]; F = np.abs(np.fft.rfft(s * np.hanning(len(s)))) ** 2; f = np.fft.rfftfreq(len(s), 1 / SR)
    c = (F * f).sum() / F.sum(); lo = F[(f >= 40) & (f < 200)].sum() / F.sum(); hi = F[f > 2000].sum() / F.sum()
    pk = f[(f > 300) & (f < 2000)][np.argmax(F[(f > 300) & (f < 2000)])]
    print(f"  {name:22s} centroid {c:6.0f} Hz  40–200 Hz {lo * 100:4.1f} %  >2 kHz {hi * 100:4.1f} %  strongest 300–2k {pk:5.0f} Hz")
    return dict(name=name, centroid=round(c), low=round(lo * 100, 1), high=round(hi * 100, 1), peak=round(float(pk)))

def main():
    # pass 1: a provisional schedule; then iterate (the adds depend on the clock, the clock on the add times)
    T.update(dict(adds=[], track=40.0, all=44.0, power=[46.0, 54.0], pay=54.0, off=74.0, end=75.0, dur=78.0))
    for it in range(6):
        N = int(T["dur"] * IS); t, phi, base, rpm = clock(T, N); sc = schedule(t, phi)
        if all(sc[k] == T.get(k) for k in sc): break
        T.update(sc)
    DUR = T["dur"]; N = int(DUR * IS); t, phi, base, rpm = clock(T, N); NS = int(DUR * SR)
    phiP = picture_phase(phi); vis = visibility(T)
    eng = engine_track(t, phi, rpm, vis, NS, skip=(S0 - 0.05, S1 + 0.05))
    lvl = np.sqrt(np.mean(eng[int((T["pay"] + 2) * SR):int((T["pay"] + 6) * SR)] ** 2)) + 1e-9
    sl, ev = slowmo(t, phi, base, NS); sl *= lvl / (np.sqrt(np.mean(sl[int(S0 * SR):int(S1 * SR)] ** 2)) + 1e-9) * 0.55
    mu = music(DUR); tt = np.arange(NS) / SR; r_s = np.interp(tt, t, rpm); duck = 1 - 0.5 * np.clip(r_s / TOP, 0, 1)
    out = eng / lvl * 0.25 + sl / lvl * 0.25 + mu * 0.02 * duck
    tb = ev["bang"]; pre = np.clip((tt - (tb - 0.35)) / 0.3, 0, 1) * (tt < tb); out *= 1 - 0.6 * pre ** 1.5     # a breath before the big bang
    fade = np.clip(np.minimum(tt / 0.05, (DUR - tt) / 1.8), 0, 1); out *= fade
    out = np.tanh(out * 1.6) / 1.6; out *= 0.89 / np.abs(out).max()
    print("slow-mo events (s):", {k: round(v, 2) for k, v in ev.items()})
    print("spectra:"); tab = [measure(out, 0.4, T["iso"] - 0.1, "opening 8,500 rpm"), measure(out, T["one"][0], T["one"][1], "one cylinder"),
                              measure(out, S0, S1, "slow-mo"), measure(out, T["adds"][0][1], T["all"], "adding 2-12"), measure(out, T["pay"] + 1, T["off"] - 1, "8,500 rpm hold")]
    with wave.open(os.path.join(HERE, "score.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
    d = lambda a, n=1: [round(float(v), n) for v in a]
    T2 = dict(T); T2["slowKeys"] = KEYS; json.dump(T2, open(os.path.join(HERE, "timeline.json"), "w"), indent=1)
    json.dump({"FS": FS, "phi": d(phiP[:: IS // FS], 2), "phiTrue": d(phi[:: IS // FS], 1), "rpm": d(rpm[:: IS // 50]), "vis": vis, "ev": {k: round(v, 3) for k, v in ev.items()},
               "base": round(float(base), 2), "spectra": tab}, open(os.path.join(HERE, "sync.json"), "w"), separators=(",", ":"))
    os.makedirs(os.path.join(HERE, "vo"), exist_ok=True)
    json.dump({"sr": 24000, "lines": [{"key": "end", "text": "", "dur": DUR - T["end"], "at": T["end"]}], "duration": DUR}, open(os.path.join(HERE, "vo/lines.json"), "w"), indent=1)
    print(f"score.wav {DUR:.1f}s; adds {[a for _, a in T['adds']]}; all {T['all']} power {T['power']} off {T['off']}")

if __name__ == "__main__":
    main()
