# BUGATTI CHIRON — one clock for picture and sound (ENGINE_FILM_RULES: every bang on its piston's firing angle, slight bass
# only, the engine's OWN researched voice — owner 2026-12-15: "think from this engine's mechanism, how its sound is made, how its
# gearbox shifts"; "add the speed, km/h for the RPM").
#
# The engine (sources in FLEET_SYNC / README): 8.0 L W16 (7,993 cc, bore 86 × stroke 86 mm), FOUR turbochargers working in
# sequence — two from idle, the other two join from ~3,800 rpm — 1,500 PS at 6,700 rpm, 1,600 Nm from 2,000 to 6,000 rpm,
# 64 valves, 32 injectors; 7-speed dual-clutch gearbox; 0–100 km/h 2.4 s, 0–200 6.1 s, 0–300 13.1 s (Bugatti's figures).
# Two narrow VR8 blocks share one crankshaft: a bang every 45°. Bugatti does not publish the firing order or the gear ratios:
# the order here is DERIVED from the geometry (engines.js w16) and the overall ratios are MODELLED to reach those times —
# neither is shown or claimed on screen.
# Why it sounds the way it does — and how each part is modelled (not the Mustang's model: turbos, a dual-clutch, 16 cylinders):
#  1. SIXTEEN CYLINDERS, A BANG EVERY 45°: at 6,700 rpm that is 893 bangs a second — a deep, smooth roar, not a bark. Each
#     block's eight bangs come in pairs (45° then 135°): a faint double-beat burble at idle that melts away as it revs.
#  2. TURBINES IN THE PIPES: every pulse passes a turbine wheel before the exhaust — the hard edges are taken off (muffled,
#     rounder pulses), and the turbos WHISTLE: the compressor wheels' pitch rises with their speed, which lags the throttle.
#  3. SEQUENTIAL TURBOS: under load past ~3,800 rpm the flaps open to turbos 3 + 4 — a WHOOSH and a second, higher whistle.
#  4. DUAL-CLUTCH: an upshift is ~0.1 s — no lift; the ignition trims the torque for a blink (a short "brap") while the second
#     clutch takes over and the revs drop by the ratio step.
#  5. LIFT-OFF: the throttles shut on boosted air — the diverter valves dump it: the big turbo WHOOSH + flutter. On the brakes
#     the gearbox blips each downshift itself.
# No recording of any engine is used; the voice is modelled from these numbers.
# Run: python3 bugatti_sound.py → score.wav, sync.json, timeline.json, vo/lines.json
import json, os, wave, numpy as np
from scipy import signal
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000; IS = 2000; FS = 250; FPS = 50
rng = np.random.default_rng(16)
W16_L = [0, 540, 405, 225, 585, 45, 180, 360]               # == engines.js w16: left block 1–8 front→back; right partner (j+9) fires 90° later
FIRE = {}
for j in range(8): FIRE[j + 1] = W16_L[j]; FIRE[j + 9] = (W16_L[j] + 90) % 720
ORDER = sorted(FIRE, key=FIRE.get)                         # by firing angle: 1 at 0°, then every 45°
BANK = {c: (0 if c <= 8 else 1) for c in ORDER}            # 0 = left block (1–8), 1 = right block (9–16): one exhaust side each
SEQ = list(range(1, 17))                                   # the order the cylinders are ADDED: down the left block, then the right
GAP = {}
for c in ORDER:
    same = sorted(FIRE[d] for d in ORDER if BANK[d] == BANK[c]); i = same.index(FIRE[c]); GAP[c] = (FIRE[c] - same[i - 1]) % 720
TOP = 6700.0; OPEN = 6500.0; IDLE = 800.0; LAUNCH = 3000.0; CUT = 3800.0
G = [8.30, 5.90, 4.50, 3.60, 2.98]                         # OVERALL ratio (gear × final drive), 1st–5th: MODELLED (not published)
TIRE_C = np.pi * (21 * 0.0254 + 2 * 0.25 * 0.355)          # rear 355/25 R21 → 0.711 m across, 2.23 m round
lock = lambda v, g: v / TIRE_C * 60 * G[g - 1]             # engine rpm at road speed v (m/s) in gear g
spd = lambda r, g: r / G[g - 1] * TIRE_C / 60              # road speed (m/s) at engine rpm r in gear g
# full-throttle acceleration (m/s²) vs road speed (km/h), fitted so the run gives 0–100 2.4 s, 0–200 6.1 s, 0–300 13.1 s
ACC_V = [0, 60, 100, 150, 200, 250, 300]; ACC_A = [11.87, 11.87, 10.46, 8.02, 5.6, 3.96, 3.06]

T = dict(iso=4.4, one=[5.4, 9.2], slow=[9.2, 25.2])
S0, S1 = T["slow"]
KEYS = [(0.0, 330), (1.2, 382), (4.2, 570), (7.0, 698), (7.9, 720), (8.5, 737), (11.0, 850), (12.3, 900), (15.6, 1075), (16.0, 1100)]
KEYS = [(S0 + a, b) for a, b in KEYS]
sm = lambda x: x * x * (3 - 2 * x); cl = lambda x: np.clip(x, 0, 1)

def crossings_of(theta, ang, t):
    c = np.floor((theta - ang) / 720); idx = np.where(np.diff(c) > 0)[0] + 1
    return [float(t[i - 1] + ((c[i] * 720 + ang) - theta[i - 1]) / max(1e-9, theta[i] - theta[i - 1]) / IS) for i in idx]

