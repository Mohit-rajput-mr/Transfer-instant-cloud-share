# RAM 1500 TRX — one clock for picture and sound (same rules as the Hellcat film: every bang on its piston's firing angle, slight
# bass only, no metal ring). Same supercharged 6.2 L HEMI family as the Hellcat, but THIS truck's own run (owner 2026-12-18:
# "make new engine video for raptor trx" → "Ram 1500 TRX").
# The truck (sources in FLEET_SYNC): 702 hp at 6,100 rpm, 650 lb-ft at 4,800 (91 octane); twin-screw supercharger, max rotor speed
# 14,600 rpm (Ram) = 2.36 × crank at ~6,200, up to 11 psi; TorqueFlite 8HP95 8-speed automatic; BorgWarner 48-13 full-time 4WD
# transfer case; Dana 60 rear axle, 3.55 ratio; 35-inch tyres; ~2,940 kg; two air paths (hood scoop + grille) into a 29 L airbox;
# 0–60 mph 4.5 s (Ram) / 3.7 s (Car and Driver test). JUMP DETECTION: ride-height + wheel-speed sensors and accelerometers see the
# truck leave the ground; the powertrain trims torque so the engine does not over-rev and the driveline is not hit on landing,
# and the box stays in gear.
# The run modelled here: lumpy idle → launch on dirt, all four tyres → 1st, 2nd → in 3rd the truck leaves a crest: the unloaded
# wheels let the revs flare, Jump Detection trims the torque (the bangs go soft, the revs are held), the truck lands in gear,
# torque comes back → 4th → lift-off. Exhaust: a truck's longer run (~4.3 m per bank) → lower pipe modes than the car.
# No recording of this truck is used. Run: python3 trx_sound.py → score.wav, sync.json, timeline.json, vo/lines.json
import json, os, wave, numpy as np
from scipy import signal
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000; IS = 2000; FS = 250; FPS = 50
rng = np.random.default_rng(15)
ORDER = [1, 8, 4, 3, 6, 5, 7, 2]
FIRE = {c: k * 90 for k, c in enumerate(ORDER)}            # θ (deg, 720° cycle) at which cylinder c fires; cylinder 1 at 0
BANK = {c: (0 if c % 2 else 1) for c in ORDER}               # 0 = left/driver bank (odd), 1 = right bank (even)
SEQ = [1, 3, 5, 7, 2, 4, 6, 8]                             # the order the cylinders are ADDED: by position, left bank front→back, then right
# how long each bank's pipe rested before this cylinder's pulse (deg): the cross-plane signature
GAP = {}
for c in ORDER:
    same = sorted(FIRE[d] for d in ORDER if BANK[d] == BANK[c]); i = same.index(FIRE[c]); GAP[c] = (FIRE[c] - same[i - 1]) % 720
TOP = 6200.0; OPEN = 6000.0; IDLE = 700.0; LAUNCH = 1600.0          # launch rpm: our estimate (not claimed on screen)
BLOWER = 2.36; LOBES = 5                                     # whine = crank rev/s × 2.36 × 5
G = [4.71, 3.14, 2.10, 1.67]                                 # 8HP95 1st–4th
FD = 3.55; TIRE_C = np.pi * 35 * 0.0254                            # Dana 60 3.55; 35-inch tyre → 0.889 m across, 2.79 m round
A_LAUNCH = 0.80 * 9.81                                       # 4WD launch on dirt, ~2,940 kg: traction-limited until the truck catches the gear speed

def road_speed(t, rpm):
    """km/h at every 50 Hz frame from the SAME rpm clock: 0 until the brake is released; then the car accelerates at ~0.8 g while the
    torque converter slips, until it catches the speed the revs give in that gear (rpm / (gear × final drive) × tyre circumference);
    then it follows the revs exactly (the shifts drop the revs by the ratio step, so the speed runs on smoothly). After lift-off it
    coasts down (rolling + air drag)."""
    tt = np.arange(int(T["dur"] * FPS)) / FPS; r = np.interp(tt, t, rpm); v = np.zeros(len(tt)); vv = 0.0
    def gear(x):
        g = 0
        for a, n in T["gears"]:
            if x >= a: g = n
        return g
    for i, x in enumerate(tt):
        if x < T["go"]: vv = 0.0
        elif T["air"][0] <= x < T["air"][1]: pass                              # airborne: the wheels spin free, the truck flies on at its speed
        elif any(p <= x < q + 0.02 for p, q in T["shifts"]): pass               # mid-shift: the revs drop by the ratio step, the truck does not slow
        elif x < T["lift"]:
            g = max(1, gear(x)); lock = r[i] / (G[g - 1] * FD) * TIRE_C / 60
            vv = min(lock, vv + A_LAUNCH / FPS) if vv < lock - 1e-6 else lock
        else: vv = max(0.0, vv - (0.25 + 0.00045 * vv * vv) / FPS)
        v[i] = vv * 3.6
    return v

