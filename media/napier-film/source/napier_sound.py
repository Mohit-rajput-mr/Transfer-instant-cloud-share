# NAPIER DELTIC (British Rail Class 55) — one clock for picture and sound. Built from our own research (owner 2026-12-16:
# "use your own research, your own researched sound and acceleration"; nothing from any earlier Deltic film is used).
#
# The engine (sources in FLEET_SYNC): Napier Deltic D18-25, the Class 55's engine — 18 cylinders, 36 opposed pistons, three
# crankshafts at the corners of a point-down triangle, two-stroke diesel, valveless (ports in the liners), uniflow scavenged,
# MECHANICALLY blown (an engine-driven centrifugal scavenge blower, no turbocharger), 1,650 hp at 1,500 rpm; bore 5.125 in
# (130 mm), stroke 7.25 in (184 mm) per piston. In each liner the exhaust piston LEADS the inlet piston by 20°, so the exhaust
# ports open first; one crankshaft (the bottom one) turns the other way; a charge fires every 20° of crank rotation — 18 per
# turn. Firing order (one published source): C1 A6 B1 C5 A1 B5 C3 A5 B3 C4 A3 B4 C2 A4 B2 C6 A2 B6.
# The layout below is SOLVED from the triangle, not copied: with the bottom crank reversed, one pin per crank and position
# (an exhaust piston of one bank + the inlet piston of the next), the 20° lead in every liner fixes every pin's phase, and the
# three banks at one position fire 0 / +40 / +80° apart — exactly the published order.
# Idle ~700 rpm (one enthusiast source; approximate), full power 1,500 rpm. Class 55: 99 long tons, max tractive effort
# 50,000 lbf (222 kN), two engines = 3,300 hp, 100 mph, DIESEL-ELECTRIC (generator + DC traction motors): the engine speed is
# set by the driver's power controller, NOT by the road speed — so km/h comes from the train's own physics (below).
# How it sounds and why (sources: delticsounds.com, railway accounts):
#  1. 18 firings a turn: at 1,500 rpm that is 450 bangs a second — no single bangs any more, an even, buzzing DRONE/howl.
#  2. Two-stroke: the loud exhaust pulse is when the exhaust ports UNCOVER (blowdown, ~110° after firing), not the firing itself;
#     the firing is a hard diesel knock. Each bank has its own exhaust manifold → the bank's pulses every 60° colour the drone.
#  3. PHASING GEARS join the three cranks: at idle, light load, they RATTLE on every firing's torque kick; as the revs and load
#     rise the rattle climbs in pitch and smooths into a high drone.
#  4. The engine-driven BLOWER turns whenever the engine turns: its air rush is loud even at idle ("at idle the sound comes
#     mainly from the air intakes"), with an impeller whistle rising with the revs.
#  5. Start: it catches, races to a fast, frantic idle, settles; black smoke (oil burnt from the exhaust).
# No recording of any engine is used; the voice is modelled from these facts.
# Run: python3 napier_sound.py → score.wav, sync.json, timeline.json, vo/lines.json
import json, os, wave, numpy as np
from scipy import signal
from scipy.interpolate import PchipInterpolator

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000; IS = 2000; FS = 250; FPS = 50
rng = np.random.default_rng(55)
D2R = np.pi / 180

# ------------------------------------------------------------------ geometry: the triangle, solved
BORE, STROKE, ROD, CROWN, CLR = 0.130, 0.184, 0.36, 0.06, 0.005   # rod, crown height, clearance: drawn values (not published)
RC = STROKE / 2; HALF = RC + ROD + CROWN + CLR                     # crank axis → middle of the liner
SIDE = 2 * HALF; RT = SIDE / np.sqrt(3)                            # triangle side (crank to crank), crank → centre
CR = [(0.5 * RT, -np.cos(30 * D2R) * RT), (0.5 * RT, np.cos(30 * D2R) * RT), (-RT, 0.0)]   # (y, z): top-left, top-right, bottom
SIG = [1, 1, -1]                                                   # the bottom crank turns the other way
ang = lambda a, b: float(np.degrees(np.arctan2(CR[b][1] - CR[a][1], CR[b][0] - CR[a][0])))   # direction a→b (y = cos, z = sin)
BANKS = [(0, 1), (1, 2), (2, 0)]                                   # (exhaust-piston crank, inlet-piston crank) per bank
LETTER = {1: "C", 0: "B", 2: "A"}                                  # by firing offset at one position: C +0°, B +40°, A +80°
OFF = {"C": 0, "B": 40, "A": 80}
ORDER = ["C1", "A6", "B1", "C5", "A1", "B5", "C3", "A5", "B3", "C4", "A3", "B4", "C2", "A4", "B2", "C6", "A2", "B6"]
FIRE = {c: 20 * k for k, c in enumerate(ORDER)}                    # θ (deg, 360° cycle) at which each cylinder fires
A_POS = {int(c[1]): FIRE[c] for c in ORDER if c[0] == "C"}        # position k → when its C cylinder fires
LEAD = 20.0

