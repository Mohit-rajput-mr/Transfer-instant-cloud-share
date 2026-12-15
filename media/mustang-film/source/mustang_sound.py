# FORD MUSTANG GT (S650) — one clock for picture and sound (ENGINE_FILM_RULES: every bang on its piston's firing angle, slight
# bass only, the engine's OWN researched voice — owner 2026-12-15: "don't accelerate every car on one template: think from this
# engine's mechanism, how its sound is made, how its gearbox shifts"; and "add the speed, km/h for the RPM").
#
# The engine (sources in FLEET_SYNC): 5.0 L "Coyote" Gen 4 V8, NATURALLY ASPIRATED, 90° V, bore 93 × stroke 92.7 mm (square),
# 12.0:1, four camshafts (DOHC), 32 valves, coil-on-plug, port + direct injection, two 80 mm throttle bodies; 480 hp (486 with the
# active exhaust), peak power high in the rev range. Ford numbers 1–4 down the passenger's bank and 5–8 down the driver's bank,
# front to back; firing order 1-5-4-8-6-3-7-2. Gearbox: 6-speed manual (Getrag MT82-D4: 3.24 / 2.10 / 1.42 / 1.00 / …) with
# rev-matching on downshifts; 3.73 final drive (Performance Pack manual); rear tyres 275/40 R19.
# Why it sounds the way it does — and how each part is modelled (NOT the Hellcat's model: no blower, a clutch pedal, high revs):
#  1. CROSS-PLANE CRANK: even firing every 90°, but each bank fires unevenly: passenger bank 1·4·3·2 at 0/180/450/630° → gaps
#     90-180-270-180; driver bank 5·8·6·7 at 90/270/360/540° → gaps 270-180-90-180. Each bank's pipe gets a lumpy pulse train:
#     the burble at idle. The two pipes are joined by a crossover, so at high revs the lumps blend into a smoother howl.
#  2. HIGH-REVVING, FREE-BREATHING: light valves on four cams let it rev past 7,000; nothing pushes the air in — every intake
#     valve that opens pulls a gulp through the two throttle bodies: the INTAKE HOWL, timed to each cylinder's intake valve,
#     loud only with the throttles open and high revs.
#  3. DIRECT INJECTORS: their tiny clicks (a "tick" per cylinder per cycle) are heard at idle, lost under load.
#  4. MANUAL GEARBOX: an upshift is a real LIFT — clutch in, throttles shut, the revs fall freely by the ratio step (~0.3 s),
#     the exhaust pops once on the overrun — then full throttle again. On the brakes the car rev-matches each downshift: a
#     sharp blip of the throttle, then the overrun crackle.
# No recording of any engine is used; the voice is modelled from these numbers.
# Run: python3 mustang_sound.py → score.wav, sync.json, timeline.json, vo/lines.json
import json, os, wave, numpy as np
from scipy import signal
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000; IS = 2000; FS = 250; FPS = 50
rng = np.random.default_rng(50)
ORDER = [1, 5, 4, 8, 6, 3, 7, 2]
FIRE = {c: k * 90 for k, c in enumerate(ORDER)}            # θ (deg, 720° cycle) at which cylinder c fires; cylinder 1 at 0
BANK = {c: (0 if c >= 5 else 1) for c in ORDER}            # 0 = driver's bank (5–8), 1 = passenger's bank (1–4)
SEQ = [1, 2, 3, 4, 5, 6, 7, 8]                             # the order the cylinders are ADDED: Ford's own numbering, front→back, bank by bank
GAP = {}
for c in ORDER:
    same = sorted(FIRE[d] for d in ORDER if BANK[d] == BANK[c]); i = same.index(FIRE[c]); GAP[c] = (FIRE[c] - same[i - 1]) % 720