T = dict(iso=4.4, one=[5.4, 9.2], slow=[9.2, 25.2])
S0, S1 = T["slow"]
KEYS = [(0.0, 330), (1.2, 382), (4.2, 570), (7.0, 698), (7.9, 720), (8.5, 737), (11.0, 850), (12.3, 900), (15.6, 1075), (16.0, 1100)]
KEYS = [(S0 + a, b) for a, b in KEYS]

sm = lambda x: x * x * (3 - 2 * x); cl = lambda x: np.clip(x, 0, 1)

def crossings_of(theta, ang, t):
    c = np.floor((theta - ang) / 720); idx = np.where(np.diff(c) > 0)[0] + 1
    return [float(t[i - 1] + ((c[i] * 720 + ang) - theta[i - 1]) / max(1e-9, theta[i] - theta[i - 1]) / IS) for i in idx]

# ------------------------------------------------------------------ the run (seconds after it starts): this car's own launch and gears
PW = dict(wake=3.0, lope=2.6, rise=0.7, hold=2.3, flare=0.4, g=[2.0, 1.45, 4.3, 3.8], shift=0.16, ca=1.3, air=1.15)   # 3rd: climb ca s, fly air s, climb on
def run_times():
    x = PW["wake"]; lo = x; x += PW["lope"]; ri = x; x += PW["rise"]; ho = x; x += PW["hold"]; go = x; x += PW["flare"]; out = dict(lope=lo, rise=ri, hold=ho, go=go, g=[], s=[])
    for k, d in enumerate(PW["g"]):
        out["g"].append(x); x += d
        if k < len(PW["g"]) - 1: out["s"].append(x); x += PW["shift"]
    out["air"] = [out["g"][2] + PW["ca"], out["g"][2] + PW["ca"] + PW["air"]]
    out["lift"] = x; return out
RT = run_times()
SHIFT_RPM = [TOP * G[k + 1] / G[k] for k in range(3)]       # 6,200 → 4,133 · 4,147 · 4,930
def run_rpm(x, r, dt):
    if x < PW["wake"]: return 150 + (IDLE - 150) * float(sm(cl(x / PW["wake"])))
    if x < RT["rise"]: return IDLE * (1 + 0.012 * np.sin(x * 5.1) + 0.006 * np.sin(x * 13.7))          # idle: a slow hunt of a few rpm
    if x < RT["hold"]: return IDLE + (LAUNCH - IDLE) * float(sm(cl((x - RT["rise"]) / PW["rise"])))   # brake on, throttle down: launch control
    if x < RT["go"]: return LAUNCH * (1 + 0.008 * np.sin((x - RT["hold"]) * 19))                      # held at 1,825 (it hunts a little)
    if x < RT["g"][0]: return LAUNCH + (3000 - LAUNCH) * float(sm(cl((x - RT["go"]) / PW["flare"])))   # brake off: the converter lets the revs flare
    starts = [3000] + SHIFT_RPM
    for k in range(4):
        a = RT["g"][k]; e = a + PW["g"][k]
        if k > 0 and RT["s"][k - 1] <= x < a: return r + (SHIFT_RPM[k - 1] - r) * min(1, dt / 0.04)     # the shift: revs fall by the ratio step
        if a <= x < e:
            dur = PW["g"][k]; xx = x - a
            if k == 2:                                                                                   # the jump, in 3rd
                dur -= PW["air"]; a0, a1 = RT["air"][0] - a, RT["air"][1] - a
                if a0 <= xx < a1:
                    q = a0 / dur; base = starts[k] + (TOP - starts[k]) * q * (1.15 - 0.15 * q); u = xx - a0; L = PW["air"]
                    fl = 0.085 * float(sm(cl(u / 0.16))) - 0.06 * float(sm(cl((u - 0.16) / 0.45)))       # wheels unloaded: a flare, then Jump Detection pulls it back
                    fl *= 1 - float(sm(cl((u - (L - 0.12)) / 0.12)))                                      # touch-down: the tyres bite, revs back to the truck's speed
                    return base * (1 + fl)
                if xx >= a1: xx -= PW["air"]
            q = float(cl(xx / dur)); s = q * (1.15 - 0.15 * q)                                # flat supercharged torque: a steady climb, easing at the top
            return starts[k] + (TOP - starts[k]) * s
    return r