# ------------------------------------------------------------------ the run: one simulation gives rpm, road speed, throttle, gear
# ------------------------------------------------------------------ the run: one simulation gives rpm, road speed, throttle, gear
PW = dict(wake=3.0, idle=1.8, blips=3.2, rise=0.5, hold=1.3, shift=0.12, cut=0.08, vtop=300 / 3.6, decel=13.5, dsr=5200, ds=0.28, nv=40 / 3.6, coast=3.4, tail=2.4)

def simulate():
    """x (s into the run) at IS Hz → rpm, v (m/s), throttle load, exhaust-flap opening, gear (0 = neutral); plus the event times"""
    dt = 1 / IS; ev = {}; x = 0.0; r = 150.0; v = 0.0; X, R_, V_, L_, VA, GR = [], [], [], [], [], []
    def rec(ld, va, g): X.append(x); R_.append(r); V_.append(v); L_.append(ld); VA.append(va); GR.append(g)
    # 1. start: the starter turns the heavy W16 over; it catches, flares to ~1,600 and settles to idle
    ev["start"] = 0.0
    while x < PW["wake"]:
        r = 150 + (1600 - 150) * sm(cl(x / 0.55)) if x < 0.55 else IDLE + (1600 - IDLE) * np.exp(-(x - 0.55) / 0.6)
        rec(0.4 if x < 0.8 else 0.12, 1.0 if x < 1.4 else 1 - sm(cl((x - 1.4) / 0.8)) * 0.7, 0); x += dt
    ev["idle"] = x
    while x < ev["idle"] + PW["idle"]:
        q = x - ev["idle"]; r = IDLE * (1 + 0.008 * np.sin(q * 4.3) + 0.004 * np.sin(q * 11.9)); rec(0.12, 0.3, 0); x += dt
    # 2. two blips in neutral: sixteen pistons and a long crank — it rises a little slower than a light V8 and falls back
    ev["blips"] = x; bl = [(0.25, 3600, 0.42), (1.55, 5400, 0.5)]
    while x < ev["blips"] + PW["blips"]:
        q = x - ev["blips"]; tgt = IDLE; ld = 0.12; va = 0.3
        for a, top, up in bl:
            if a <= q < a + up: tgt = IDLE + (top - IDLE) * sm(cl((q - a) / up)); ld = 0.85; va = 1.0
            elif q >= a + up: tgt = max(tgt, IDLE + (top - IDLE) * np.exp(-(q - a - up) / 0.42)); va = max(va, 1 - sm(cl((q - a - up) / 1.2)) * 0.7)
        r = tgt; rec(ld, va, 0); x += dt
    ev["blipTop"] = [ev["blips"] + a + up for a, _, up in bl]
    # 3. launch control: 1st engaged, brake held, revs held near 3,000 (the two primary turbos build boost)
    ev["hold"] = x
    while x < ev["hold"] + PW["rise"] + PW["hold"]:
        q = x - ev["hold"]; r = IDLE + (LAUNCH - IDLE) * sm(cl(q / PW["rise"])) if q < PW["rise"] else LAUNCH * (1 + 0.012 * np.sin((q - PW["rise"]) * 15) + 0.005 * np.sin(q * 37))
        rec(0.45 + 0.2 * cl(q / PW["rise"]), 1.0, 1); x += dt
    # 4. GO: brake off — the clutch slips until the car catches the revs, then 1st–5th; each upshift ~0.1 s, no lift
    ev["go"] = x; ev["g"] = [x]; ev["s"] = []; g = 1; sh = -9.0; slip = True; r_from = r
    while v < PW["vtop"]:
        a = float(np.interp(v * 3.6, ACC_V, ACC_A)); q = x - sh
        if q < PW["shift"]: a *= 0.55                                   # torque trimmed while the clutches hand over
        v += a * dt; rl = lock(v, g)
        if slip:
            u = x - ev["go"]; rs = LAUNCH + (2750 - LAUNCH) * sm(cl(u / 0.1)) if u < 0.1 else 2750 + 900 * sm(cl((u - 0.1) / 1.2))
            r = max(rl, rs); slip = rl < rs
        elif q < PW["shift"]: r = r_from + (rl - r_from) * sm(cl(q / PW["shift"]))
        else: r = rl
        rec(0.55 if q < PW["cut"] else 1.0, 1.0, g); x += dt
        if g < 5 and rl >= TOP:
            ev["s"].append(x); r_from = r; g += 1; ev["g"].append(x); sh = x
    # 5. LIFT at 300 km/h: off the throttle (the diverter valves dump the boost), hard on the brakes; the gearbox steps down
    #    5-4-3-2 with a blip each; neutral at ~40 km/h, the car rolls to a stop, the revs fall to idle
    ev["lift"] = x; ev["ds"] = []; bt0 = x; dn = None
    while v > PW["nv"]:
        v = max(0.0, v - PW["decel"] * sm(cl((x - bt0) / 0.35)) * dt)
        if dn is None and g > 2 and lock(v, g - 1) <= PW["dsr"]: dn = x; ev["ds"].append(x); r_from = r; g -= 1
        ld = 0.0
        if dn is not None:
            q = (x - dn) / PW["ds"]; tgt = lock(v, g)
            r = r_from + (tgt * 1.04 - r_from) * sm(cl(q / 0.45)) if q < 0.45 else tgt * (1.04 - 0.04 * sm(cl((q - 0.45) / 0.55)))
            ld = 0.5 if q < 0.4 else 0.0
            if q >= 1: dn = None
        else: r = lock(v, g)
        rec(ld, 1.0, g); x += dt
    ev["neutral"] = x; r_n = r
    while x < ev["neutral"] + PW["coast"] + PW["tail"]:
        q = x - ev["neutral"]; v = max(0.0, v - 4.5 * sm(cl(q / 0.3)) * dt)
        r = IDLE + (r_n - IDLE) * np.exp(-q / 0.4); r *= 1 + 0.008 * np.sin(q * 4.3) * cl((q - 1.5) / 1)
        rec(0.12, 1 - sm(cl((q - 1.0) / 2.0)) * 0.7, 0); x += dt
    ev["end"] = x
    return np.array(X), np.array(R_), np.array(V_), np.array(L_), np.array(VA), np.array(GR), ev