def solve_layout():
    """pin phase ψ0 (deg) per crank and position so that, with crank j at ψ0 + σ_j·θ, every exhaust piston reaches inner dead
    centre 20° before its inlet partner and C_k fires at A_POS[k]"""
    psi = [0.0, None, None]
    tex = lambda e, i, p: ((ang(e, i) - p[e]) / SIG[e]) % 360
    for _ in range(3):
        for e, i in BANKS:
            if psi[e] is not None and psi[i] is None: t = tex(e, i, psi) + LEAD; psi[i] = (ang(i, e) - SIG[i] * t) % 360
    fires = {LETTER[b]: (tex(e, i, psi) + LEAD / 2) % 360 for b, (e, i) in enumerate(BANKS)}
    for e, i in BANKS:
        err = ((ang(i, e) - psi[i]) / SIG[i] - tex(e, i, psi) - LEAD + 180) % 360 - 180
        assert abs(err) < 1e-6, "triangle phasing inconsistent"
    assert all(abs(((fires[L] - fires["C"] - OFF[L]) + 180) % 360 - 180) < 1e-6 for L in "ABC"), fires
    pins = []
    for k in range(1, 7):
        dl = A_POS[k] - fires["C"]
        for j in range(3): pins.append(dict(crank=j, k=k, psi0=round((psi[j] - SIG[j] * dl) % 360, 4)))
    cyl = []
    for b, (e, i) in enumerate(BANKS):
        for k in range(1, 7):
            nm = f"{LETTER[b]}{k}"; cyl.append(dict(name=nm, bank=LETTER[b], k=k, ex=e, inl=i, bex=ang(e, i), bin=ang(i, e), fire=FIRE[nm]))
    return dict(cranks=[dict(y=CR[j][0], z=CR[j][1], sig=SIG[j]) for j in range(3)], pins=pins, cyl=cyl, half=HALF, side=SIDE,
                bore=BORE, stroke=STROKE, rod=ROD, crown=CROWN, clr=CLR, lead=LEAD, pitch=0.205)
LAY = solve_layout()

def crown_gap(phi):
    """distance of each crown from the liner middle at cycle angle phi (deg after this cylinder's firing): (exhaust, inlet)"""
    def s(a): a = np.radians(a); return RC * np.cos(a) + np.sqrt(ROD ** 2 - (RC * np.sin(a)) ** 2)
    return HALF - CROWN - s(phi + LEAD / 2), HALF - CROWN - s(phi - LEAD / 2)
# ports: a band of the liner wall near each end; a piston uncovers its ports when its crown passes PORT from the middle
PORT = 0.152                                                       # drawn: ports start this far from the liner middle
def port_events():
    ph = np.arange(0, 360, 0.05); ex, inl = crown_gap(ph)
    eo = ph[np.argmax(ex > PORT)]; ec = ph[len(ph) - 1 - np.argmax((ex > PORT)[::-1])]
    io = ph[np.argmax(inl > PORT)]; ic = ph[len(ph) - 1 - np.argmax((inl > PORT)[::-1])]
    return dict(eo=float(eo), ec=float(ec), io=float(io), ic=float(ic))
PE = port_events()

# ------------------------------------------------------------------ the run: rpm, load and the train's speed
IDLE = 700.0; TOP = 1500.0; ADD_RPM = 150.0
NOTCH = [850, 1000, 1150, 1300, 1500]                              # power-controller steps (drawn as engine-speed targets)
TRAIN = dict(m=(101 + 349) * 1000.0, rot=1.08, te=222e3, p=2 * 1230e3, eta=0.80)   # loco 101 t + 10 coaches ~349 t; 2 × 1,650 hp
def resist(v): return 4500 + 45 * v + 11.5 * v * v                # N: rolling + air (drawn train-resistance curve)
PW = dict(crank=0.7, catch=0.5, settle=3.4, idle=2.6, step=1.25, full=19.0, off=2.4, coast=2.8)