def run_state(x):
    """throttle load, blower boost (bypass valve shut = 1) and exhaust-valve opening at x s into the run"""
    if x < 0: return 1.0, 1.0, 1.0
    if x < RT["rise"]: return 0.14, 0.05, 0.0
    if x < RT["hold"]: k = sm(cl((x - RT["rise"]) / PW["rise"])); return 0.14 + 0.36 * k, 0.05 + 0.3 * k, k
    if x < RT["go"]: return 0.5, 0.35, 1.0
    if x < RT["lift"]:
        ld = 1.0
        for a in RT["s"]:
            e = min(cl((x - a) / 0.03), cl((a + PW["shift"] + 0.03 - x) / 0.03)); ld = min(ld, 1 - 0.55 * e)   # torque reduction, never a cut
        a0, a1 = RT["air"]
        if a0 + 0.12 <= x < a1 + 0.35:                                                                   # Jump Detection: torque trimmed in the air, back after landing
            tr = min(sm(cl((x - a0 - 0.12) / 0.08)), 1 - sm(cl((x - a1 - 0.05) / 0.3))); ld = min(ld, 1 - 0.7 * tr); bo = 1 - 0.35 * tr
        else: bo = 1.0
        k = sm(cl((x - RT["go"]) / 0.25)); return 0.5 + (ld - 0.5) * k, (0.35 + 0.65 * k) * bo, 1.0
    k = cl((x - RT["lift"]) / 0.12); idle = cl((x - RT["lift"] - 3.5) / 1.0)
    return 0.12 * (1 - k) + 0.0 * k + 0.14 * idle, 1 - 0.95 * k, 1 - sm(cl((x - RT["lift"] - 1.5) / 2.0))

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
    i1 = int(S1 * IS); v1 = float(P.derivative()(S1)); a = phi[i1]; wv = v1; p0 = T["power"][0]; lift = p0 + RT["lift"]
    for i in range(i1 + 1, N):
        ti = t[i]
        if ti < T["track"]: wv = v1 + (360 - v1) * sm(cl((ti - S1) / 1.2))
        elif ti < T["all"]: wv = 360 + 540 * sm(cl((ti - T["track"]) / 6.0))
        elif ti < p0: wv = 900
        elif ti < lift: wv = 6 * run_rpm(ti - p0, wv / 6, 1 / IS)
        else:   # lift-off, shifted to neutral: the revs fall back to idle while the car coasts on (the HUD shows GEAR N)
            x = ti - lift; tgt = IDLE + (TOP - IDLE) * (0.55 * np.exp(-x / 0.55) + 0.45 * np.exp(-x / 1.6)); tgt *= 1 + 0.012 * np.sin(x * 5.1) * cl((x - 3) / 1)
            wv = 6 * tgt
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
    allT = round(prev + 1.4, 2); p0 = round(allT + 2.6, 2); lift = round(p0 + RT["lift"], 3)
    r3 = lambda v: round(p0 + v, 3)
    return dict(adds=out, track=out[3][1], all=allT, power=[p0, lift], pay=r3(RT["g"][3]), off=lift, lift=lift, end=round(lift + 5.0, 3), dur=round(lift + 7.5, 1),
                lope=[r3(RT["lope"]), r3(RT["rise"])], launch=[r3(RT["hold"]), r3(RT["go"])], go=r3(RT["go"]),
                gears=[[r3(RT["g"][k]), k + 1] for k in range(4)], air=[r3(RT["air"][0]), r3(RT["air"][1])], shifts=[[r3(a), r3(a + PW["shift"])] for a in RT["s"]])

def visibility(T):
    lag = lambda c: (ORDER.index(c)) * 0.04
    add = {c: a for c, a in T["adds"]}
    return [[c, [[-1, 1e9]] if c == 1 else [[-1, T["iso"] + lag(c)], [add[c], 1e9]]] for c in ORDER]
def audible(iv, x): return any(a + 0.1 <= x < b + 0.1 for a, b in iv)
def state_at(tf):
    return run_state(tf - T["power"][0]) if tf >= T["power"][0] else ((1.0, 1.0, 1.0) if tf < T["iso"] + 0.2 else (0.6, 0.0, 0.0))