SX, SR_, SV, SL, SVA, SG, SEV = simulate()

def turbo_states():
    """the four turbos over the run: s1 = primaries' spool (0..1, lags the throttle), s2 = secondaries' spool, on = their flaps
    open (load > 0.5 past 3,800 rpm in gear; shut again below 3,400 or off the throttle)"""
    dt = 1 / IS; s1 = 0.1; s2 = 0.0; on = False; S1a, S2a, ONa = [], [], []
    for r, ld, g, x in zip(SR_, SL, SG, SX):
        t1 = cl(ld) * cl((r - 900) / 3600) ** 0.9 * 0.92 + 0.06 * r / TOP
        s1 += (t1 - s1) * dt / (0.35 if t1 > s1 else 0.55)
        if not on and r > CUT and ld > 0.5 and g >= 1: on = True; SEV.setdefault("cutin", x)
        if on and (ld < 0.3 or r < 3400): on = False
        t2 = cl((r - 3400) / 2600) ** 0.8 * cl(ld) if on else 0.0
        s2 += (t2 - s2) * dt / (0.4 if t2 > s2 else 0.5); S1a.append(s1); S2a.append(s2); ONa.append(1.0 if on else 0.0)
    return np.array(S1a), np.array(S2a), np.array(ONa)
TS1, TS2, TON = turbo_states()

def clock(T, N):
    t = np.arange(N) / IS; w = np.zeros(N); top = OPEN * 6; o0 = T["one"][0]
    for i in range(N):
        ti = t[i]
        if ti < T["iso"]: w[i] = top
        elif ti < S0: w[i] = top * np.exp(-(ti - T["iso"]) / 0.18) + 450 * sm(cl((ti - T["iso"]) / 0.9))
    phi = np.cumsum(w) / IS
    phi -= float(np.interp(o0, t, phi))
    i0 = int(S0 * IS); key0 = KEYS[0][1]
    d = (key0 - phi[i0]) % 720; d = d - 720 if d > 360 else d
    bump = np.where((t > o0 + 0.3) & (t < S0 - 0.3), np.sin(np.pi * cl((t - o0 - 0.3) / (S0 - 0.6 - o0))) ** 2, 0)
    phi = phi + np.cumsum(d * bump / (bump.sum() / IS)) / IS
    base = phi[i0] - key0; P = PchipInterpolator([k[0] for k in KEYS], [k[1] for k in KEYS]); m = (t >= S0) & (t <= S1); phi[m] = base + P(t[m])
    i1 = int(S1 * IS); v1 = float(P.derivative()(S1)); a = phi[i1]; wv = v1; p0 = T["power"][0]
    for i in range(i1 + 1, N):
        ti = t[i]
        if ti < T["track"]: wv = v1 + (360 - v1) * sm(cl((ti - S1) / 1.2))
        elif ti < T["all"]: wv = 360 + 1200 * sm(cl((ti - T["track"]) / 4.0))
        elif ti < p0: wv = 1560
        else: wv = 6 * float(np.interp(ti - p0, SX, SR_))
        a += wv / IS; phi[i] = a
    rpm = np.gradient(phi) * IS / 6
    return t, phi, base, rpm

def schedule(t, phi):
    out = []; prev = S1 + 0.4
    for i, c in enumerate(SEQ[1:]):
        gap = 1.25 if i < 2 else 0.9 if i < 4 else 0.5
        early = prev + (0.0 if i == 0 else gap)
        fires = [x for x in crossings_of(phi, FIRE[c], t) if x >= early + 0.45]
        a = round(fires[0] - 0.45, 3); out.append([c, a]); prev = a
    allT = round(prev + 1.4, 2); p0 = round(allT + 2.6, 2); r3 = lambda v: round(p0 + v, 3); lift = r3(SEV["lift"])
    glog = [[r3(SEV["idle"]), 0], [r3(SEV["hold"]), 1]] + [[r3(a + 0.06), k + 2] for k, a in enumerate(SEV["s"])] + [[r3(a + 0.06), 4 - k] for k, a in enumerate(SEV["ds"])] + [[r3(SEV["neutral"]), 0]]
    return dict(adds=out, track=out[3][1], all=allT, power=[p0, lift], pay=r3(SEV["g"][3]), off=lift, lift=lift, end=r3(SEV["neutral"] + PW["coast"]),
                dur=round(p0 + SEV["end"], 1), start=r3(0), lope=[r3(SEV["idle"]), r3(SEV["blips"])], blips=[r3(SEV["blips"]), r3(SEV["hold"])], blipTop=[r3(a) for a in SEV["blipTop"]],
                launch=[r3(SEV["hold"]), r3(SEV["go"])], go=r3(SEV["go"]), gears=[[r3(a), k + 1] for k, a in enumerate(SEV["g"])], cutin=r3(SEV["cutin"]),
                shifts=[[r3(a), r3(a + PW["shift"])] for a in SEV["s"]], downs=[[r3(a), r3(a + PW["ds"])] for a in SEV["ds"]], neutral=r3(SEV["neutral"]), gearLog=glog)