TOP = 7300.0; OPEN = 7000.0; IDLE = 700.0; LAUNCH = 3000.0
G = [3.24, 2.10, 1.42, 1.00]                               # MT82-D4 1st–4th
FD = 3.73; TIRE_C = np.pi * (19 * 0.0254 + 2 * 0.40 * 0.275)   # 275/40 R19 → 0.703 m across, 2.21 m round
lock = lambda v, g: v / TIRE_C * 60 * G[g - 1] * FD          # engine rpm at road speed v (m/s) in gear g (clutch engaged)
spd = lambda r, g: r / (G[g - 1] * FD) * TIRE_C / 60         # road speed (m/s) at engine rpm r in gear g

T = dict(iso=4.4, one=[5.4, 9.2], slow=[9.2, 25.2])
S0, S1 = T["slow"]
KEYS = [(0.0, 330), (1.2, 382), (4.2, 570), (7.0, 698), (7.9, 720), (8.5, 737), (11.0, 850), (12.3, 900), (15.6, 1075), (16.0, 1100)]
KEYS = [(S0 + a, b) for a, b in KEYS]
sm = lambda x: x * x * (3 - 2 * x); cl = lambda x: np.clip(x, 0, 1)

def crossings_of(theta, ang, t):
    c = np.floor((theta - ang) / 720); idx = np.where(np.diff(c) > 0)[0] + 1
    return [float(t[i - 1] + ((c[i] * 720 + ang) - theta[i - 1]) / max(1e-9, theta[i] - theta[i - 1]) / IS) for i in idx]

# ------------------------------------------------------------------ the run: one simulation gives rpm, road speed, throttle, gear
PW = dict(wake=3.0, idle=2.0, blips=3.1, rise=0.5, hold=1.3, g=[2.9, 2.6, 3.8, 2.6], shift=0.30, gtop=[TOP, TOP, TOP, 5900],
          brake=[1.7, 1.5, 1.3], ds=0.32, decel=8.5, coast=4.6, tail=2.6)
A_LAUNCH = 0.75 * 9.81                                     # grip-limited launch: the clutch slips until the car catches the revs