# ------------------------------------------------------------------ the HEMI's voice
# Each bank: cast manifold (≈ 0.5 m) → 2.75" pipe → valved muffler; whole run ≈ 3.2 m of hot gas (c ≈ 600 m/s) → quarter-wave
# modes 47, 141, 234 … Hz and a manifold mode near 300 Hz. The muffler valve shut (idle, cruise) darkens the sound; open (full
# throttle) lets the top through. Big bores (104 mm) and low compression (9.5:1, boosted): a deep, round thump rather than a crack.
C_GAS = 600.0; PIPE = [4.3, 4.45]                                  # truck: manifold → long run under the cab and bed → valved muffler
HP_BASS = signal.butter(2, 120, "highpass", fs=SR, output="sos")            # slight bass only (owner rule)
def bank_ir(b, valve, L=0.32):
    tt = np.arange(int(L * SR)) / SR; f1 = C_GAS / (4 * PIPE[b]); y = np.zeros_like(tt)
    for q in range(1, 40):
        f = (2 * q - 1) * f1
        if f > 4000: break
        Q = 4.0 + 0.35 * q; tau = Q / (np.pi * f); y += np.sin(2 * np.pi * f * tt) * np.exp(-tt / tau) / q ** 0.45
    fm = C_GAS / (4 * (0.5 + 0.03 * b))
    for q, g in ((1, 1.3), (3, 0.5)): f = q * fm; y += g * np.sin(2 * np.pi * f * tt) * np.exp(-tt / (4.5 / (np.pi * f)))
    y = signal.sosfilt(signal.butter(2, 1900 if valve else 650, "lowpass", fs=SR, output="sos"), y)   # the muffler (valve open / shut)
    if not valve: y = y + 0.25 * signal.sosfilt(signal.butter(2, [900, 2600], "bandpass", fs=SR, output="sos"), y)
    y *= np.minimum(1, tt / 0.0004); y = signal.sosfilt(HP_BASS, y); return y / np.abs(y).max()

def bang_core(seed, big=1.0):
    """one HEMI cylinder's own bang without the pipe: a round thump (big bore), a short dull crack, the gas rush"""
    r = np.random.default_rng(seed); L = int(0.3 * SR); tt = np.arange(L) / SR
    crack = signal.sosfilt(signal.butter(2, [800, 4200], "bandpass", fs=SR, output="sos"), r.standard_normal(L)) * np.exp(-tt / 0.005)
    f0 = 74 + 6 * r.random(); body = np.sin(2 * np.pi * np.cumsum(f0 + 40 * np.exp(-tt / 0.025)) / SR) * np.exp(-tt / 0.06) * np.minimum(1, tt / 0.001)
    rush = signal.sosfilt(signal.butter(2, [180, 1600], "bandpass", fs=SR, output="sos"), r.standard_normal(L)) * np.exp(-tt / 0.05) * np.minimum(1, tt / 0.004)
    y = 0.75 * crack + 0.55 * body * big + 0.9 * rush; return signal.sosfilt(HP_BASS, y / np.abs(y).max())

def bark(seed):
    core = bang_core(seed, 1.3); ir = bank_ir(seed % 2, True, 0.3); y = core + signal.fftconvolve(np.concatenate([[1.0], np.zeros(len(core) - 1)]), ir)[:len(core)]
    return y / np.abs(y).max()