def visibility(T):
    lag = lambda c: (ORDER.index(c)) * 0.025
    add = {c: a for c, a in T["adds"]}
    return [[c, [[-1, 1e9]] if c == 1 else [[-1, T["iso"] + lag(c)], [add[c], 1e9]]] for c in ORDER]
def audible(iv, x): return any(a + 0.1 <= x < b + 0.1 for a, b in iv)
def state_at(tf):
    """(throttle load, exhaust-valve opening) at film time tf"""
    if tf >= T["power"][0]:
        x = tf - T["power"][0]; return float(np.interp(x, SX, SL)), float(np.interp(x, SX, SVA))
    return (1.0, 1.0) if tf < T["iso"] + 0.2 else (0.6, 0.6)

# ------------------------------------------------------------------ the W16's voice
# Each block: eight short primaries into two turbines (exhaust side, outboard), then large pipes to the back; whole run ≈ 3 m of
# hot gas (c ≈ 600 m/s) → quarter-wave modes near 50, 150, 250 … Hz. The turbines smear each pulse (lower low-pass than a free
# pipe) — the W16 roars rather than cracks. 86 mm bores, turbo compression: a rounder bang than the Mustang's.
C_GAS = 600.0; PIPE = [3.0, 3.15]; XMIX = 0.3
HP_BASS = signal.butter(2, 120, "highpass", fs=SR, output="sos")
def bank_ir(b, valve, L=0.32):
    tt = np.arange(int(L * SR)) / SR; f1 = C_GAS / (4 * PIPE[b]); y = np.zeros_like(tt)
    for q in range(1, 48):
        f = (2 * q - 1) * f1
        if f > 4000: break
        Q = 3.5 + 0.3 * q; tau = Q / (np.pi * f); y += np.sin(2 * np.pi * f * tt) * np.exp(-tt / tau) / q ** 0.5
    fm = C_GAS / (4 * (0.38 + 0.03 * b))
    for q, g in ((1, 0.9), (3, 0.35)): f = q * fm; y += g * np.sin(2 * np.pi * f * tt) * np.exp(-tt / (4.0 / (np.pi * f)))
    y = signal.sosfilt(signal.butter(2, 1500 if valve else 600, "lowpass", fs=SR, output="sos"), y)   # through the turbines
    y *= np.minimum(1, tt / 0.0008); y = signal.sosfilt(HP_BASS, y); return y / np.abs(y).max()

def bang_core(seed, big=1.0):
    """one W16 cylinder's own bang without the pipe: a round thump, a soft crack, the gas rush"""
    r = np.random.default_rng(seed); L = int(0.3 * SR); tt = np.arange(L) / SR
    crack = signal.sosfilt(signal.butter(2, [800, 3800], "bandpass", fs=SR, output="sos"), r.standard_normal(L)) * np.exp(-tt / 0.003)
    f0 = 78 + 6 * r.random(); body = np.sin(2 * np.pi * np.cumsum(f0 + 40 * np.exp(-tt / 0.02)) / SR) * np.exp(-tt / 0.05) * np.minimum(1, tt / 0.001)
    rush = signal.sosfilt(signal.butter(2, [180, 1600], "bandpass", fs=SR, output="sos"), r.standard_normal(L)) * np.exp(-tt / 0.05) * np.minimum(1, tt / 0.004)
    y = 0.55 * crack + 0.55 * body * big + 0.95 * rush; return signal.sosfilt(HP_BASS, y / np.abs(y).max())

def bark(seed):
    core = bang_core(seed, 1.3); ir = bank_ir(seed % 2, True, 0.3); y = core + signal.fftconvolve(np.concatenate([[1.0], np.zeros(len(core) - 1)]), ir)[:len(core)]
    return y / np.abs(y).max()

def engine_track(t, theta, rpm, vis, NS, skip):
    """ONE model for every firing at every speed: each bang (on its cylinder's firing angle) is a pulse into its bank's pipe
    (and a share through the crossover into the other), weighted by how long that pipe rested (the pairs: 45° then 135°) and by the
    throttle; plus the cylinder's own thump, which fades and shortens as the bangs come faster."""
    out = np.zeros(NS + SR); trains = {(b, v): np.zeros(NS + SR) for b in (0, 1) for v in (0, 1)}; rasp = np.zeros(NS + SR); n = 0
    BK = [bang_core(s) for s in range(8)]; tt = np.arange(len(BK[0])) / SR
    gain = {c: 1 + 0.07 * rng.standard_normal() for c in ORDER}
    for c, iv in vis:
        for tf in crossings_of(theta, FIRE[c], t):
            if not audible(iv, tf): continue
            if c == 1 and skip[0] <= tf <= skip[1]: continue
            r = float(np.interp(tf, t, rpm))
            if r < 1: continue
            nv = sum(audible(v[1], tf) for v in vis); rate = max(0.2, nv * r / 120)
            ld, va = state_at(tf)
            a = min(1.0, (8 / rate) ** 0.35) * gain[c] * (1 + 1.4 / (1 + (rate / 10) ** 2))
            lope = (GAP[c] / 90.0) ** (0.35 * (1 - 0.7 * cl((r - 2000) / 3500))) if nv == 16 else 1.0   # the burble, smoothing out as it revs
            cyc = 1 + (0.13 if r < 1200 else 0.05) * rng.standard_normal()
            amp = a * lope * max(0.05, cyc) * (0.32 + 0.68 * ld)
            s = int(tf * SR); n += 1; jit = int(rng.uniform(-1.5e-4, 1.5e-4) * SR) if rate > 60 else 0
            if 0 <= s + jit < NS:
                for bb, share in ((BANK[c], 1.0), (1 - BANK[c], XMIX)):
                    trains[(bb, 1)][s + jit] += amp * va * share; trains[(bb, 0)][s + jit] += amp * (1 - va) * share
                rasp[s + jit] += amp * ld
            wb = 0.45 + 0.55 / (1 + (rate / 60) ** 1.5)
            tau = float(np.clip(0.5 / rate, 0.004, 1.0)); b = BK[(n + c) % 8] * np.exp(-tt / tau) * amp * wb * 1.2
            m = min(len(b), NS + SR - s); out[s:s + m] += b[:m]
    y = out.copy()
    for (b, v), tr in trains.items(): y += signal.fftconvolve(tr, bank_ir(b, v))[:NS + SR] * (0.95 if v else 1.25) / (1 + XMIX)
    env = signal.sosfilt(signal.butter(1, 250, "lowpass", fs=SR, output="sos"), rasp) * 60
    y += signal.sosfilt(signal.butter(2, [1200, 5500], "bandpass", fs=SR, output="sos"), rng.standard_normal(len(y))) * np.clip(env, 0, 3) * 0.04
    y = signal.sosfilt(signal.butter(4, 35, "highpass", fs=SR, output="sos"), y[:NS])
    print(f"  firings placed: {n}")
    return y