def simulate():
    """x (s into the run) at IS Hz → rpm, v (m/s), throttle load, exhaust-valve opening, gear (0 = neutral); plus the event times"""
    dt = 1 / IS; ev = {}; x = 0.0; r = 150.0; v = 0.0; X, R_, V_, L_, VA, GR = [], [], [], [], [], []
    def rec(ld, va, g): X.append(x); R_.append(r); V_.append(v); L_.append(ld); VA.append(va); GR.append(g)
    # 1. start: the starter has the engine turning; it catches and FLARES to ~1,750 (the cold-start bark), then settles to idle
    ev["start"] = 0.0
    while x < PW["wake"]:
        tgt = 150 + (1750 - 150) * sm(cl(x / 0.45)) if x < 0.45 else IDLE + (1750 - IDLE) * np.exp(-(x - 0.45) / 0.55)
        r = tgt; rec(0.45 if x < 0.7 else 0.15, 1.0 if x < 1.4 else 1 - sm(cl((x - 1.4) / 0.8)) * 0.7, 0); x += dt
    ev["idle"] = x
    while x < ev["idle"] + PW["idle"]:
        q = x - ev["idle"]; r = IDLE * (1 + 0.012 * np.sin(q * 5.1) + 0.006 * np.sin(q * 13.7)); rec(0.12, 0.3, 0); x += dt
    # 2. two blips in neutral: the light DOHC engine snaps up and falls straight back
    ev["blips"] = x; bl = [(0.25, 4300, 0.32), (1.45, 6300, 0.36)]
    while x < ev["blips"] + PW["blips"]:
        q = x - ev["blips"]; tgt = IDLE; ld = 0.12; va = 0.3
        for a, top, up in bl:
            if a <= q < a + up: tgt = IDLE + (top - IDLE) * sm(cl((q - a) / up)); ld = 0.85; va = 1.0
            elif q >= a + up: tgt = max(tgt, IDLE + (top - IDLE) * np.exp(-(q - a - up) / 0.33)); va = max(va, 1 - sm(cl((q - a - up) / 1.2)) * 0.7)
        r = tgt; rec(ld, va, 0); x += dt
    # 3. into 1st, clutch down, revs held near 3,000 for the launch
    ev["hold"] = x
    while x < ev["hold"] + PW["rise"] + PW["hold"]:
        q = x - ev["hold"]; r = IDLE + (LAUNCH - IDLE) * sm(cl(q / PW["rise"])) if q < PW["rise"] else LAUNCH * (1 + 0.015 * np.sin((q - PW["rise"]) * 17) + 0.006 * np.sin(q * 41))
        rec(0.35 + 0.15 * cl(q / PW["rise"]), 1.0, 1); x += dt
    # 4. GO: clutch out — the revs dip as it bites, then 1st–4th; every upshift a real lift (clutch in, throttles shut)
    ev["go"] = x; ev["g"] = []; ev["s"] = []
    for k in range(4):
        a = x; ev["g"].append(a); dur = PW["g"][k]; top = PW["gtop"][k]
        r0 = r if k else LAUNCH
        while x < a + dur:
            q = (x - a) / dur
            if k == 0:
                dip = 2550; rr = r0 + (dip - r0) * sm(cl((x - a) / 0.12)) if x - a < 0.12 else dip + (top - dip) * (lambda s: s * (1.12 - 0.12 * s))(cl((x - a - 0.12) / (dur - 0.12)))
                r = rr; v = min(spd(r, 1), v + A_LAUNCH * dt)
            else:
                r = r0 + (top - r0) * q * (1.12 - 0.12 * q); v = spd(r, k + 1)
            rec(1.0, 1.0, k + 1); x += dt
        if k < 3:
            s = x; ev["s"].append(s); tgt = lock(v, k + 2)
            while x < s + PW["shift"]:
                v = max(0.0, v - 0.4 * dt); tgt = lock(v, k + 2); r = tgt + (r - tgt) * np.exp(-dt / 0.075)
                rec(0.0 if x < s + PW["shift"] - 0.06 else (x - s - PW["shift"] + 0.06) / 0.06, 1.0, k + 1 if x < s + 0.12 else k + 2); x += dt
            r = lock(v, k + 2)
    # 5. LIFT: off the throttle, onto the brakes; 4th → 3rd → 2nd, each downshift rev-matched with a blip; then neutral, stop
    ev["lift"] = x; ev["ds"] = []; bt0 = x; g = 4
    def braking(t0): return PW["decel"] * sm(cl((x - bt0) / 0.25))
    for k, (dur, nxt) in enumerate(zip(PW["brake"], [3, 2, 0])):
        a = x
        while x < a + dur:
            v = max(0.0, v - braking(bt0) * dt); r = lock(v, g); rec(0.0, 1.0, g); x += dt
        if nxt == 0: break
        d = x; ev["ds"].append(d); r_from = r
        while x < d + PW["ds"]:
            v = max(0.0, v - braking(bt0) * dt); q = (x - d) / PW["ds"]; tgt = lock(v, nxt)
            r = r_from + (tgt * 1.03 - r_from) * sm(cl(q / 0.45)) if q < 0.45 else tgt * (1.03 - 0.03 * sm(cl((q - 0.45) / 0.55)))
            rec(0.55 if q < 0.4 else 0.0, 1.0, nxt); x += dt
        g = nxt
    ev["neutral"] = x; r_n = r
    while x < ev["neutral"] + PW["coast"] + PW["tail"]:
        q = x - ev["neutral"]; v = max(0.0, v - 4.5 * sm(cl(q / 0.3)) * dt)
        r = IDLE + (r_n - IDLE) * np.exp(-q / 0.35); r *= 1 + 0.012 * np.sin(q * 5.1) * cl((q - 1.5) / 1)
        rec(0.12, 1 - sm(cl((q - 1.0) / 2.0)) * 0.7, 0); x += dt
    ev["end"] = x
    return np.array(X), np.array(R_), np.array(V_), np.array(L_), np.array(VA), np.array(GR), ev