def engine_track(t, theta, rpm, vis, NS, skip):
    """ONE model for every firing at every speed: each bang (on its cylinder's firing angle) is a pulse into its bank's pipe,
    weighted by how long that pipe rested (the cross-plane lope) and by the throttle; plus the cylinder's own thump, which fades
    and shortens smoothly as the bangs come faster (it can never outlast the gap to the next bang)."""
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
            ld, bo, va = state_at(tf)
            a = min(1.0, (8 / rate) ** 0.35) * gain[c] * (1 + 1.4 / (1 + (rate / 10) ** 2))
            lope = (GAP[c] / 180.0) ** 0.45 if nv == 8 else 1.0                       # the cross-plane burble (only once all 8 run as one engine)
            cyc = 1 + (0.13 if r < 1200 else 0.05) * rng.standard_normal()            # cycle-to-cycle variation: lumpier at idle
            amp = a * lope * max(0.05, cyc) * (0.35 + 0.65 * ld)
            s = int(tf * SR); n += 1; jit = int(rng.uniform(-1.5e-4, 1.5e-4) * SR) if rate > 60 else 0
            if 0 <= s + jit < NS:
                trains[(BANK[c], 1)][s + jit] += amp * va; trains[(BANK[c], 0)][s + jit] += amp * (1 - va); rasp[s + jit] += amp * ld
            wb = 0.45 + 0.55 / (1 + (rate / 60) ** 1.5)
            tau = float(np.clip(0.5 / rate, 0.004, 1.0)); b = BK[(n + c) % 8] * np.exp(-tt / tau) * amp * wb * 1.2
            m = min(len(b), NS + SR - s); out[s:s + m] += b[:m]
    y = out.copy()
    for (b, v), tr in trains.items(): y += signal.fftconvolve(tr, bank_ir(b, v))[:NS + SR] * (0.95 if v else 1.25)
    env = signal.sosfilt(signal.butter(1, 250, "lowpass", fs=SR, output="sos"), rasp) * 60
    y += signal.sosfilt(signal.butter(2, [900, 4500], "bandpass", fs=SR, output="sos"), rng.standard_normal(len(y))) * np.clip(env, 0, 3) * 0.035
    y = signal.sosfilt(signal.butter(4, 35, "highpass", fs=SR, output="sos"), y[:NS])
    print(f"  firings placed: {n}")
    return y

def blower(t, phi, rpm, NS):
    """the supercharger: a tone locked to the crank (phase = crank turns × 2.36 × 5 lobes) + the air it moves; loud only under boost"""
    ts = np.arange(NS) / SR; ph = np.interp(ts, t, phi) / 360.0 * BLOWER * LOBES; r = np.interp(ts, t, rpm)
    st = np.array([state_at(x) for x in ts[::480]]); bo = np.interp(ts, ts[::480], st[:, 1]); ld = np.interp(ts, ts[::480], st[:, 0])
    bo = signal.sosfiltfilt(signal.butter(1, 8, "lowpass", fs=SR, output="sos"), bo)
    wob = 1 + 0.12 * signal.sosfilt(signal.butter(2, 30, "lowpass", fs=SR, output="sos"), rng.standard_normal(NS)) * 8
    tone = (np.sin(2 * np.pi * ph) + 0.45 * np.sin(2 * np.pi * 2 * ph + 0.4) + 0.2 * np.sin(2 * np.pi * 3 * ph + 1.1) + 0.08 * np.sin(2 * np.pi * 4 * ph + 2.0)) * wob
    lvl = np.clip(r / TOP, 0, 1.1) ** 1.4 * (0.12 + 0.88 * bo)
    air = signal.sosfilt(signal.butter(2, [500, 3500], "bandpass", fs=SR, output="sos"), rng.standard_normal(NS)) * np.clip(r / TOP, 0, 1) ** 1.2 * (0.2 + 0.8 * bo)
    # lift-off: the bypass valve opens — the boosted air dumps back round the rotors in a short rush
    p0 = T["power"][0]; dump = np.zeros(NS)
    for at in [T["lift"]]:
        i = int(at * SR); L = int(0.9 * SR); q = np.arange(L) / SR
        dump[i:i + L] = signal.sosfilt(signal.butter(2, [700, 5000], "bandpass", fs=SR, output="sos"), rng.standard_normal(L)) * np.minimum(1, q / 0.02) * np.exp(-q / 0.28)
    w = tone * lvl * 0.55 + air * 0.12 + dump * 0.5
    w[ts < T["iso"] + 0.15] *= 1.0
    w = signal.sosfilt(signal.butter(2, 250, "highpass", fs=SR, output="sos"), w)
    return w, bo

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
    # intake: boosted air + fuel PUSHED in by the supercharger (a firmer, higher rush than a free-breathing engine)
    L = ev["ic"] - ev["io"]; tt = np.arange(int(L * SR)) / SR
    put(bp(nz(L), 500, 2800) * np.minimum(1, tt / 0.25) * np.minimum(1, (L - tt) / 0.5) * (0.8 + 0.2 * np.sin(2 * np.pi * 1.6 * tt)), ev["io"], 0.3)
    # compression: valves shut, the boosted charge is squeezed: rising tension
    L = ev["spark"] - ev["ic"]; tt = np.arange(int(L * SR)) / SR; x = tt / L; band = np.zeros_like(tt); nn = rng.standard_normal(len(tt)); fc = 200 + 1500 * x ** 2
    for j in range(0, len(tt), 2048): band[j:j + 2048] = bp(nn[j:j + 2048 + 512], fc[j] / 1.3, fc[j] * 1.3)[:len(band[j:j + 2048])]
    put(band * x ** 1.6 * 0.33 + np.sin(2 * np.pi * np.cumsum(100 + 90 * x) / SR) * x ** 2 * 0.07, ev["ic"])
    # the sparks: TWO plugs per cylinder, both at once — a doubled electric snap
    for dly in (0.0, 0.004): put(bp(nz(0.03), 3000, 11000) * np.exp(-np.arange(int(0.03 * SR)) / SR / 0.003), ev["spark"] + dly, 0.55)
    # THE BANG, slowed: a deep thump that rolls round the hall (big 104 mm bore; bass kept slight)
    tb = np.arange(int(3.2 * SR)) / SR
    boom = sum(np.sin(2 * np.pi * (2 * q - 1) * 52 * tb) * np.exp(-tb / (0.2 / (2 * q - 1) ** 0.5)) / q for q in (1, 2, 3)) * np.minimum(1, tb / 0.002)
    roar = lp(rng.standard_normal(len(tb)), 1300) * np.exp(-tb / 0.45) * np.minimum(1, tb / 0.003)
    crack = signal.sosfilt(signal.butter(2, 1500, "highpass", fs=SR, output="sos"), rng.standard_normal(len(tb))) * np.exp(-tb / 0.024)
    bk = bark(99); slow = signal.resample(bk, 2 * len(bk)); b = boom * 0.75 + roar * 0.85 + crack * 0.7; b[:len(slow)] += 0.9 * slow
    ir = rng.standard_normal(int(2.6 * SR)) * np.exp(-np.arange(int(2.6 * SR)) / SR / 0.6); ir[0] = 0; ir = lp(ir, 2400); tail = signal.fftconvolve(b, ir)[:len(tb) + 2 * SR]
    tail *= np.sqrt(np.mean(b ** 2)) / (np.sqrt(np.mean(tail ** 2)) + 1e-9) * 0.45
    put(b, ev["bang"]); put(tail, ev["bang"])
    L = ev["ec"] - ev["eo"]; tt = np.arange(int(L * SR)) / SR
    put(bp(nz(L), 110, 1000) * np.minimum(1, tt / 0.05) * np.exp(-tt / 0.9) * 1.0 + lp(nz(L), 220) * np.exp(-tt / 0.2) * 0.8, ev["eo"], 0.5)
    for at_, g in ((T["iso"] - 0.15, 0.25), (S0 - 0.5, 0.25), (S1 + 0.2, 0.2), (T["all"] - 0.1, 0.22)):
        L = 1.2; tt = np.arange(int(L * SR)) / SR; put(bp(nz(L), 250, 3000) * np.sin(np.pi * tt / L) ** 2, at_, g)
    o = signal.sosfilt(signal.butter(2, 70, "highpass", fs=SR, output="sos"), o)
    return o[:NS], ev