def film_turbo(t):
    """the turbo states on the film clock: the opening runs at full revs (all four spinning); the power run uses the simulation"""
    p0 = T["power"][0]; s1 = np.zeros_like(t); s2 = np.zeros_like(t); on = np.zeros_like(t)
    m = t >= p0; s1[m] = np.interp(t[m] - p0, SX, TS1); s2[m] = np.interp(t[m] - p0, SX, TS2); on[m] = np.interp(t[m] - p0, SX, TON)
    o = t < S0; k = np.where(t < T["iso"], 0.9, 0.9 * np.exp(-(t - T["iso"]) / 0.5)); s1[o] = k[o]; s2[o] = k[o]; on[o] = (t[o] < T["iso"] + 0.3)
    on = signal.sosfiltfilt(signal.butter(1, 3.0, "lowpass", fs=IS, output="sos"), on)
    return s1, s2, np.clip(on, 0, 1)

def turbo_track(t, rpm, NS):
    """the four compressors WHISTLE (pitch = wheel speed, which lags the throttle; the two of a pair slightly apart, so they
    beat), the air they move roars, the secondaries' flaps open with a WHOOSH, and every lift dumps the boost (diverter valves)"""
    ts = np.arange(NS) / SR; s1f, s2f, onf = film_turbo(t); s1 = np.interp(ts, t, s1f); s2 = np.interp(ts, t, s2f); r = np.interp(ts, t, rpm)
    st = np.array([state_at(x) for x in ts[::480]]); ld = np.interp(ts, ts[::480], st[:, 0])
    wob = 1 + 0.004 * signal.sosfilt(signal.butter(2, 8, "lowpass", fs=SR, output="sos"), rng.standard_normal(NS)) * 30
    w = np.zeros(NS)
    for s, f0, span, det, g in ((s1, 1100, 3400, 1.0, 1.0), (s1, 1100, 3400, 1.011, 0.8), (s2, 1250, 3800, 1.0, 0.85), (s2, 1250, 3800, 0.987, 0.7)):
        ph = 2 * np.pi * np.cumsum((f0 + span * s) * det * wob) / SR; w += g * np.clip(s, 0, 1) ** 1.7 * (np.sin(ph) + 0.25 * np.sin(2 * ph + 0.7))
    nz = lambda: rng.standard_normal(NS); bp = lambda x, lo, hi: signal.sosfilt(signal.butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
    hiss = bp(nz(), 2500, 8000) * (0.5 * s1 + 0.5 * s2) ** 1.4 * (0.3 + 0.7 * ld)
    flow = np.clip(r / TOP, 0, 1.05) * (0.25 + 0.75 * ld) * (0.4 + 0.3 * s1 + 0.3 * s2)
    air = bp(nz(), 160, 1300) * flow ** 1.3                         # ~60,000 litres of air a minute at full power
    ev = np.zeros(NS)
    def put(sig, at, g):
        i = int(at * SR); m = min(len(sig), NS - i)
        if m > 0 and i >= 0: ev[i:i + m] += sig[:m] * g
    # the secondaries' flaps open: a rising whoosh
    for at in [T["cutin"]]:
        L = int(0.55 * SR); q = np.arange(L) / SR; x = q / 0.55; band = np.zeros(L); nn = rng.standard_normal(L + 4096)
        for j in range(0, L, 1024): fc = 500 + 2600 * x[j] ** 0.7; band[j:j + 1024] = bp(nn[j:j + 3072], fc / 1.5, fc * 1.5)[2048:2048 + len(band[j:j + 1024])]   # a filter warmed up on 2,048 samples before each block
        put(band * np.sin(np.pi * x) ** 1.2, at, 0.55)
    # lift-off at 300 km/h: the diverter valves dump the boost — a big WHOOSH, the compressors flutter as the flow stalls
    for at, g in [(T["lift"], 1.0)] + [(b + 0.02, 0.22) for b in T["blipTop"]]:
        L = int(1.3 * SR); q = np.arange(L) / SR
        dump = bp(rng.standard_normal(L), 700, 5500) * np.minimum(1, q / 0.015) * np.exp(-q / 0.32)
        flut = bp(rng.standard_normal(L), 300, 2200) * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(24 - 10 * q) / SR)) ** 3 * np.exp(-q / 0.35) * np.minimum(1, q / 0.05)
        put(dump * 1.0 + flut * 0.8, at, g)
    y = w * 0.4 + hiss * 0.1 + air * 0.6 + ev * 0.6
    return signal.sosfilt(signal.butter(2, 150, "highpass", fs=SR, output="sos"), y), (s1f, s2f, onf)