SX, SR_, SV, SL, SVA, SG, SEV = simulate()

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
        elif ti < T["all"]: wv = 360 + 540 * sm(cl((ti - T["track"]) / 6.0))
        elif ti < p0: wv = 900
        else: wv = 6 * float(np.interp(ti - p0, SX, SR_))
        a += wv / IS; phi[i] = a
    rpm = np.gradient(phi) * IS / 6
    return t, phi, base, rpm

def schedule(t, phi):
    out = []; prev = S1 + 0.4
    for i, c in enumerate(SEQ[1:]):
        gap = 1.3 if i < 2 else 1.0 if i < 5 else 0.8
        early = prev + (0.0 if i == 0 else gap)
        fires = [x for x in crossings_of(phi, FIRE[c], t) if x >= early + 0.45]
        a = round(fires[0] - 0.45, 3); out.append([c, a]); prev = a
    allT = round(prev + 1.4, 2); p0 = round(allT + 2.6, 2); r3 = lambda v: round(p0 + v, 3); lift = r3(SEV["lift"])
    glog = [[r3(SEV["idle"]), 0], [r3(SEV["hold"]), 1]] + [[r3(SEV["s"][k] + 0.12), k + 2] for k in range(3)] + [[r3(SEV["ds"][0]), 3], [r3(SEV["ds"][1]), 2], [r3(SEV["neutral"]), 0]]
    return dict(adds=out, track=out[3][1], all=allT, power=[p0, lift], pay=r3(SEV["g"][3]), off=lift, lift=lift, end=r3(SEV["neutral"] + PW["coast"]),
                dur=round(p0 + SEV["end"], 1), start=r3(0), lope=[r3(SEV["idle"]), r3(SEV["blips"])], blips=[r3(SEV["blips"]), r3(SEV["hold"])],
                launch=[r3(SEV["hold"]), r3(SEV["go"])], go=r3(SEV["go"]), gears=[[r3(a), k + 1] for k, a in enumerate(SEV["g"])],
                shifts=[[r3(a), r3(a + PW["shift"])] for a in SEV["s"]], downs=[[r3(a), r3(a + PW["ds"])] for a in SEV["ds"]], neutral=r3(SEV["neutral"]), gearLog=glog)

def visibility(T):
    lag = lambda c: (ORDER.index(c)) * 0.04
    add = {c: a for c, a in T["adds"]}
    return [[c, [[-1, 1e9]] if c == 1 else [[-1, T["iso"] + lag(c)], [add[c], 1e9]]] for c in ORDER]
def audible(iv, x): return any(a + 0.1 <= x < b + 0.1 for a, b in iv)
def state_at(tf):
    """(throttle load, exhaust-valve opening) at film time tf"""
    if tf >= T["power"][0]:
        x = tf - T["power"][0]; return float(np.interp(x, SX, SL)), float(np.interp(x, SX, SVA))
    return (1.0, 1.0) if tf < T["iso"] + 0.2 else (0.6, 0.6)