# ------------------------------------------------------------------ the events on top of the running engine
def extras(y, NS):
    HPs = HP_BASS; pops = []
    # automatic shifts: a soft clunk of the clutch packs taking over (no pops: the engine keeps firing, only the spark is retarded)
    for a, b in T["shifts"]:
        lv = float(np.sqrt(np.mean(y[int((a - 0.3) * SR):int(a * SR)] ** 2))); n0 = int(a * SR); tq = np.arange(int(0.1 * SR)) / SR
        th_ = np.sin(2 * np.pi * np.cumsum(110 + 50 * np.exp(-tq / 0.01)) / SR) * np.exp(-tq / 0.03) * np.minimum(1, tq / 0.001)
        y[n0:n0 + len(tq)] += signal.sosfilt(HPs, th_) * lv * 0.5
    # the dirt: four 35-inch tyres throw gravel at the launch; the spray stops when the truck leaves the crest; the landing is a
    # deep chassis thump, a knock of the suspension reaching its bump stops, and a second spray as the tyres bite again
    bp = lambda x, lo, hi: signal.sosfilt(signal.butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
    lvs = float(np.sqrt(np.mean(y[int((T["go"] + 0.3) * SR):int((T["go"] + 1.3) * SR)] ** 2)))
    def gravel(at, L, rise, tau, g):
        n = int(L * SR); q = np.arange(n) / SR; grit = (rng.random(n) < 0.004) * rng.standard_normal(n)
        z = bp(rng.standard_normal(n), 300, 3800) * 0.5 + bp(grit, 1500, 7000) * 6.0
        i0 = int(at * SR); m = min(n, NS - i0); y[i0:i0 + m] += (z * np.minimum(1, q / rise) * np.exp(-q / tau))[:m] * g
    gravel(T["go"] - 0.02, 2.4, 0.05, 0.9, lvs * 0.55)
    a0, a1 = T["air"]
    gravel(a0 - 0.6, 0.72, 0.05, 5.0, lvs * 0.3)                                   # rolling up the crest, cut at take-off
    y[int(a0 * SR):int((a0 + 0.12) * SR)] *= 1.0
    n = int(1.6 * SR); q = np.arange(n) / SR; i0 = int(a1 * SR)
    thump = signal.sosfilt(HPs, np.sin(2 * np.pi * np.cumsum(150 + 90 * np.exp(-q / 0.03)) / SR) * np.exp(-q / 0.16) * np.minimum(1, q / 0.002))
    knock = bp(rng.standard_normal(n), 500, 2400) * np.exp(-q / 0.025)
    y[i0:i0 + n] += (thump * 1.3 + knock * 0.9) * lvs
    gravel(a1 + 0.01, 1.4, 0.02, 0.45, lvs * 0.6)
    # lift-off: the overrun crackle — irregular pops through the open pipes, fewer and softer as the revs fall
    tp = T["lift"] + 0.18; j = 0
    while tp < T["lift"] + 2.4:
        core = bang_core(60 + j); m = int(0.07 * SR); pc = core[:m] * np.exp(-np.arange(m) / SR / 0.01)
        pc = pc + signal.fftconvolve(pc, bank_ir(j % 2, True, 0.1))[:m] * 0.6; pc /= np.abs(pc).max() + 1e-9
        lv = float(np.sqrt(np.mean(y[int((T["lift"] - 0.4) * SR):int(T["lift"] * SR)] ** 2)))
        g = lv * (1.5 - 0.45 * (tp - T["lift"])) * (0.6 + 0.4 * rng.random()); i0 = int(tp * SR); mm = min(m, NS - i0); y[i0:i0 + mm] += pc[:mm] * g
        pops.append([round(tp, 3), round(float(np.clip(g / lv / 1.5, 0.2, 1)), 2)]); j += 1
        tp += 0.07 + 0.22 * rng.random() * (1 + (tp - T["lift"]) * 0.6)
    T["pops"] = pops
    return y

def music(DUR):
    NS = int(DUR * SR); o = np.zeros(NS)
    lp = lambda x, f: signal.sosfilt(signal.butter(2, f, "lowpass", fs=SR, output="sos"), x)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12); bar = 2.0
    chords = [(50, 53, 57), (46, 50, 53), (48, 52, 55), (45, 48, 52)]                # Dm Bb C Am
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