# ------------------------------------------------------------------ slow motion: the four strokes of cylinder 1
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
    # intake: boosted air PUSHED in by the turbos through two intake valves (a rush) …
    L = ev["ic"] - ev["io"]; tt = np.arange(int(L * SR)) / SR
    put(bp(nz(L), 300, 1800) * np.minimum(1, tt / 0.35) * np.minimum(1, (L - tt) / 0.6) * (0.8 + 0.2 * np.sin(2 * np.pi * 1.1 * tt)), ev["io"], 0.26)
    # … and the port injectors (two per cylinder, 32 in all) spray fuel at the back of the intake valves: a short high hiss
    di = ph(330); L = 0.45; tt = np.arange(int(L * SR)) / SR; put(bp(nz(L), 4000, 10000) * np.minimum(1, tt / 0.02) * np.exp(-tt / 0.18), di, 0.16)
    # compression: valves shut, the boosted charge squeezed into a small space: rising tension
    L = ev["spark"] - ev["ic"]; tt = np.arange(int(L * SR)) / SR; x = tt / L; band = np.zeros_like(tt); nn = rng.standard_normal(len(tt)); fc = 220 + 1700 * x ** 2
    for j in range(0, len(tt), 2048): band[j:j + 2048] = bp(nn[j:j + 2048 + 512], fc[j] / 1.3, fc[j] * 1.3)[:len(band[j:j + 2048])]
    put(band * x ** 1.6 * 0.33 + np.sin(2 * np.pi * np.cumsum(110 + 100 * x) / SR) * x ** 2 * 0.07, ev["ic"])
    # the spark: one coil-on-plug, one sharp snap
    put(bp(nz(0.03), 3000, 11000) * np.exp(-np.arange(int(0.03 * SR)) / SR / 0.003), ev["spark"], 0.6)
    # THE BANG, slowed: round and heavy, the turbine takes the crack off (bass kept slight)
    tb = np.arange(int(3.2 * SR)) / SR
    boom = sum(np.sin(2 * np.pi * (2 * q - 1) * 60 * tb) * np.exp(-tb / (0.17 / (2 * q - 1) ** 0.5)) / q for q in (1, 2, 3)) * np.minimum(1, tb / 0.002)
    roar = lp(rng.standard_normal(len(tb)), 1600) * np.exp(-tb / 0.4) * np.minimum(1, tb / 0.003)
    crack = signal.sosfilt(signal.butter(2, 1800, "highpass", fs=SR, output="sos"), rng.standard_normal(len(tb))) * np.exp(-tb / 0.02)
    bk = bark(99); slow = signal.resample(bk, 2 * len(bk)); b = boom * 0.65 + roar * 0.85 + crack * 0.85; b[:len(slow)] += 0.9 * slow
    ir = rng.standard_normal(int(2.6 * SR)) * np.exp(-np.arange(int(2.6 * SR)) / SR / 0.6); ir[0] = 0; ir = lp(ir, 2600); tail = signal.fftconvolve(b, ir)[:len(tb) + 2 * SR]
    tail *= np.sqrt(np.mean(b ** 2)) / (np.sqrt(np.mean(tail ** 2)) + 1e-9) * 0.45
    put(b, ev["bang"]); put(tail, ev["bang"])
    L = ev["ec"] - ev["eo"]; tt = np.arange(int(L * SR)) / SR
    put(bp(nz(L), 130, 1200) * np.minimum(1, tt / 0.05) * np.exp(-tt / 0.9) * 1.0 + lp(nz(L), 240) * np.exp(-tt / 0.2) * 0.8, ev["eo"], 0.5)
    for at_, g in ((T["iso"] - 0.15, 0.25), (S0 - 0.5, 0.25), (S1 + 0.2, 0.2), (T["all"] - 0.1, 0.22)):
        L = 1.2; tt = np.arange(int(L * SR)) / SR; put(bp(nz(L), 250, 3000) * np.sin(np.pi * tt / L) ** 2, at_, g)
    o = signal.sosfilt(signal.butter(2, 70, "highpass", fs=SR, output="sos"), o)
    return o[:NS], ev

# ------------------------------------------------------------------ the events on top of the running engine
# ------------------------------------------------------------------ the events on top of the running engine
def extras(y, NS):
    pops = []
    def pop(at, g0, j, ln=0.07):
        core = bang_core(60 + j); m = int(ln * SR); pc = core[:m] * np.exp(-np.arange(m) / SR / 0.012)
        pc = pc + signal.fftconvolve(pc, bank_ir(j % 2, True, 0.1))[:m] * 0.6; pc /= np.abs(pc).max() + 1e-9
        i0 = int(at * SR); mm = min(m, NS - i0); y[i0:i0 + mm] += pc[:mm] * g0
    ref = float(np.sqrt(np.mean(y[int((T["lift"] - 0.5) * SR):int((T["lift"] - 0.05) * SR)] ** 2)))
    j = 0
    # every upshift: the ignition trims the torque for ~80 ms while the second clutch takes over — a short "brap" (no flame)
    for a, b in T["shifts"]:
        for dt_, s in ((0.01, 0.55), (0.035, 0.45), (0.06, 0.35)):
            pop(a + dt_, ref * 0.9 * s, j, 0.05); j += 1
    # on the brakes: a soft burble after each downshift blip (fewer, softer than a free-breathing V8: the turbines damp it)
    for d, _ in T["downs"]:
        for dt_, s in ((0.16, 0.7), (0.24, 0.45)):
            pop(d + dt_, ref * 1.0 * s, j); pops.append([round(d + dt_, 3), round(s * 0.6, 2)]); j += 1
    pops.sort(); T["pops"] = pops
    return y