def simulate():
    dt = 1 / IS; ev = {}; x = 0.0; r = ADD_RPM; v = 0.0; X, R_, V_, L_, N_ = [], [], [], [], []
    def rec(ld, n): X.append(x); R_.append(r); V_.append(v); L_.append(ld); N_.append(n)
    def train(frac):
        nonlocal v
        P = TRAIN["p"] * TRAIN["eta"] * frac; F = min(TRAIN["te"] * frac, P / max(v, 0.5)) if frac > 0 else 0.0
        a = (F - (resist(v) if v > 0.01 else 0)) / (TRAIN["m"] * TRAIN["rot"]); v = max(0.0, v + a * dt)
    sm = lambda u: u * u * (3 - 2 * u); cl = lambda u: min(1.0, max(0.0, u))
    # 1. start: the slowly-turned engine is spun faster, catches, races to a fast frantic idle and settles
    ev["start"] = 0.0
    while x < PW["crank"]:
        r = ADD_RPM + (320 - ADD_RPM) * sm(cl(x / PW["crank"])); rec(0.25, -1); x += dt
    ev["catch"] = x
    while x < ev["catch"] + PW["catch"]:
        r = 320 + (1080 - 320) * sm(cl((x - ev["catch"]) / PW["catch"])); rec(0.7, -1); x += dt
    a0 = x
    while x < a0 + PW["settle"]:
        q = x - a0; r = IDLE + (1080 - IDLE) * np.exp(-q / 0.9) * (1 + 0.03 * np.sin(q * 9)); rec(0.3, -1); x += dt
    ev["idle"] = x
    while x < ev["idle"] + PW["idle"]:
        q = x - ev["idle"]; r = IDLE * (1 + 0.01 * np.sin(q * 4.3) + 0.004 * np.sin(q * 11)); rec(0.12, 0); x += dt
    # 2. the driver opens the controller step by step: the governor raises the speed, the generator takes the load, it moves
    ev["power"] = x; ev["steps"] = []
    for n, tgt in enumerate(NOTCH):
        a = x; ev["steps"].append(a); r0 = r; dur = PW["step"] if n < len(NOTCH) - 1 else PW["full"]
        while x < a + dur:
            r = r0 + (tgt - r0) * sm(cl((x - a) / 0.75)); frac = (n + 1) / len(NOTCH) * min(1, (r - IDLE) / (tgt - IDLE + 1e-9) + 0.2)
            ld = 0.25 + 0.75 * (r - IDLE) / (TOP - IDLE); train(frac * min(1, (x - ev["power"]) / 0.6 + 0.1)); rec(ld, n + 1); x += dt
    ev["full"] = ev["steps"][-1]
    # 3. controller shut: off load, the speed falls back to idle; the train runs on
    ev["off"] = x; r0 = r
    while x < ev["off"] + PW["off"] + PW["coast"]:
        q = x - ev["off"]; r = IDLE + (r0 - IDLE) * np.exp(-q / 0.7); train(0); rec(0.1, 0); x += dt
    ev["end"] = x
    return np.array(X), np.array(R_), np.array(V_), np.array(L_), np.array(N_), ev
SX, SR_, SV, SL, SN, SEV = simulate()

# ------------------------------------------------------------------ the film's clock
T = dict(iso=3.6, one=[4.6, 8.2], slow=[8.2, 23.4])
S0, S1 = T["slow"]
# slow motion of cylinder C1 from late in its power stroke to the next firing and a little past: exhaust ports open, inlet ports
# open, the blower's air sweeps the liner end to end, ports close, the air is squeezed, fuel sprayed, BANG
KEYS = [(0.0, 70), (1.6, 100), (2.8, PE["eo"] + 4), (4.4, PE["io"] + 6), (6.4, 180), (8.2, PE["ic"] + 4), (10.4, 310), (12.0, 344), (12.9, 354), (13.7, 360), (14.3, 371), (15.2, 410)]
KEYS = [(S0 + a, b) for a, b in KEYS]
sm = lambda x: x * x * (3 - 2 * x); cl = lambda x: np.clip(x, 0, 1)

def crossings_of(theta, ang_, t, cyc=360):
    c = np.floor((theta - ang_) / cyc); idx = np.where(np.diff(c) > 0)[0] + 1
    return [float(t[i - 1] + ((c[i] * cyc + ang_) - theta[i - 1]) / max(1e-9, theta[i] - theta[i - 1]) / IS) for i in idx]

def clock(T, N):
    t = np.arange(N) / IS; w = np.zeros(N); top = TOP * 6; o0 = T["one"][0]
    for i in range(N):
        ti = t[i]
        if ti < T["iso"]: w[i] = top
        elif ti < S0: w[i] = top * np.exp(-(ti - T["iso"]) / 0.18) + 360 * sm(cl((ti - T["iso"]) / 0.9))
    phi = np.cumsum(w) / IS; phi -= float(np.interp(o0, t, phi))
    i0 = int(S0 * IS); key0 = KEYS[0][1]; d = (key0 - phi[i0]) % 360; d = d - 360 if d > 180 else d
    bump = np.where((t > o0 + 0.3) & (t < S0 - 0.3), np.sin(np.pi * cl((t - o0 - 0.3) / (S0 - 0.6 - o0))) ** 2, 0)
    phi = phi + np.cumsum(d * bump / (bump.sum() / IS)) / IS
    base = phi[i0] - key0; P = PchipInterpolator([k[0] for k in KEYS], [k[1] for k in KEYS]); m = (t >= S0) & (t <= S1); phi[m] = base + P(t[m])
    i1 = int(S1 * IS); v1 = float(P.derivative()(S1)); a = phi[i1]; p0 = T["start"]
    for i in range(i1 + 1, N):
        ti = t[i]
        if ti < T["track"]: wv = v1 + (360 - v1) * sm(cl((ti - S1) / 1.2))
        elif ti < p0: wv = 360 + (ADD_RPM * 6 - 360) * sm(cl((ti - T["track"]) / 5.0))
        else: wv = 6 * float(np.interp(ti - p0, SX, SR_))
        a += wv / IS; phi[i] = a
    rpm = np.gradient(phi) * IS / 6
    return t, phi, base, rpm