def main():
    T.update(dict(adds=[], track=40.0, all=44.0, power=[46.0, 70.0], pay=60.0, off=70.0, lift=70.0, end=75.0, dur=78.0, launch=[50, 52], lope=[49, 50], go=52, gears=[], shifts=[], air=[60, 61]))
    for it in range(8):
        N = int(T["dur"] * IS); t, phi, base, rpm = clock(T, N); sc = schedule(t, phi)
        if all(sc[k] == T.get(k) for k in sc): break
        T.update(sc)
    DUR = T["dur"]; N = int(DUR * IS); t, phi, base, rpm = clock(T, N); NS = int(DUR * SR)
    vis = visibility(T)
    eng = engine_track(t, phi, rpm, vis, NS, skip=(S0 - 0.05, S1 + 0.05))
    wh, bo = blower(t, phi, rpm, NS)
    lvl = np.sqrt(np.mean(eng[int((T["pay"] + 1) * SR):int((T["lift"] - 0.3) * SR)] ** 2)) + 1e-9
    eng = eng + wh * lvl * 1.0
    # loudness that follows THIS engine's state (log rpm + throttle): a quiet lumpy idle, a tense launch hold, the loudest at
    # full throttle near 6,200, a soft overrun — measured from the track itself and eased in (no step), from "all 8" onward
    ts = np.arange(NS) / SR; r_s = np.interp(ts, t, rpm); st = np.array([state_at(x) for x in ts[::480]]); ld_s = np.interp(ts, ts[::480], st[:, 0])
    tgt_db = -1.5 + 6.0 * np.log10(np.clip(np.maximum(r_s, IDLE) / TOP, 0, 1.05)) - 2.5 * (1 - ld_s)
    tgt_db[ts < T["power"][0]] = np.maximum(tgt_db[ts < T["power"][0]], -9.5)
    env = np.sqrt(signal.sosfiltfilt(signal.butter(1, 2.0, "lowpass", fs=SR, output="sos"), eng ** 2) + 1e-12)
    i4 = (ts > T["lift"] - 1.5) & (ts < T["lift"] - 0.1); ref = np.median(env[i4]) / 10 ** (-1.5 / 20)
    g = ref * 10 ** (tgt_db / 20) / env; g = np.clip(g, 0.25, 3.0); wgt = sm(cl((ts - T["all"] + 0.2) / 0.8)); g = 1 + (g - 1) * wgt
    g = signal.sosfiltfilt(signal.butter(1, 3.0, "lowpass", fs=SR, output="sos"), g); eng = eng * g
    eng = extras(eng, NS)
    sl, ev = slowmo(t, phi, base, NS); sl *= lvl / (np.sqrt(np.mean(sl[int(S0 * SR):int(S1 * SR)] ** 2)) + 1e-9) * 0.55
    mu = music(DUR); tt = np.arange(NS) / SR; r_s = np.interp(tt, t, rpm); duck = 1 - 0.5 * np.clip(r_s / TOP, 0, 1)
    out = eng / lvl * 0.25 + sl / lvl * 0.25 + mu * 0.02 * duck
    tb = ev["bang"]; pre = np.clip((tt - (tb - 0.35)) / 0.3, 0, 1) * (tt < tb); out *= 1 - 0.6 * pre ** 1.5
    fade = np.clip(np.minimum(tt / 0.05, (DUR - tt) / 2.2), 0, 1); out *= fade
    out = np.tanh(out * 1.5) / 1.5; out *= 0.89 / np.abs(out).max()
    print("slow-mo events (s):", {k: round(v, 2) for k, v in ev.items()})
    p0 = T["power"][0]
    print("spectra:"); tab = [measure(out, 0.4, T["iso"] - 0.1, "opening 6,000 rpm"), measure(out, T["one"][0], T["one"][1], "one cylinder"),
                              measure(out, S0, S1, "slow-mo"), measure(out, T["adds"][0][1], T["all"], "adding 2-8"),
                              measure(out, T["lope"][0] + 0.2, T["lope"][1], "idle 700 rpm"), measure(out, T["launch"][0] + 0.3, T["launch"][1], "launch hold 1,600"),
                              measure(out, T["air"][0] + 0.2, T["air"][1], "airborne (torque trimmed)"),
                              measure(out, T["gears"][3][0] + 2.5, T["lift"] - 0.05, "4th gear ~6,000 rpm")]
    with wave.open(os.path.join(HERE, "score.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
    d = lambda a, n=1: [round(float(v), n) for v in a]
    st = np.array([state_at(x) for x in np.arange(int(DUR * FPS)) / FPS])
    T2 = dict(T); T2["slowKeys"] = KEYS; T2["seq"] = SEQ; T2["blower"] = BLOWER; T2["lobes"] = LOBES; json.dump(T2, open(os.path.join(HERE, "timeline.json"), "w"), indent=1)
    kmh = road_speed(t, rpm); print(f"  speed: top of gears {[round(float(np.interp(b - 0.01, np.arange(len(kmh)) / FPS, kmh))) for b, _ in T['shifts']]} km/h, at lift {kmh[int(T['lift'] * FPS) - 1]:.0f}, end {kmh[-1]:.0f}")
    json.dump({"FS": FS, "phi": d(phi[:: IS // FS], 2), "rpm": d(rpm[:: IS // 50]), "kmh": d(kmh, 1), "load": d(st[:, 0], 2), "boost": d(st[:, 1], 2), "vis": vis,
               "ev": {k: round(v, 3) for k, v in ev.items()}, "base": round(float(base), 2), "spectra": tab}, open(os.path.join(HERE, "sync.json"), "w"), separators=(",", ":"))
    os.makedirs(os.path.join(HERE, "vo"), exist_ok=True)
    json.dump({"sr": 24000, "lines": [{"key": "end", "text": "", "dur": DUR - T["end"], "at": T["end"]}], "duration": DUR}, open(os.path.join(HERE, "vo/lines.json"), "w"), indent=1)
    print(f"score.wav {DUR:.1f}s; adds {[a for _, a in T['adds']]}; all {T['all']} power {T['power']} gears {T['gears']} lift {T['lift']} pops {len(T['pops'])}")
    print("GAP", GAP)

if __name__ == "__main__":
    main()