def music(DUR):
    NS = int(DUR * SR); o = np.zeros(NS)
    lp = lambda x, f: signal.sosfilt(signal.butter(2, f, "lowpass", fs=SR, output="sos"), x)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12); bar = 2.0
    chords = [(52, 55, 59), (48, 52, 55), (55, 59, 62), (50, 54, 57)]                # Em C G D
    for b in range(int(DUR / bar) + 1):
        c = chords[b % 4]; a0 = int(b * bar * SR); L = int(bar * 1.15 * SR); tq = np.arange(L) / SR
        ch = sum(np.sin(2 * np.pi * hz(m) * tq) + 0.3 * np.sin(2 * np.pi * hz(m + 12) * tq + 1) for m in c)
        e = np.minimum(1, tq / 0.5) * np.minimum(1, (L / SR - tq) / 0.5); mm = min(L, NS - a0)
        if mm > 0: o[a0:a0 + mm] += ch[:mm] * e[:mm] * 0.05
    p0 = T["launch"][0]; beat = 0.5
    for q in range(int((T["lift"] - p0) / beat)):
        a0 = int((p0 + q * beat) * SR); L = int(0.3 * SR); tq = np.arange(L) / SR; k = np.sin(2 * np.pi * np.cumsum(50 + 90 * np.exp(-tq * 35)) / SR) * np.exp(-tq * 9)
        mm = min(L, NS - a0); o[a0:a0 + mm] += k[:mm] * 0.25 * min(1, q / 6)
    o = lp(o, 3000); return o / (np.sqrt(np.mean(o ** 2)) + 1e-9)

def measure(x, a, b, name):
    s = x[int(a * SR):int(b * SR)]; F = np.abs(np.fft.rfft(s * np.hanning(len(s)))) ** 2; f = np.fft.rfftfreq(len(s), 1 / SR)
    c = (F * f).sum() / F.sum(); lo = F[(f >= 40) & (f < 200)].sum() / F.sum(); hi = F[f > 2000].sum() / F.sum()
    pk = f[(f > 300) & (f < 2000)][np.argmax(F[(f > 300) & (f < 2000)])]
    print(f"  {name:22s} centroid {c:6.0f} Hz  40–200 Hz {lo * 100:4.1f} %  >2 kHz {hi * 100:4.1f} %  strongest 300–2k {pk:5.0f} Hz")
    return dict(name=name, centroid=round(c), low=round(lo * 100, 1), high=round(hi * 100, 1), peak=round(float(pk)))

def road_speed():
    tt = np.arange(int(T["dur"] * FPS)) / FPS; p0 = T["power"][0]
    return np.where(tt >= p0, np.interp(tt - p0, SX, SV), 0.0) * 3.6