def schedule(t, phi):
    out = []; prev = S1 + 0.5
    for i, c in enumerate(ORDER[1:]):
        gap = 1.5 if i < 2 else 1.0 if i < 5 else 0.7 if i < 10 else 0.5
        early = prev + (0.0 if i == 0 else gap)
        fires = [x for x in crossings_of(phi, FIRE[c], t) if x >= early + 0.45]
        a = round(fires[0] - 0.45, 3); out.append([c, a]); prev = a
    allT = round(prev + 1.6, 2); p0 = round(allT + 1.8, 2); r3 = lambda v: round(p0 + v, 3)
    return dict(adds=out, track=out[2][1], all=allT, revLabel=[round(out[0][1] + 0.6, 3), round(out[0][1] + 3.9, 3)], start=p0, catch=r3(SEV["catch"]), idle=r3(SEV["idle"]), power=r3(SEV["power"]),
                steps=[r3(a) for a in SEV["steps"]], full=r3(SEV["full"]), off=r3(SEV["off"]), end=r3(SEV["end"] - 0.6), dur=round(p0 + SEV["end"], 1),
                pay=r3(SEV["full"]), smoke=r3(SEV["catch"] + 0.08),
                stateLog=[[r3(0), "START"], [r3(SEV["idle"]), "IDLE"], [r3(SEV["power"]), "POWER"], [r3(SEV["full"]), "FULL POWER"], [r3(SEV["off"]), "POWER OFF"]])

def visibility(T):
    add = {c: a for c, a in T["adds"]}; lag = lambda c: ORDER.index(c) * 0.02
    return [[c, [[-1, 1e9]] if c == ORDER[0] else [[-1, T["iso"] + lag(c)], [add[c], 1e9]]] for c in ORDER]
def audible(iv, x): return any(a + 0.1 <= x < b + 0.1 for a, b in iv)
def load_at(tf):
    if tf >= T["start"]: return float(np.interp(tf - T["start"], SX, SL))
    return 1.0 if tf < T["iso"] + 0.2 else 0.55

# ------------------------------------------------------------------ the Deltic's voice
C_GAS = 560.0
HP = lambda f, o=2: signal.butter(o, f, "highpass", fs=SR, output="sos")
BPf = lambda lo, hi, o=2: signal.butter(o, [lo, hi], "bandpass", fs=SR, output="sos")
LPf = lambda f, o=2: signal.butter(o, f, "lowpass", fs=SR, output="sos")
MAN = {"A": 1.55, "B": 1.40, "C": 1.70}                            # each bank's exhaust manifold + its run to the roof silencer (m, drawn)
def bank_ir(b, L=0.25):
    """one bank's exhaust: a manifold + pipe up to the roof silencer — quarter-wave modes, softened by the silencer"""
    tt = np.arange(int(L * SR)) / SR; f1 = C_GAS / (4 * (MAN[b] + 1.6)); y = np.zeros_like(tt)
    for q in range(1, 40):
        f = (2 * q - 1) * f1
        if f > 3600: break
        Q = 3.2 + 0.3 * q; y += np.sin(2 * np.pi * f * tt) * np.exp(-tt * np.pi * f / Q) / q ** 0.5
    fm = C_GAS / (4 * MAN[b]) * 3; y += 0.6 * np.sin(2 * np.pi * fm * tt) * np.exp(-tt * np.pi * fm / 5)
    y = signal.sosfilt(LPf(1900), y) * np.minimum(1, tt / 0.0005); y = signal.sosfilt(HP(90), y); return y / np.abs(y).max()
def knock(seed):
    """the firing itself: a hard diesel knock through the liner and block (short, metallic, little body)"""
    r = np.random.default_rng(seed); L = int(0.06 * SR); tt = np.arange(L) / SR
    k = signal.sosfilt(BPf(1400, 4800), r.standard_normal(L)) * np.exp(-tt / 0.0025)
    ring = sum(g * np.sin(2 * np.pi * f * tt + r.random() * 6) * np.exp(-tt / d) for f, g, d in ((2350, 0.5, 0.006), (3700, 0.35, 0.004), (1180, 0.4, 0.008)))
    body = np.sin(2 * np.pi * (95 + 10 * r.random()) * tt) * np.exp(-tt / 0.018) * np.minimum(1, tt / 0.001)
    y = k + 0.7 * ring + 0.45 * body; return signal.sosfilt(HP(70), y / np.abs(y).max())