# ------------------------------------------------------------------ the Coyote's voice
# Each bank: stainless tubular headers (≈ 0.45 m primaries) → 2.75" pipe, a crossover joining the banks, active-valve mufflers;
# whole run ≈ 3.4 m of hot gas (c ≈ 600 m/s) → quarter-wave modes 44, 132, 221 … Hz and a header mode near 330 Hz. Smaller,
# square bores (93 mm) at 12:1: a harder, higher crack than the big low-compression HEMI.
C_GAS = 600.0; PIPE = [3.35, 3.5]; XMIX = 0.35                # XMIX: how much of each bank's pulse leaks into the other pipe (the crossover)
HP_BASS = signal.butter(2, 120, "highpass", fs=SR, output="sos")
def bank_ir(b, valve, L=0.32):
    tt = np.arange(int(L * SR)) / SR; f1 = C_GAS / (4 * PIPE[b]); y = np.zeros_like(tt)
    for q in range(1, 48):
        f = (2 * q - 1) * f1
        if f > 4800: break
        Q = 4.0 + 0.35 * q; tau = Q / (np.pi * f); y += np.sin(2 * np.pi * f * tt) * np.exp(-tt / tau) / q ** 0.42
    fm = C_GAS / (4 * (0.45 + 0.03 * b))
    for q, g in ((1, 1.2), (3, 0.6)): f = q * fm; y += g * np.sin(2 * np.pi * f * tt) * np.exp(-tt / (4.5 / (np.pi * f)))
    y = signal.sosfilt(signal.butter(2, 2400 if valve else 750, "lowpass", fs=SR, output="sos"), y)
    if not valve: y = y + 0.25 * signal.sosfilt(signal.butter(2, [900, 2600], "bandpass", fs=SR, output="sos"), y)
    y *= np.minimum(1, tt / 0.0004); y = signal.sosfilt(HP_BASS, y); return y / np.abs(y).max()

def bang_core(seed, big=1.0):
    """one Coyote cylinder's own bang without the pipe: a tighter thump, a harder crack (12:1), the gas rush"""
    r = np.random.default_rng(seed); L = int(0.3 * SR); tt = np.arange(L) / SR
    crack = signal.sosfilt(signal.butter(2, [1000, 5200], "bandpass", fs=SR, output="sos"), r.standard_normal(L)) * np.exp(-tt / 0.004)
    f0 = 86 + 6 * r.random(); body = np.sin(2 * np.pi * np.cumsum(f0 + 45 * np.exp(-tt / 0.02)) / SR) * np.exp(-tt / 0.05) * np.minimum(1, tt / 0.001)
    rush = signal.sosfilt(signal.butter(2, [220, 2000], "bandpass", fs=SR, output="sos"), r.standard_normal(L)) * np.exp(-tt / 0.045) * np.minimum(1, tt / 0.004)
    y = 0.9 * crack + 0.5 * body * big + 0.9 * rush; return signal.sosfilt(HP_BASS, y / np.abs(y).max())

def bark(seed):
    core = bang_core(seed, 1.3); ir = bank_ir(seed % 2, True, 0.3); y = core + signal.fftconvolve(np.concatenate([[1.0], np.zeros(len(core) - 1)]), ir)[:len(core)]
    return y / np.abs(y).max()