def main():
    T.update(dict(adds=[], track=40.0, all=44.0, power=[46.0, 70.0], pay=60.0, off=70.0, lift=70.0, end=75.0, dur=80.0))
    for it in range(8):
        N = int(T["dur"] * IS); t, phi, base, rpm = clock(T, N); sc = schedule(t, phi)
        if all(sc[k] == T.get(k) for k in sc): break
        T.update(sc)
    DUR = T["dur"]; N = int(DUR * IS); t, phi, base, rpm = clock(T, N); NS = int(DUR * SR)
    vis = visibility(T)
    eng = engine_track(t, phi, rpm, vis, NS, skip=(S0 - 0.05, S1 + 0.05))
    tb, (s1f, s2f, onf) = turbo_track(t, rpm, NS)
    lvl = np.sqrt(np.mean(eng[int((T["pay"] + 1) * SR):int((T["lift"] - 0.3) * SR)] ** 2)) + 1e-9
    tbl = np.sqrt(np.mean(tb[int((T["pay"] + 1) * SR):int((T["lift"] - 0.3) * SR)] ** 2)) + 1e-9
    eng = eng + tb / tbl * lvl * 0.38
    # loudness that follows THIS engine's state (log rpm + throttle): a quiet burbling idle, sharp blips, the loudest at full
    # throttle high in the revs, softer on the overrun (W16: a quiet idle hum) — measured from the track itself and eased in (no step), from "all 8" on
    ts = np.arange(NS) / SR; r_s = np.interp(ts, t, rpm); st = np.array([state_at(x) for x in ts[::480]]); ld_s = np.interp(ts, ts[::480], st[:, 0])
    tgt_db = -1.5 + 6.0 * np.log10(np.clip(np.maximum(r_s, IDLE) / TOP, 0, 1.05)) - 3.0 * (1 - ld_s)
    tgt_db[ts < T["power"][0]] = np.maximum(tgt_db[ts < T["power"][0]], -9.5)
    env = np.sqrt(signal.sosfiltfilt(signal.butter(1, 4.0, "lowpass", fs=SR, output="sos"), eng ** 2) + 1e-12)
    i4 = (ts > T["lift"] - 1.5) & (ts < T["lift"] - 0.1); ref = np.median(env[i4]) / 10 ** (tgt_db[i4].mean() / 20)
    g = ref * 10 ** (tgt_db / 20) / env; g = np.clip(g, 0.25, 3.0); wgt = sm(cl((ts - T["all"] + 0.2) / 0.8)); g = 1 + (g - 1) * wgt
    g = signal.sosfiltfilt(signal.butter(1, 6.0, "lowpass", fs=SR, output="sos"), g); eng = eng * g
    eng = extras(eng, NS)
    sl, ev = slowmo(t, phi, base, NS); sl *= lvl / (np.sqrt(np.mean(sl[int(S0 * SR):int(S1 * SR)] ** 2)) + 1e-9) * 0.55
    mu = music(DUR); tt = np.arange(NS) / SR; duck = 1 - 0.5 * np.clip(r_s / TOP, 0, 1)
    out = eng / lvl * 0.25 + sl / lvl * 0.25 + mu * 0.02 * duck
    tb = ev["bang"]; pre = np.clip((tt - (tb - 0.35)) / 0.3, 0, 1) * (tt < tb); out *= 1 - 0.6 * pre ** 1.5
    fade = np.clip(np.minimum(tt / 0.05, (DUR - tt) / 2.2), 0, 1); out *= fade
    out = np.tanh(out * 1.5) / 1.5; out *= 0.89 / np.abs(out).max()
    print("slow-mo events (s):", {k: round(v, 2) for k, v in ev.items()})
    print("spectra:"); tab = [measure(out, 0.4, T["iso"] - 0.1, "opening 6,500 rpm"), measure(out, T["one"][0], T["one"][1], "one cylinder"),
                              measure(out, S0, S1, "slow-mo"), measure(out, T["adds"][0][1], T["all"], "adding 2-16"),
                              measure(out, T["lope"][0] + 0.2, T["lope"][1], "idle 800 rpm"), measure(out, T["blips"][0] + 1.55, T["blips"][0] + 2.4, "blip to 5,400"),
                              measure(out, T["gears"][3][0] + 1.0, T["shifts"][3][0] - 0.02, "4th to 6,700"), measure(out, T["gears"][4][0] + 1.0, T["lift"] - 0.02, "5th to 300 km/h"),
                              measure(out, T["lift"] + 0.6, T["downs"][0][0], "overrun 5th")]
    with wave.open(os.path.join(HERE, "score.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
    d = lambda a, n=1: [round(float(v), n) for v in a]
    st = np.array([state_at(x) for x in np.arange(int(DUR * FPS)) / FPS])
    T2 = dict(T); T2["slowKeys"] = KEYS; T2["seq"] = SEQ; json.dump(T2, open(os.path.join(HERE, "timeline.json"), "w"), indent=1)
    kmh = road_speed(); at = lambda x: float(np.interp(x, np.arange(len(kmh)) / FPS, kmh))
    print(f"  speed: end of gears {[round(at(a - 0.01)) for a, _ in T['shifts']]} km/h, 0-200 {next(x for x in np.arange(len(kmh)) / FPS if kmh[int(x * FPS)] >= 200) - T['go']:.1f} s, 0-300 {next(x for x in np.arange(len(kmh)) / FPS if kmh[int(x * FPS)] >= 299.9) - T['go']:.1f} s, cut-in {T['cutin']}, at lift {at(T['lift']):.0f}, downshifts at {[round(at(a)) for a, _ in T['downs']]}, neutral {at(T['neutral']):.0f}, end {kmh[-1]:.0f}")
    print(f"  rpm: downshift blips to {[round(float(np.interp(b, t, rpm))) for _, b in T['downs']]}, 0–100 km/h {next(x for x in np.arange(len(kmh)) / FPS if kmh[int(x * FPS)] >= 100) - T['go']:.1f} s after go")
    json.dump({"FS": FS, "phi": d(phi[:: IS // FS], 2), "rpm": d(rpm[:: IS // 50]), "kmh": d(kmh, 1), "load": d(st[:, 0], 2), "valve": d(st[:, 1], 2), "vis": vis, "s1": d(np.interp(np.arange(int(DUR * FPS)) / FPS, t, s1f), 2), "s2": d(np.interp(np.arange(int(DUR * FPS)) / FPS, t, s2f), 2), "on2": d(np.interp(np.arange(int(DUR * FPS)) / FPS, t, onf), 2),
               "tb2": d((np.cumsum(3 * np.gradient(phi) * onf))[:: IS // FS], 1),
               "ev": {k: round(v, 3) for k, v in ev.items()}, "base": round(float(base), 2), "spectra": tab}, open(os.path.join(HERE, "sync.json"), "w"), separators=(",", ":"))
    os.makedirs(os.path.join(HERE, "vo"), exist_ok=True)
    json.dump({"sr": 24000, "lines": [{"key": "end", "text": "", "dur": DUR - T["end"], "at": T["end"]}], "duration": DUR}, open(os.path.join(HERE, "vo/lines.json"), "w"), indent=1)
    print(f"score.wav {DUR:.1f}s; adds {[a for _, a in T['adds']]}; all {T['all']} power {T['power']} gears {T['gears']} shifts {T['shifts']} downs {T['downs']} lift {T['lift']} neutral {T['neutral']} pops {len(T['pops'])}")
    print("gearLog", T["gearLog"]); print("GAP", GAP)

if __name__ == "__main__":
    main()