def blowdown(seed):
    """the exhaust ports uncover: hot gas at pressure bursts into the manifold"""
    r = np.random.default_rng(seed); L = int(0.05 * SR); tt = np.arange(L) / SR
    y = signal.sosfilt(BPf(150, 2200), r.standard_normal(L)) * np.exp(-tt / 0.006) * np.minimum(1, tt / 0.0006); return y / np.abs(y).max()

def engine_track(t, theta, rpm, vis, NS, skip):
    """every firing at its own angle: the knock at the firing, the blowdown pulse into its bank's manifold when its exhaust
    ports uncover (+PE.eo), the torque kick into the phasing gears (rattle at light load)"""
    out = np.zeros(NS + SR); trains = {b: np.zeros(NS + SR) for b in "ABC"}; kick = np.zeros(NS + SR); n = 0
    KN = [knock(s) for s in range(9)]; BD = [blowdown(s + 20) for s in range(9)]; tk = np.arange(len(KN[0])) / SR
    gain = {c: 1 + 0.06 * rng.standard_normal() for c in ORDER}
    for c, iv in vis:
        for tf in crossings_of(theta, FIRE[c], t):
            if not audible(iv, tf): continue
            if c == ORDER[0] and skip[0] <= tf <= skip[1]: continue
            r = float(np.interp(tf, t, rpm))
            if r < 1: continue
            nv = sum(audible(v[1], tf) for v in vis); rate = max(0.2, nv * r / 60)
            ld = load_at(tf); a = min(1.0, (10 / rate) ** 0.33) * gain[c] * (1 + 1.2 / (1 + (rate / 12) ** 2))
            cyc = 1 + (0.10 if r < 900 else 0.04) * rng.standard_normal(); amp = a * max(0.05, cyc) * (0.35 + 0.65 * ld)
            s = int(tf * SR); n += 1
            # the blowdown: when THIS cylinder's exhaust ports uncover (its crank turns PE.eo further)
            dtb = PE["eo"] / max(1.0, r * 6); sb = int((tf + dtb) * SR)
            if 0 <= sb < NS: trains[c[0]][sb] += amp
            if 0 <= s < NS: kick[s] += a * cyc
            wb = 0.4 + 0.6 / (1 + (rate / 70) ** 1.5); tau = float(np.clip(0.4 / rate, 0.0015, 0.06))
            b = KN[(n + ORDER.index(c)) % 9] * np.exp(-tk / tau) * amp * wb * 0.55
            m = min(len(b), NS + SR - s); out[s:s + m] += b[:m]
            if rate < 120:   # slow: each blowdown is heard as its own puff as well
                bd = BD[n % 9] * amp * 1.1 / (1 + rate / 30); m = min(len(bd), NS + SR - sb)
                if sb >= 0 and m > 0: out[sb:sb + m] += bd[:m]
    y = out.copy()
    for b, tr in trains.items(): y += signal.fftconvolve(tr, bank_ir(b))[:NS + SR] * 1.1
    print(f"  firings placed: {n}")
    return signal.sosfilt(HP(35, 4), y[:NS]), kick[:NS]

def gears_blower(t, theta, rpm, kick, NS):
    """the phasing gears (rattle on each torque kick at light load, a whine rising with the revs) and the engine-driven blower
    (air rush loud even at idle + an impeller whistle)"""
    ts = np.arange(NS) / SR; r_s = np.interp(ts, t, rpm); th_s = np.interp(ts, t, theta); ld = np.array([load_at(x) for x in ts[::480]]); ld_s = np.interp(ts, ts[::480], ld)
    # rattle: every kick, with backlash (random strength), rings the gear case; strong unloaded, gone under full load
    rat = kick * (0.5 + rng.random(NS)) * np.clip(1.25 - 1.3 * ld_s, 0, 1)
    L = int(0.03 * SR); tt = np.arange(L) / SR; ir = sum(g * np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) for f, g, d in ((2150, 1.0, 0.004), (3300, 0.7, 0.003), (4700, 0.5, 0.002), (1450, 0.5, 0.005)))
    rattle = signal.fftconvolve(rat, ir)[:NS]
    TEETH = 47                                                      # drawn gear: the whine's pitch = teeth × crank turns a second
    mesh = np.sin(2 * np.pi * th_s / 360 * TEETH) + 0.35 * np.sin(4 * np.pi * th_s / 360 * TEETH + 0.7)
    whine = mesh * (0.15 + 0.85 * np.clip((r_s - 500) / 1000, 0, 1)) * (0.4 + 0.6 * ld_s)
    # the blower: impeller at a fixed step-up ratio (drawn: 5.4×, 15 blades); air rush ∝ flow, present whenever it turns
    bl_ph = 2 * np.pi * th_s / 360 * 5.4 * 15; whistle = np.sin(bl_ph) * np.clip(r_s / TOP, 0, 1.1) ** 1.5
    air = signal.sosfilt(BPf(300, 2600), rng.standard_normal(NS)) + 0.5 * signal.sosfilt(BPf(2600, 6000), rng.standard_normal(NS))
    flow = np.clip(r_s / TOP, 0, 1.1); rush = air * flow ** 1.6 * (0.7 + 0.3 * ld_s)
    return rattle, whine, whistle, rush