def engine_track(t, theta, rpm, vis, NS, skip):
    """ONE model for every firing at every speed: each bang (on its cylinder's firing angle) is a pulse into its bank's pipe
    (and a share through the crossover into the other), weighted by how long that pipe rested (the cross-plane lope) and by the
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
            lope = (GAP[c] / 180.0) ** (0.45 * (1 - 0.6 * cl((r - 2500) / 4000))) if nv == 8 else 1.0   # the burble, smoothing out as it revs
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

def intake(t, theta, rpm, vis, NS):
    """the INTAKE HOWL: every intake valve that opens (each cylinder at its firing angle + 340°) pulls a gulp of air through the
    two throttle bodies and the plenum; the runners (≈ 0.3 m) ring near 280 Hz and the plenum's air near 560 Hz. Loud only with the
    throttles open and the revs high (nothing pushes the air in: it is drawn by the pistons). Plus the direct injectors' ticks."""
    tr = np.zeros(NS + SR); tick = np.zeros(NS + SR)
    for c, iv in vis:
        for tf in crossings_of(theta, (FIRE[c] + 340) % 720, t):
            if not audible(iv, tf) or tf < T["all"]: continue
            r = float(np.interp(tf, t, rpm)); ld, _ = state_at(tf); s = int(tf * SR)
            if 0 <= s < NS: tr[s] += ld ** 1.5 * np.clip(r / TOP, 0, 1.05) ** 1.6
        for tf in crossings_of(theta, (FIRE[c] + 420) % 720, t):      # DI injection during the intake stroke
            if audible(iv, tf) and tf >= T["all"] and int(tf * SR) < NS: tick[int(tf * SR)] += 1
    L = int(0.12 * SR); tt = np.arange(L) / SR; ir = np.zeros(L)
    for f, g, Q in ((280, 1.0, 6), (560, 0.7, 8), (840, 0.35, 9), (1450, 0.25, 10)): ir += g * np.sin(2 * np.pi * f * tt) * np.exp(-tt * np.pi * f / Q)
    ir += 0.5 * signal.sosfilt(signal.butter(2, [600, 3500], "bandpass", fs=SR, output="sos"), rng.standard_normal(L)) * np.exp(-tt / 0.006)
    y = signal.fftconvolve(tr, ir)[:NS]
    tk = np.zeros(int(0.004 * SR)); q = np.arange(len(tk)) / SR; tk = signal.sosfilt(signal.butter(2, [3500, 9000], "bandpass", fs=SR, output="sos"), rng.standard_normal(len(tk))) * np.exp(-q / 0.0006)
    ty = signal.fftconvolve(tick, tk)[:NS]
    return signal.sosfilt(signal.butter(2, 150, "highpass", fs=SR, output="sos"), y), ty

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
    # intake: the falling piston DRAWS air in through two intake valves (a softer, hollow rush) …
    L = ev["ic"] - ev["io"]; tt = np.arange(int(L * SR)) / SR
    put(bp(nz(L), 300, 1800) * np.minimum(1, tt / 0.35) * np.minimum(1, (L - tt) / 0.6) * (0.8 + 0.2 * np.sin(2 * np.pi * 1.1 * tt)), ev["io"], 0.26)
    # … and the direct injector sprays fuel straight into the cylinder: a short high hiss
    di = ph(420); L = 0.45; tt = np.arange(int(L * SR)) / SR; put(bp(nz(L), 4000, 10000) * np.minimum(1, tt / 0.02) * np.exp(-tt / 0.18), di, 0.16)
    # compression: valves shut, squeezed to 1/12 of the space: rising tension
    L = ev["spark"] - ev["ic"]; tt = np.arange(int(L * SR)) / SR; x = tt / L; band = np.zeros_like(tt); nn = rng.standard_normal(len(tt)); fc = 220 + 1700 * x ** 2
    for j in range(0, len(tt), 2048): band[j:j + 2048] = bp(nn[j:j + 2048 + 512], fc[j] / 1.3, fc[j] * 1.3)[:len(band[j:j + 2048])]
    put(band * x ** 1.6 * 0.33 + np.sin(2 * np.pi * np.cumsum(110 + 100 * x) / SR) * x ** 2 * 0.07, ev["ic"])
    # the spark: one coil-on-plug, one sharp snap
    put(bp(nz(0.03), 3000, 11000) * np.exp(-np.arange(int(0.03 * SR)) / SR / 0.003), ev["spark"], 0.6)
    # THE BANG, slowed: a tighter, harder bang than a big-bore engine (bass kept slight)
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
def extras(y, NS):
    pops = []
    def pop(at, g0, j):
        core = bang_core(60 + j); m = int(0.07 * SR); pc = core[:m] * np.exp(-np.arange(m) / SR / 0.01)
        pc = pc + signal.fftconvolve(pc, bank_ir(j % 2, True, 0.1))[:m] * 0.6; pc /= np.abs(pc).max() + 1e-9
        i0 = int(at * SR); mm = min(m, NS - i0); y[i0:i0 + mm] += pc[:mm] * g0
    ref = float(np.sqrt(np.mean(y[int((T["lift"] - 0.5) * SR):int((T["lift"] - 0.05) * SR)] ** 2)))
    j = 0
    # every upshift: the throttles snap shut at the top of the revs → one or two pops on the overrun
    for a, b in T["shifts"]:
        for dt_, s in ((0.06, 0.75), (0.17, 0.45)):
            pop(a + dt_, ref * 1.3 * s, j); pops.append([round(a + dt_, 3), s]); j += 1
    # on the brakes: crackle through the open valves, fewer and softer as the revs fall; a burst after every rev-match blip
    tp = T["lift"] + 0.15; blips = [d for d, _ in T["downs"]]
    while tp < T["neutral"] + 0.3:
        k = 1 - 0.5 * (tp - T["lift"]) / (T["neutral"] - T["lift"] + 0.3)
        s = float(np.clip(k * (0.6 + 0.4 * rng.random()), 0.2, 1)); pop(tp, ref * 1.35 * s, j); pops.append([round(tp, 3), round(s, 2)]); j += 1
        tp += 0.09 + 0.3 * rng.random()
    for d in blips:
        for dt_, s in ((0.2, 0.9), (0.29, 0.6), (0.36, 0.5)):
            pop(d + dt_, ref * 1.35 * s, j); pops.append([round(d + dt_, 3), s]); j += 1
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
    ih, ticks = intake(t, phi, rpm, vis, NS)
    lvl = np.sqrt(np.mean(eng[int((T["pay"] + 1) * SR):int((T["lift"] - 0.3) * SR)] ** 2)) + 1e-9
    ihl = np.sqrt(np.mean(ih[int((T["pay"] + 1) * SR):int((T["lift"] - 0.3) * SR)] ** 2)) + 1e-9
    eng = eng + ih / ihl * lvl * 0.42
    # loudness that follows THIS engine's state (log rpm + throttle): a quiet burbling idle, sharp blips, the loudest at full
    # throttle high in the revs, softer on the overrun — measured from the track itself and eased in (no step), from "all 8" on
    ts = np.arange(NS) / SR; r_s = np.interp(ts, t, rpm); st = np.array([state_at(x) for x in ts[::480]]); ld_s = np.interp(ts, ts[::480], st[:, 0])
    tgt_db = -1.5 + 6.0 * np.log10(np.clip(np.maximum(r_s, IDLE) / TOP, 0, 1.05)) - 3.0 * (1 - ld_s)
    tgt_db[ts < T["power"][0]] = np.maximum(tgt_db[ts < T["power"][0]], -9.5)
    env = np.sqrt(signal.sosfiltfilt(signal.butter(1, 4.0, "lowpass", fs=SR, output="sos"), eng ** 2) + 1e-12)
    i4 = (ts > T["lift"] - 1.5) & (ts < T["lift"] - 0.1); ref = np.median(env[i4]) / 10 ** (tgt_db[i4].mean() / 20)
    g = ref * 10 ** (tgt_db / 20) / env; g = np.clip(g, 0.25, 3.0); wgt = sm(cl((ts - T["all"] + 0.2) / 0.8)); g = 1 + (g - 1) * wgt
    g = signal.sosfiltfilt(signal.butter(1, 6.0, "lowpass", fs=SR, output="sos"), g); eng = eng * g
    tl = np.sqrt(np.mean(eng[int((T["lope"][0] + 0.3) * SR):int(T["lope"][1] * SR)] ** 2)) + 1e-9
    eng = eng + ticks * tl * 0.5 * (1 - 0.9 * cl((r_s - 1200) / 1500))       # DI ticks: heard at idle, gone under the roar
    eng = extras(eng, NS)
    sl, ev = slowmo(t, phi, base, NS); sl *= lvl / (np.sqrt(np.mean(sl[int(S0 * SR):int(S1 * SR)] ** 2)) + 1e-9) * 0.55
    mu = music(DUR); tt = np.arange(NS) / SR; duck = 1 - 0.5 * np.clip(r_s / TOP, 0, 1)
    out = eng / lvl * 0.25 + sl / lvl * 0.25 + mu * 0.02 * duck
    tb = ev["bang"]; pre = np.clip((tt - (tb - 0.35)) / 0.3, 0, 1) * (tt < tb); out *= 1 - 0.6 * pre ** 1.5
    fade = np.clip(np.minimum(tt / 0.05, (DUR - tt) / 2.2), 0, 1); out *= fade
    out = np.tanh(out * 1.5) / 1.5; out *= 0.89 / np.abs(out).max()
    print("slow-mo events (s):", {k: round(v, 2) for k, v in ev.items()})
    print("spectra:"); tab = [measure(out, 0.4, T["iso"] - 0.1, "opening 7,000 rpm"), measure(out, T["one"][0], T["one"][1], "one cylinder"),
                              measure(out, S0, S1, "slow-mo"), measure(out, T["adds"][0][1], T["all"], "adding 2-8"),
                              measure(out, T["lope"][0] + 0.2, T["lope"][1], "idle 700 rpm"), measure(out, T["blips"][0] + 1.45, T["blips"][0] + 2.3, "blip to 6,300"),
                              measure(out, T["gears"][2][0] + 2.6, T["shifts"][2][0] - 0.02, "3rd ~7,000 rpm"), measure(out, T["lift"] + 0.2, T["downs"][0][0], "overrun 4th")]
    with wave.open(os.path.join(HERE, "score.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
    d = lambda a, n=1: [round(float(v), n) for v in a]
    st = np.array([state_at(x) for x in np.arange(int(DUR * FPS)) / FPS])
    T2 = dict(T); T2["slowKeys"] = KEYS; T2["seq"] = SEQ; json.dump(T2, open(os.path.join(HERE, "timeline.json"), "w"), indent=1)
    kmh = road_speed(); at = lambda x: float(np.interp(x, np.arange(len(kmh)) / FPS, kmh))
    print(f"  speed: end of gears {[round(at(a - 0.01)) for a, _ in T['shifts']]} km/h, at lift {at(T['lift']):.0f}, downshifts at {[round(at(a)) for a, _ in T['downs']]}, neutral {at(T['neutral']):.0f}, end {kmh[-1]:.0f}")
    print(f"  rpm: downshift blips to {[round(float(np.interp(b, t, rpm))) for _, b in T['downs']]}, 0–100 km/h {next(x for x in np.arange(len(kmh)) / FPS if kmh[int(x * FPS)] >= 100) - T['go']:.1f} s after go")
    json.dump({"FS": FS, "phi": d(phi[:: IS // FS], 2), "rpm": d(rpm[:: IS // 50]), "kmh": d(kmh, 1), "load": d(st[:, 0], 2), "valve": d(st[:, 1], 2), "vis": vis,
               "ev": {k: round(v, 3) for k, v in ev.items()}, "base": round(float(base), 2), "spectra": tab}, open(os.path.join(HERE, "sync.json"), "w"), separators=(",", ":"))
    os.makedirs(os.path.join(HERE, "vo"), exist_ok=True)
    json.dump({"sr": 24000, "lines": [{"key": "end", "text": "", "dur": DUR - T["end"], "at": T["end"]}], "duration": DUR}, open(os.path.join(HERE, "vo/lines.json"), "w"), indent=1)
    print(f"score.wav {DUR:.1f}s; adds {[a for _, a in T['adds']]}; all {T['all']} power {T['power']} gears {T['gears']} shifts {T['shifts']} downs {T['downs']} lift {T['lift']} neutral {T['neutral']} pops {len(T['pops'])}")
    print("gearLog", T["gearLog"]); print("GAP", GAP)

if __name__ == "__main__":
    main()