# ------------------------------------------------------------------ slow motion: one opposed-piston cylinder, one stroke pair
def slowmo(t, phi, base, NS):
    o = np.zeros(NS + 6 * SR); m = (t >= S0) & (t <= S1)
    ph = lambda pp: float(np.interp(base + pp, phi[m], t[m]))
    ev = dict(eo=ph(PE["eo"]), io=ph(PE["io"]), ec=ph(PE["ec"]), ic=ph(PE["ic"]), inj=ph(350), bang=ph(360), eo2=ph(360 + PE["eo"]) if base + 360 + PE["eo"] <= phi[m][-1] else S1 + 1)
    def put(sig, at, g=1.0):
        i = int(at * SR); mm = min(len(sig), len(o) - i)
        if mm > 0 and i >= 0: o[i:i + mm] += sig[:mm] * g
    nz = lambda L: rng.standard_normal(int(L * SR)); bp = lambda x, lo, hi: signal.sosfilt(BPf(lo, hi), x); lp = lambda x, f: signal.sosfilt(LPf(f), x)
    # exhaust ports uncover: the hot gas bursts out (a deep whoosh), then dies away
    L = ev["ec"] - ev["eo"]; tt = np.arange(int(L * SR)) / SR
    put(bp(nz(L), 120, 1400) * np.minimum(1, tt / 0.04) * np.exp(-tt / 0.8) + lp(nz(L), 260) * np.exp(-tt / 0.25) * 0.9, ev["eo"], 0.55)
    # inlet ports uncover: the BLOWER's air is pushed in and sweeps the liner end to end (a steady pushed rush, brighter)
    L = ev["ic"] - ev["io"]; tt = np.arange(int(L * SR)) / SR
    put(bp(nz(L), 300, 2400) * np.minimum(1, tt / 0.3) * np.minimum(1, (L - tt) / 0.5) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.8 * tt)), ev["io"], 0.2)
    # compression: both pistons close in; rising tension
    L = ev["inj"] - ev["ic"]; tt = np.arange(int(L * SR)) / SR; x = tt / L; band = np.zeros_like(tt); nn = rng.standard_normal(len(tt)); fc = 200 + 1500 * x ** 2
    for j in range(0, len(tt), 2048): band[j:j + 2048] = bp(nn[j:j + 2048 + 512], fc[j] / 1.3, fc[j] * 1.3)[:len(band[j:j + 2048])]
    put(band * x ** 1.6 * 0.3 + np.sin(2 * np.pi * np.cumsum(90 + 90 * x) / SR) * x ** 2 * 0.06, ev["ic"])
    # the injectors spray diesel into the hot air: a sharp hiss
    L = ev["bang"] - ev["inj"] + 0.05; tt = np.arange(int(L * SR)) / SR; put(bp(nz(L), 3500, 10000) * np.minimum(1, tt / 0.01) * np.exp(-tt / 0.25), ev["inj"], 0.11)
    # THE BANG: no spark — the hot air lights the fuel; a hard diesel knock, then both pistons are driven apart (slight bass only)
    tb = np.arange(int(3.2 * SR)) / SR
    boom = sum(np.sin(2 * np.pi * (2 * q - 1) * 55 * tb) * np.exp(-tb / (0.18 / (2 * q - 1) ** 0.5)) / q for q in (1, 2, 3)) * np.minimum(1, tb / 0.002)
    roar = lp(rng.standard_normal(len(tb)), 1400) * np.exp(-tb / 0.45) * np.minimum(1, tb / 0.003)
    kn = knock(77); kn = signal.resample(kn, 3 * len(kn)); clank = np.zeros_like(tb); clank[:len(kn)] = kn
    b = boom * 0.6 + roar * 0.8 + clank * 1.1
    ir = rng.standard_normal(int(2.6 * SR)) * np.exp(-np.arange(int(2.6 * SR)) / SR / 0.6); ir[0] = 0; ir = lp(ir, 2400); tail = signal.fftconvolve(b, ir)[:len(tb) + 2 * SR]
    tail *= np.sqrt(np.mean(b ** 2)) / (np.sqrt(np.mean(tail ** 2)) + 1e-9) * 0.45
    put(b, ev["bang"]); put(tail, ev["bang"])
    for at_, g in ((T["iso"] - 0.15, 0.25), (S0 - 0.5, 0.25), (S1 + 0.2, 0.2), (T["all"] - 0.1, 0.22)):
        L = 1.2; tt = np.arange(int(L * SR)) / SR; put(bp(nz(L), 250, 3000) * np.sin(np.pi * tt / L) ** 2, at_, g)
    o = signal.sosfilt(HP(60), o); return o[:NS], ev

def music(DUR):
    NS = int(DUR * SR); o = np.zeros(NS)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12); bar = 2.0
    chords = [(50, 53, 57), (46, 50, 53), (53, 57, 60), (48, 52, 55)]                # Dm Bb F C
    for b in range(int(DUR / bar) + 1):
        c = chords[b % 4]; a0 = int(b * bar * SR); L = int(bar * 1.15 * SR); tq = np.arange(L) / SR
        ch = sum(np.sin(2 * np.pi * hz(m) * tq) + 0.3 * np.sin(2 * np.pi * hz(m + 12) * tq + 1) for m in c)
        e = np.minimum(1, tq / 0.5) * np.minimum(1, (L / SR - tq) / 0.5); mm = min(L, NS - a0)
        if mm > 0: o[a0:a0 + mm] += ch[:mm] * e[:mm] * 0.05
    p0 = T["power"]; beat = 0.5
    for q in range(int((T["off"] - p0) / beat)):
        a0 = int((p0 + q * beat) * SR); L = int(0.3 * SR); tq = np.arange(L) / SR; k = np.sin(2 * np.pi * np.cumsum(50 + 90 * np.exp(-tq * 35)) / SR) * np.exp(-tq * 9)
        mm = min(L, NS - a0); o[a0:a0 + mm] += k[:mm] * 0.25 * min(1, q / 6)
    o = signal.sosfilt(LPf(3000), o); return o / (np.sqrt(np.mean(o ** 2)) + 1e-9)

def measure(x, a, b, name):
    s = x[int(a * SR):int(b * SR)]; F = np.abs(np.fft.rfft(s * np.hanning(len(s)))) ** 2; f = np.fft.rfftfreq(len(s), 1 / SR)
    c = (F * f).sum() / F.sum(); lo = F[(f >= 40) & (f < 200)].sum() / F.sum(); hi = F[f > 2000].sum() / F.sum()
    pk = f[(f > 100) & (f < 2000)][np.argmax(F[(f > 100) & (f < 2000)])]; db = 20 * np.log10(np.sqrt(np.mean(s ** 2)) + 1e-9)
    print(f"  {name:24s} {db:6.1f} dB  centroid {c:6.0f} Hz  40–200 Hz {lo * 100:4.1f} %  >2 kHz {hi * 100:4.1f} %  strongest 100–2k {pk:5.0f} Hz")
    return dict(name=name, db=round(float(db), 1), centroid=round(c), low=round(lo * 100, 1), high=round(hi * 100, 1), peak=round(float(pk)))

def train_speed():
    tt = np.arange(int(T["dur"] * FPS)) / FPS; p0 = T["start"]
    return np.where(tt >= p0, np.interp(tt - p0, SX, SV), 0.0) * 3.6

def main():
    T.update(dict(adds=[], track=30.0, all=40.0, start=42.0, power=50.0, off=66.0, end=72.0, dur=75.0))
    for it in range(10):
        N = int(T["dur"] * IS); t, phi, base, rpm = clock(T, N); sc = schedule(t, phi)
        if all(sc[k] == T.get(k) for k in sc): break
        T.update(sc)
    DUR = T["dur"]; N = int(DUR * IS); t, phi, base, rpm = clock(T, N); NS = int(DUR * SR)
    vis = visibility(T)
    eng, kick = engine_track(t, phi, rpm, vis, NS, skip=(S0 - 0.05, S1 + 0.05))
    rattle, whine, whistle, rush = gears_blower(t, phi, rpm, kick, NS)
    ts = np.arange(NS) / SR; r_s = np.interp(ts, t, rpm); on = cl((ts - T["all"] + 0.3) / 0.6)           # gears + blower: the whole engine
    win_ = (ts > T["full"] + 2) & (ts < T["off"] - 0.3); lvl = np.sqrt(np.mean(eng[win_] ** 2)) + 1e-9
    nrm = lambda x, w: x / (np.sqrt(np.mean(x[w] ** 2)) + 1e-9)
    iw = (ts > T["idle"] + 0.3) & (ts < T["power"] - 0.1)
    eng = eng + on * lvl * (0.55 * nrm(rattle, iw) * np.clip(1.3 - r_s / 1400, 0.15, 1) + 0.10 * nrm(whine, win_) + 0.07 * nrm(whistle, win_) + 0.45 * nrm(rush, win_))
    # loudness follows THIS engine: an idle that is mostly air and gear rattle, a drone that grows with each controller step
    st = np.array([load_at(x) for x in ts[::480]]); ld_s = np.interp(ts, ts[::480], st)
    tgt_db = -1.0 + 9.0 * np.log10(np.clip(np.maximum(r_s, IDLE * 0.9) / TOP, 0, 1.05)) - 2.5 * (1 - ld_s)
    tgt_db[ts < T["start"]] = np.maximum(tgt_db[ts < T["start"]], -7.5)
    env = np.sqrt(signal.sosfiltfilt(LPf(4.0, 1), eng ** 2) + 1e-12)
    ref = np.median(env[win_]) / 10 ** (tgt_db[win_].mean() / 20)
    g = ref * 10 ** (tgt_db / 20) / env; g = np.clip(g, 0.25, 3.0); wgt = sm(cl((ts - T["all"] + 0.2) / 0.8)); g = 1 + (g - 1) * wgt
    g = signal.sosfiltfilt(LPf(6.0, 1), g); eng = eng * g
    # the black smoke at the catch: a rough cough
    sk = int(T["smoke"] * SR); L = int(0.5 * SR); tt = np.arange(L) / SR
    eng[sk:sk + L] += signal.sosfilt(BPf(80, 900), rng.standard_normal(L)) * np.exp(-tt / 0.12) * lvl * 1.4
    sl, ev = slowmo(t, phi, base, NS); sl *= lvl / (np.sqrt(np.mean(sl[int(S0 * SR):int(S1 * SR)] ** 2)) + 1e-9) * 0.55
    mu = music(DUR); duck = 1 - 0.5 * np.clip(r_s / TOP, 0, 1)
    out = eng / lvl * 0.25 + sl / lvl * 0.25 + mu * 0.02 * duck
    tb = ev["bang"]; pre = np.clip((ts - (tb - 0.35)) / 0.3, 0, 1) * (ts < tb); out *= 1 - 0.6 * pre ** 1.5
    fade = np.clip(np.minimum(ts / 0.05, (DUR - ts) / 2.2), 0, 1); out *= fade
    out = np.tanh(out * 1.5) / 1.5; out *= 0.89 / np.abs(out).max()
    print("ports (deg after firing):", {k: round(v, 1) for k, v in PE.items()})
    print("slow-mo events (s):", {k: round(v, 2) for k, v in ev.items()})
    print("spectra:"); tab = [measure(out, 0.4, T["iso"] - 0.1, "opening 1,500 rpm"), measure(out, T["one"][0], T["one"][1], "one cylinder"),
                              measure(out, S0, S1, "slow-mo"), measure(out, T["adds"][0][1], T["all"], "adding 2-18"),
                              measure(out, T["idle"] + 0.3, T["power"] - 0.1, "idle 700 rpm"), measure(out, T["steps"][1], T["steps"][2], "step 2 (1,000)"),
                              measure(out, T["full"] + 3, T["off"] - 0.3, "full power 1,500"), measure(out, T["off"] + 1.5, T["end"], "back to idle")]
    with wave.open(os.path.join(HERE, "score.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
    d = lambda a, n=1: [round(float(v), n) for v in a]
    T2 = dict(T); T2["slowKeys"] = KEYS; T2["order"] = ORDER; T2["ports"] = PE; json.dump(T2, open(os.path.join(HERE, "timeline.json"), "w"), indent=1)
    kmh = train_speed(); ld50 = [load_at(x) for x in np.arange(int(DUR * FPS)) / FPS]; at = lambda x: float(np.interp(x, np.arange(len(kmh)) / FPS, kmh))
    print(f"  train: {at(T['full']):.0f} km/h at full power, {at(T['off']):.0f} at power off, {kmh[-1]:.0f} at the end; 0→{at(T['off']):.0f} km/h in {T['off'] - T['power']:.1f} s")
    json.dump({"FS": FS, "phi": d(phi[:: IS // FS], 2), "rpm": d(rpm[:: IS // 50]), "kmh": d(kmh, 1), "load": d(ld50, 2), "vis": vis, "layout": LAY, "fire": FIRE,
               "ev": {k: round(v, 3) for k, v in ev.items()}, "base": round(float(base), 2), "spectra": tab}, open(os.path.join(HERE, "sync.json"), "w"), separators=(",", ":"))
    os.makedirs(os.path.join(HERE, "vo"), exist_ok=True)
    json.dump({"sr": 24000, "lines": [{"key": "end", "text": "", "dur": DUR - T["end"], "at": T["end"]}], "duration": DUR}, open(os.path.join(HERE, "vo/lines.json"), "w"), indent=1)
    print(f"score.wav {DUR:.1f}s; adds {T['adds'][0][1]}…{T['adds'][-1][1]}; all {T['all']} start {T['start']} idle {T['idle']} power {T['power']} full {T['full']} off {T['off']} end {T['end']}")

if __name__ == "__main__":
    main()
