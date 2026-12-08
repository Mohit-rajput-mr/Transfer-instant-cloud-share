# PISTON SOUND (owner 2026-12-04, v3): "the sound moves left to right — bad", "make one piston's sound per vehicle and use it for
# every piston", "every piston starts OFF, the engine cranks slowly, then fires and accelerates; the sound follows the motion".
#
# One script drives BOTH the picture and the sound from the same crank angle, so they cannot drift apart:
#   1. a scripted run per engine: stopped → starter cranks it (no fire) → it catches → flare → idle → blip → full rev →
#      limiter / full power → lift-off with exhaust pops (ta-ta-ta + flame) → key off → it coasts to a stop.
#   2. θ(t) is integrated from that rpm (compression slows the crank while cranking). Every time θ passes a cylinder's firing
#      angle, that cylinder's bang is placed at that exact sample. story.js reads the same θ(t) (sync.json) for the picture.
#   3. ONE-PISTON SOUND per vehicle: a single combustion bang whose colour (spectral envelope: exhaust, muffler, pipes, body)
#      is measured from that vehicle's REAL recording (sounds/, Freesound) by linear prediction. 8 variants per vehicle, two
#      loads (closed / open throttle), so no two bangs are identical. Bank-specific pipe delay = V8 / V-twin character.
#   4. Extras that real engines make: electric starter / inertia starter / pull cord, compression chuffs while cranking,
#      diesel knock, supercharger / turbo whine, propeller blade-pass for aircraft.
#   Output is MONO (both channels identical): the engine stands still in the middle of the room.
# Run: OUT=../part1 python3 pistonsound.py → OUT/score.wav, OUT/sync.json, OUT/vo/lines.json (engine order from OUT/part.json)
# v9 (owner 2026-12-04): two films (8 + 9 engines, 15 s each); pitch a little higher (timbre, not rpm); big engines bulkier
# (body resonance + a short hall + a metal shake that follows the bangs); planes/trains rev up then HOLD a constant rpm
# (they cruise, they don't rev); a slight music bed under it all.
# ENGINE LAB WORLD (owner 2026-12-08): 10 popular / unique vehicles worldwide (tuk-tuk → Leopard 2 tank → B-36), every engine
# starts from 0 (slow crank, catch), then pulls through its REAL gearbox (ratios per vehicle in engines.js: rpm drops by the ratio
# step at every shift, higher gears pull slower) — a longer acceleration so the sound can be enjoyed. Same sound system as USA.
import json, os, numpy as np
from fractions import Fraction
from scipy import signal, linalg
from realsound import load, cut, SEG, E, J, SR

FIN = 7.0; FS = 250                        # finale length; θ sample rate in sync.json (story interpolates linearly)
IS = 2000                                  # internal integration rate
L = 14.2                                   # one engine's section (owner v9: 15 s each, film split in two)
OUT = os.environ.get("OUT", ".")
ORDER = json.load(open(os.path.join(OUT, "part.json")))["order"] if os.path.exists(os.path.join(OUT, "part.json")) else J["ORDER"]
# timbre shift (×): the bang's colour played this much higher (owner: "pitch too low, too compact"); the firing rate is untouched
PITCH = {"single": 1.16, "jawa": 1.16, "vtwin": 1.12, "rotary": 1.14, "flat4": 1.12, "rotax": 1.14, "duke": 1.14, "i6d": 1.12, "radial7": 1.12, "vette": 1.12,
         "gt500": 1.12, "radial9": 1.11, "v12": 1.11, "v16": 1.11, "deltic": 1.11, "radial18": 1.11, "radial36": 1.1}   # big ones raised a touch (owner v9c)
# VOICE (owner 2026-12-05: "every engine sounds the same — each needs its own pitch, its own bass, its own wind, its own tuning";
# "no metal vibration"). One row per engine, set from how the real engine is built (sound-expert notes on each line):
#   pitch = timbre × (firing rate untouched) · crack = sharpness of each bang's attack · air = combustion-noise rasp ·
#   pipe = (Hz, gain) exhaust/intake resonance peak · bass = (amount, shelf Hz) · top = treble shelf · wind = (lo Hz, hi Hz, level) of the air
#   the engine moves (intake roar, prop wash, turbo hiss, rotor wash) breathing with every bang.
VOICE = {
  "vespa":   dict(pitch=1.08, crack=0.9, air=0.8, pipe=(700, 1.0),  bass=(0.9, 180), top=0.1,  wind=(1800, 6000, 0.03)),  # 198 cc 2-stroke scooter: buzzy, nasal ring-ding
  "bmw":     dict(pitch=0.62, crack=1.0, air=0.4, pipe=(300, 1.0),  bass=(1.2, 140), top=0.1,  wind=(300, 1500, 0.05)),   # 1,170 cc boxer twin: deep even thud, airbox honk
  "beetle":  dict(pitch=1.14, crack=1.1, air=1.2, pipe=(750, 0.6),  bass=(0.8, 170), top=0.5,  wind=(1200, 4500, 0.08)),  # air-cooled boxer: chattery, flat, cooling-fan whirr
  "jeep":    dict(pitch=1.08, crack=1.1, air=1.0, pipe=(520, 0.7),  bass=(0.4, 150), top=0.7,  wind=(200, 1200, 0.06)),   # low-compression WWII I4: soft, putty, low
  "gtr":     dict(pitch=1.12, crack=1.0, air=1.1, pipe=(650, 0.9),  bass=(0.9, 160), top=0.6,  wind=(2500, 8000, 0.07)),  # RB26 I6 twin-turbo: smooth rasp + turbo whistle
  "ferrari": dict(pitch=1.24, crack=1.0, air=0.8, pipe=(900, 1.2),  bass=(1.0, 180), top=0.5,  wind=(1500, 6000, 0.07)),  # flat-plane V8: even, high scream
  "m5":      dict(pitch=1.22, crack=1.3, air=1.6, pipe=(1400, 1.4), bass=(0.5, 170), top=1.6,  wind=(800, 4000, 0.07)),   # S85 V10: high-revving howl
  "leopard": dict(pitch=1.00, crack=1.5, air=1.4, pipe=(200, 0.7),  bass=(1.2, 110), top=0.4,  wind=(2000, 7000, 0.09)),  # 47.6 L tank diesel V12: clatter, twin-turbo whistle, huge
  "cadillac": dict(pitch=0.62, crack=0.4, air=0.5, pipe=(260, 0.9), bass=(1.6, 120), top=0.1,  wind=(200, 900, 0.04)),    # 1930 V16: silky, muffled, many soft pulses
  "b36":     dict(pitch=1.02, crack=0.8, air=1.1, pipe=(230, 0.8),  bass=(2.5, 110), top=0.15, wind=(80, 500, 0.12)),     # 28-cyl radial: rumbling drone + big prop
}
PITCH = {k: v["pitch"] for k, v in VOICE.items()}
BIG = {"leopard": 1.0, "b36": 1.0, "cadillac": 0.3}   # how heavy the body/hall is
TRAINFX = float(os.environ.get("TRAINFX", 1))  # owner: rail clack + slight wind on the trains
METAL = 0   # owner 2026-12-05: NO metal vibration, ever (it made every engine sound fake)
BOOST = float(os.environ.get("BOOST", 1))    # global bass scale × each engine's VOICE bass (slight bass, owner)
BASS = float(os.environ.get("BASS", 0))      # owner test: per-bang bass thump level (0 = off)
STEADY = ("plane", "loco", "heli")   # World: the tank has a gearbox and shifts like a car   # rev up, then hold one rpm (they cruise; cars rev to the limiter)
rng = np.random.default_rng(11)
# aircraft: propeller reduction gear and blade count (blade-pass tone = rpm × gear × blades)
PROP = {"b36": (0.375, 3)}
TAU = {"vespa": 0.019, "bmw": 0.03, "beetle": 0.026, "jeep": 0.03, "gtr": 0.025, "ferrari": 0.02, "m5": 0.021, "leopard": 0.05, "cadillac": 0.035, "b36": 0.035}          # one bang's decay (bigger engine, longer)
KIND = {"vespa": "kick", "bmw": "car", "beetle": "car", "jeep": "car", "gtr": "car", "ferrari": "car", "m5": "car", "leopard": "tank", "cadillac": "car", "b36": "plane"}


def lpc(x, order):
    N, hop = 2048, 512; w = np.hanning(N); r = np.zeros(order + 1)
    for i in range(0, len(x) - N, hop):
        f = x[i:i + N] * w
        if np.abs(f).max() < 1e-4: continue
        r += np.array([np.dot(f[:N - k], f[k:]) for k in range(order + 1)])
    r[0] *= 1.001; a = linalg.solve_toeplitz(r[:order], -r[1:order + 1]); return np.concatenate([[1.0], a])


DESIGNED = {"m5": [(550, 220), (1500, 450), (3200, 900), (5800, 1600)], "rotary": [(260, 140), (720, 260), (1600, 500), (3300, 1000)], "duke": [(180, 90), (520, 200), (1300, 420), (2700, 800)]}   # v10: raised (rotary = buzzy rasp, duke = whirring), the old 105–130 Hz peaks made both a dull boom


def grain_bank(key):
    """one piston's bang for this vehicle: an impulse + combustion noise through the vehicle's measured spectral envelope"""
    tau = TAU[key]; diesel = E[key]["diesel"]
    if key not in DESIGNED: src, pieces, *_ = SEG[key]; x = cut(load(src), pieces); x16 = signal.resample_poly(x, 1, 3); A = lpc(x16 / (np.abs(x16).max() + 1e-9), 30)
    else:   # no free recording of this engine (RX-7 rotary, Duke axial): a designed exhaust (resonances of its pipe), not a borrowed engine
        A = np.array([1.0])
        for f0, bw in DESIGNED[key]:
            rr = np.exp(-np.pi * bw / 16000); A = np.convolve(A, [1, -2 * rr * np.cos(2 * np.pi * f0 / 16000), rr * rr])
    bank = {}
    for load_k, (tn, na) in ({"soft": (0.0035, 0.6), "hard": (0.006, 0.9)} if key == "rotary" else {"soft": (0.0014, 0.22 * VOICE[key]["air"]), "hard": (0.0026, 0.5 * VOICE[key]["air"])}).items():
        vs = []
        for v in range(8):
            n = int(0.5 * 16000); t = np.arange(n) / 16000; ex = np.zeros(n); ex[0] = 1.0
            ex += na * rng.standard_normal(n) * np.exp(-t / (tn * (0.8 + 0.4 * rng.random())))
            if diesel:   # diesel knock: a second, sharper pressure spike ~0.7 ms later, rich in high frequencies
                k = int(0.0007 * 16000 * (0.8 + 0.4 * rng.random())); ex[k] += 0.8; ex[k:k + 40] += 0.5 * rng.standard_normal(40) * np.exp(-np.arange(40) / 8)
            g = signal.lfilter([1.0], A, ex); fr = Fraction(3 / PITCH.get(key, 1.0)).limit_denominator(60); g = signal.resample_poly(g, fr.numerator, fr.denominator)
            tt = np.arange(len(g)) / SR; g *= np.exp(-tt / (tau * (0.85 + 0.3 * rng.random()))); g *= np.minimum(1, (len(g) - np.arange(len(g))) / (0.02 * SR))
            g = signal.sosfilt(signal.butter(2, 25, "highpass", fs=SR, output="sos"), g)
            # sharper attack: the crack of the bang (high band) at the start of each pulse, so every piston is heard on its own
            g = g + 1.1 * VOICE[key]["crack"] * signal.sosfilt(signal.butter(2, 1200, "highpass", fs=SR, output="sos"), g) * np.exp(-tt / 0.0035)
            g /= np.sqrt(np.mean(g[:int(tau * SR)] ** 2)) + 1e-12; vs.append(g[: int(min(0.5, tau * 5) * SR)])
        bank[load_k] = vs
    return bank


# ------------------------------------------------------------------ the scripted run
T_BLIP, T_REV, T_LIM = 3.1, 4.2, 11.3      # World: idle → blip at 3.1 s → launch at 4.2 s → gears until 11.3 s (7 s of pulling)


# Gear-change sound per vehicle (owner 2026-12-08): only vehicles whose shift is heard get one; 2 shifts, then 3rd gear pulls.
#   moto = motorcycle foot-shift click · lever = car stick + clutch · crash = heavy WWII box · bov = stick + turbo blow-off hiss ·
#   paddle = none here (its ignition-cut 'brap' is in pops) · None = no sound (automatic tank, propeller plane)
SHIFT = {"vespa": "moto", "bmw": "moto", "beetle": "lever", "jeep": "crash", "gtr": "bov", "ferrari": "paddle", "m5": "paddle",
         "leopard": None, "cadillac": "soft", "b36": None}
_SFX = {}
def shift_fx(style):
    if style in _SFX: return _SFX[style]
    def clip(src, a, b, rate=1.0):
        x = load(src)[int(a * SR):int(b * SR)]
        if rate != 1.0: x = signal.resample_poly(x, 100, int(round(100 * rate)))
        x = x * np.minimum(1, np.linspace(0, len(x) / SR / 0.004, len(x))) * np.minimum(1, np.linspace(len(x) / SR / 0.03, 0, len(x)))
        return x / (np.abs(x).max() + 1e-9)
    if style == "lever": y = clip("157451", 0, 0.6) * 0.5
    elif style == "soft": y = clip("157451", 0, 0.6, 0.85) * 0.3
    elif style == "crash": y = clip("697836", 2.65, 3.1, 0.8) * 0.6
    elif style == "moto": y = clip("629324", 0.38, 0.62, 1.15) * 0.45
    elif style == "bov":
        n = int(0.45 * SR); hs = signal.sosfilt(signal.butter(4, [1800, 6500], "bandpass", fs=SR, output="sos"), rng.standard_normal(n))
        hs = hs / np.abs(hs).max() * np.exp(-np.arange(n) / SR / 0.12) * np.minimum(1, np.arange(n) / SR / 0.01) * 0.35
        lv = clip("157451", 0, 0.6) * 0.4; y = np.zeros(max(n, len(lv))); y[:len(lv)] += lv; y[:n] += hs
    else: y = None
    _SFX[style] = y; return y


def gear_plan(e, kind, t0, t1, tank=False):
    """rpm target, gear (1..n) and 'shifting' flags from t0 to t1 at IS: in each gear the rpm climbs (faster in low gears,
    torque curve shaped), at the shift point the clutch opens, rpm drops by the ratio step (r × g[k+1] / g[k]), next gear pulls.
    The climb rate is scaled so the last gear reaches the top 0.6 s before t1 (then it is held there)."""
    # owner 2026-12-08: every vehicle shows exactly 2 shifts (1→2→3), then 3rd gear is one long full-power pull to the top
    g = e["gears"][:3]; red, idle = e["red"], e["idle"]; dct = e.get("dct"); up = red * (0.9 if tank or kind == "kick" else 0.95)
    ts = 0.14 if dct else (0.55 if tank else 0.34); launch = idle + (red - idle) * 0.25; dt = 1 / IS
    def sim(c, rec=False):
        r, t, k = launch, t0, 0; R_, G_, S_, shifts = [], [], [], []
        while True:
            while r < up:
                x = (r - idle) / (red - idle); tq = 0.72 + 0.28 * np.sin(np.pi * min(1.0, max(0.0, x)) * 0.9)
                r += c * g[k] ** 1.25 * tq * dt * (red - idle) * (0.5 if k == len(g) - 1 else 1.0); t += dt   # 3rd gear: a long full-power pull
                if rec: R_.append(r); G_.append(k + 1); S_.append(False)
                if t > t1 + 30: return t, (R_, G_, S_, shifts)
            if k == len(g) - 1: return t, (R_, G_, S_, shifts)
            shifts.append(t); r2 = r * g[k + 1] / g[k]
            for q in range(int(ts * IS)):
                t += dt
                if rec: R_.append(r2); G_.append(k + 2 if q > ts * IS * 0.5 else k + 1); S_.append(True)
            r = r2; k += 1
    lo, hi = 0.01, 5.0
    for _ in range(40):
        c = (lo * hi) ** 0.5; T, _x = sim(c)
        if T > t1 - 0.6: lo = c
        else: hi = c
    T, (R_, G_, S_, shifts) = sim(hi, True)
    n = int((t1 - t0) * IS); R_, G_, S_ = list(R_[:n]), list(G_[:n]), list(S_[:n])
    while len(R_) < n: R_.append(up * (1 + 0.004 * np.sin(len(R_) / IS * 9))); G_.append(len(g)); S_.append(False)   # held at the top of the last gear
    return np.array(R_), np.array(G_), np.array(S_), shifts


def run(key, Lsec, finale=False, delay=0.0):
    """rpm, load, fire-on, pops, gear for one engine; returns arrays at IS and the event list"""
    e = E[key]; idle, red = e["idle"], e["red"]; kind = KIND[key]; n = len(e["fire"]); C = e["cyc"]; ev_rev = n / (C / 360)
    N = int(Lsec * IS); t = np.arange(N) / IS - delay
    rpm = np.zeros(N); ld = np.zeros(N); fire = np.zeros(N, bool); crank = np.zeros(N, bool); gear = np.zeros(N, int); pops = []; shift_t = []
    crk = {"kick": 420, "cord": 650, "car": 200, "diesel": 170, "tank": 140, "plane": 110, "loco": 70, "heli": 180}[kind]
    geared = e.get("gears") and kind not in STEADY and not finale
    if not finale:
        c0 = 0.5; c1 = {"kick": 0.95, "cord": 0.9, "car": 1.8, "diesel": 1.9, "tank": 2.1, "plane": 2.2, "loco": 2.1, "heli": 1.8}[kind]   # a slow, audible crank first
        blip0, rev0, rev1, lim1 = (T_REV, T_REV, 7.8, T_LIM) if kind in STEADY else (T_BLIP, T_REV, T_LIM, T_LIM)
    else:
        c0 = c1 = -1; blip0, rev0, rev1, lim1 = -9, 0.6, 3.4, 4.4
    lift = lim1; koff = lift + 1.1; steady = kind in STEADY and not finale
    if geared:
        GR, GG, GS, shifts = gear_plan(e, kind, rev0, lim1, tank=kind == "tank"); g0 = int(rev0 * IS)
        if e.get("dct"): pops += [round(sh + 0.02 + delay, 3) for sh in shifts]
        shift_t = [round(sh + delay, 3) for sh in shifts]   # dual-clutch upshift: an ignition-cut 'brap' + flame
    r = 0.0 if not finale else idle
    for i in range(N):
        ti = t[i]; dt = 1 / IS
        if ti < c0: tgt, l, f = 0, 0, False; r = 0
        elif ti < c1:                                                               # starter cranks it slowly: no fire yet
            ramp = min(1, (ti - c0) / (0.12 if kind in ("cord", "kick") else 0.45)); tgt, l, f = crk * ramp, 0, False; crank[i] = True
            r += (tgt - r) * min(1, dt / 0.08)
        elif ti < blip0 or (finale and ti < rev0):                                   # catch → soft flare → settle to idle
            x = ti - c1; flare = idle * (1.35 if kind in ("car", "tank") else 1.25) if kind != "cord" else idle
            tgt = flare + (idle - flare) * (1 - np.exp(-max(0, x - 0.4) / 0.5)) if not finale else idle
            tgt *= 1 + 0.025 * np.sin(ti * 7.3) * (1 if kind in ("plane", "tank", "cord") else 0.4)   # lumpy idle
            l = 0.8 if x < 0.4 else 0.35; f = True; r += (tgt - r) * min(1, dt / (0.3 if x < 0.6 else 0.25))   # catches gently (no jump)
        elif ti < rev0:                                                             # a blip of the throttle
            x = ti - blip0; up_ = x < 0.35; tgt = idle + (red - idle) * 0.4 if up_ else idle
            l = 0.95 if up_ else 0.12; f = True; r += (tgt - r) * min(1, dt / (0.16 if up_ else 0.35))
        elif ti < lim1 and geared:                                                  # through the gears
            q = min(len(GR) - 1, int((ti - rev0) * IS)); tgt = GR[q]; gear[i] = GG[q]; f = True
            if GS[q]: l = 0.55 if e.get("dct") else 0.08; r += (tgt - r) * min(1, dt / (0.05 if e.get("dct") else 0.11))
            else: l = 1.0; r += (tgt - r) * min(1, dt / 0.04)
        elif ti < rev1:                                                             # full throttle (planes: smooth spool-up)
            x = (ti - rev0) / (rev1 - rev0); s_ = (1 - np.exp(-2.2 * x)) / (1 - np.exp(-2.2)); tgt = idle + (red - idle) * s_
            if steady: tgt = idle + (red * 0.97 - idle) * (0.5 - 0.5 * np.cos(np.pi * x))
            l = 1.0; f = True; r += (tgt - r) * min(1, dt / 0.08)
        elif ti < lim1:                                                             # held at full power
            l = 1.0; f = True; tgt = red * 0.97 * (1 + 0.003 * np.sin(ti * 1.7) + 0.002 * np.sin(ti * 5.3)); r += (tgt - r) * min(1, dt / 0.03)
        elif ti < koff:                                                             # lift off: overrun, ta-ta-ta
            tgt = idle * 1.1; l = 0.1; f = True; r += (tgt - r) * min(1, dt / 0.5)
        else:                                                                       # key off: coasts to a stop
            l = 0; f = False; r = max(0.0, r - dt * (r * 2.6 + 60)); crank[i] = r > 1
        rpm[i] = r; ld[i] = l; fire[i] = f
    pops += [round(lift + dd + delay, 3) for dd in (0.14, 0.33, 0.49, 0.68, 0.86)]
    th = np.zeros(N); a = 0.0
    for i in range(N):
        m = 1.0
        if crank[i]: m = 1 + 0.55 / np.sqrt(n) * np.cos(np.radians(a) * ev_rev)
        a += rpm[i] * 6 / IS * m; th[i] = a
    return dict(rpm=rpm, ld=ld, fire=fire, crank=crank, th=th, gear=gear, pops=sorted(p for p in pops if p < Lsec - 0.3), shifts=shift_t)


def events(key, R):
    """every firing (and every compression while cranking): sample-exact time of θ crossing each cylinder's angle, from the
    same 250 Hz θ the picture uses"""
    e = E[key]; C = e["cyc"]; F = sorted(e["fire"]); bank = e.get("bank") or [1] * len(F); order = np.argsort(e["fire"])
    th = R["th"][:: IS // FS]; tt = np.arange(len(th)) / FS; out = []
    for k in range(int(th[-1] // C) + 2):
        for j, fa in enumerate(F):
            target = k * C + fa
            if target <= 0.5 or target > th[-1]: continue
            q = np.searchsorted(th, target);
            if q == 0 or th[q] == th[q - 1]: continue
            tx = tt[q - 1] + (target - th[q - 1]) / (th[q] - th[q - 1]) / FS; ii = min(len(R["fire"]) - 1, int(tx * IS))
            out.append((tx, int(order[j]), bool(R["fire"][ii]), bool(R["crank"][ii]), R["ld"][ii], R["rpm"][ii]))
    return sorted(out), th


def tone(f_inst, harm=6, tilt=1.2):
    ph = np.cumsum(f_inst) / SR; return sum(np.sin(2 * np.pi * h * ph) / h ** tilt for h in range(1, harm + 1))


def render(key, R, Lsec, bank):
    e = E[key]; kind = KIND[key]; n = len(e["fire"]); red = e["red"]; NS = int(Lsec * SR); y = np.zeros(NS + SR)
    ev, th = events(key, R); bankof = e.get("bank") or [1] * n; gain_cyl = 1 + 0.12 * rng.standard_normal(n)
    pipe = {0: int(0.0011 * SR), 1: int(0.0017 * SR)}
    bass_ev = []; fire_s = []; fire_ev = []
    for (tx, cyl, fon, crk, l, r) in ev:
        s = int(tx * SR)
        if fon:
            gs, gh = bank["soft"][rng.integers(8)], bank["hard"][rng.integers(8)]; m = min(len(gs), len(gh)); g = gs[:m] * (1 - l) + gh[:m] * l
            a = (0.35 + 0.65 * l) * gain_cyl[cyl] * (0.85 + 0.3 * rng.random())
            if key == "rotary" and l < 0.5: a *= 0.45 + 1.1 * rng.random()          # the rotary's lumpy 'brap-brap' idle (port overlap)
            d = pipe[bankof[cyl % len(bankof)] & 1]; g = g.copy(); g[d:] += 0.45 * g[:-d]
        elif crk:                                                                   # compression chuff, no combustion
            g = bank["soft"][rng.integers(8)] * np.exp(-np.arange(len(bank["soft"][0])) / (0.012 * SR)); a = 0.12
        else: continue
        y[s:s + len(g)] += a * g
        if fon: fire_s.append(s); fire_ev.append((s, a, r))
        if fon and BASS: bass_ev.append((s, a, r))
    if bass_ev:                                                                 # owner test: a bass thump under every piston bang
        rms0 = np.sqrt(np.mean(y[:NS] ** 2)) + 1e-12; bt = np.zeros_like(y)
        for (s0, a0, r0) in bass_ev:
            iv = 60 / max(r0, 60) * (e["cyc"] / 360) / n; tau = float(np.clip(0.45 * iv, 0.006, 0.06)); Lb = int(min(0.25, 6 * tau) * SR); tb = np.arange(Lb) / SR
            g = np.sin(2 * np.pi * np.cumsum(52 + 48 * np.exp(-tb / 0.012)) / SR) * np.exp(-tb / tau) * np.minimum(1, tb / 0.0015)
            bt[s0:s0 + Lb] += a0 * g[:len(bt) - s0]
        bt *= rms0 / (np.sqrt(np.mean(bt[:NS] ** 2)) + 1e-12) * BASS; y += bt
    t = np.arange(NS) / SR; rpm = np.interp(t, np.arange(len(R["rpm"])) / IS, R["rpm"]); ld = np.interp(t, np.arange(len(R["ld"])) / IS, R["ld"])
    crank = np.interp(t, np.arange(len(R["crank"])) / IS, (R["crank"] & (np.arange(len(R["crank"])) / IS < 6)).astype(float))
    lvl = np.sqrt(np.mean(y[:NS] ** 2) + 1e-12)
    # starter: electric motor whine (≈ 13× crank speed through the ring gear) / aircraft inertia starter / pull cord
    if kind == "cord":
        zip_ = signal.sosfilt(signal.butter(2, [900, 3800], "bandpass", fs=SR, output="sos"), rng.standard_normal(NS)) * crank * 0.5
        y[:NS] += zip_ * lvl
    elif kind == "kick":
        c0 = np.argmax(crank > 0); kk = np.zeros(NS); kk[c0:c0 + int(0.05 * SR)] = 1
        rat = signal.sosfilt(signal.butter(2, [1500, 5000], "bandpass", fs=SR, output="sos"), rng.standard_normal(NS)) * (np.sin(2 * np.pi * 38 * t) > 0.6) * np.roll(kk, -int(0.25 * SR))
        thud = signal.sosfilt(signal.butter(2, [70, 400], "bandpass", fs=SR, output="sos"), rng.standard_normal(NS)) * kk
        y[:NS] += (rat * 0.25 + thud * 0.8) * lvl
    else:
        f_st = np.maximum(1, rpm * crank) / 60 * 13 * 4 + 1
        grind = signal.sosfilt(signal.butter(2, [400, 2500], "bandpass", fs=SR, output="sos"), rng.standard_normal(NS))
        st = (tone(f_st, 8, 1.0) * 0.07 + grind * 0.18) * crank
        if kind == "plane" and key != "rotax":   # inertia starter (the Rotax has an electric starter): flywheel winds up for ~1.2 s before it engages (the famous rising whine)
            c0 = np.argmax(crank > 0) / SR; w0 = max(0.0, c0 - 1.3); wind = ((t >= w0) & (t < c0)).astype(float)
            f_w = 180 + 900 * np.clip((t - w0) / 1.3, 0, 1); st += tone(f_w, 5, 1.3) * wind * 0.18 * np.clip((t - w0) / 0.3, 0, 1)
        y[:NS] += st * lvl
    if kind == "plane":       # propeller: blade-pass buzz + wash
        gear, blades = PROP[key]; fb = rpm / 60 * gear * blades; amp = np.clip(rpm / red, 0, 1) ** 2
        wash = signal.sosfilt(signal.butter(2, 380, "lowpass", fs=SR, output="sos"), rng.standard_normal(NS))
        y[:NS] += (tone(np.maximum(fb, 0.1), 6, 1.4) * 0.22 + wash * 0.6) * amp * lvl
    if kind == "heli":        # Robinson R22: 2-blade main rotor (~530 rpm at 2652 engine rpm) → 'whop'; 2-blade tail rotor → buzz
        fr = rpm / 60 * 0.2 * 2; ph = np.cumsum(fr) / SR; whop = np.maximum(0, np.cos(2 * np.pi * ph)) ** 8
        thump = signal.sosfilt(signal.butter(2, [60, 500], "bandpass", fs=SR, output="sos"), rng.standard_normal(NS)) * whop
        y[:NS] += (thump * 1.4 + tone(np.maximum(rpm / 60 * 1.3 * 2, 0.1), 5, 1.3) * 0.08) * np.clip(rpm / red, 0, 1) ** 2 * lvl
    if e["turbo"]:            # supercharger / turbo whine, rises with boost
        if key == "leopard": fw, am = 900 + 2600 * np.clip(rpm / red, 0, 1) ** 1.5, 0.045
        elif key == "gtr": fw, am = 1800 + 4500 * np.clip(rpm / red, 0, 1) ** 1.5, 0.05
        else: fw, am = 1800 + 3200 * np.clip(rpm / red, 0, 1) ** 1.5, 0.035
        boost = signal.lfilter([0.0005], [1, -0.9995], ld * np.clip(rpm / red, 0, 1))
        y[:NS] += np.sin(2 * np.pi * np.cumsum(fw) / SR) * boost / (boost.max() + 1e-9) * am * lvl * 4
    # exhaust pops on the overrun: one bang with a long tail, much louder (unburnt fuel lighting in the hot pipe)
    for p in R["pops"]:
        s = int(p * SR); g = bank["hard"][rng.integers(8)]; tail = np.exp(-np.arange(len(g)) / (0.09 * SR)); g2 = np.concatenate([g, np.zeros(int(0.15 * SR))])
        g2[:len(g)] *= 1; y[s:s + len(g)] += g * (0.8 + 0.4 * rng.random()) * lvl / (np.sqrt(np.mean(g ** 2)) + 1e-9) * 0.75
    y = y[:NS]
    # crisper top on every engine (owner: "too compact"): +3 dB shelf above ~1.8 kHz
    V = VOICE[key]; y = y + V["top"] * signal.sosfilt(signal.butter(2, 1800, "highpass", fs=SR, output="sos"), y)
    pf, pg = V["pipe"]; y = y + pg * signal.sosfilt(signal.butter(2, [pf / 1.25, pf * 1.25], "bandpass", fs=SR, output="sos"), y)   # its own pipe resonance
    wlo, whi, wl = V["wind"]
    if wl > 0:   # its own air: breathes with every bang (envelope) and grows with rpm
        lv0 = np.sqrt(np.mean(y ** 2)) + 1e-12; env = np.convolve(np.abs(y), np.ones(int(0.006 * SR)) / int(0.006 * SR), "same"); env /= env.max() + 1e-9
        air = signal.sosfilt(signal.butter(2, [wlo, whi], "bandpass", fs=SR, output="sos"), rng.standard_normal(NS)) * (0.25 + 0.75 * np.clip(rpm / red, 0, 1)) * (0.55 + 0.45 * env)
        y = y + air * lv0 / (np.sqrt(np.mean(air ** 2)) + 1e-12) * wl
    if TRAINFX and kind == "loco":                                              # owner: train sound + slight wind on both trains
        lvl2 = np.sqrt(np.mean(y[:NS] ** 2)) + 1e-12; v = np.clip(rpm / red, 0, 1); fx = np.zeros(NS)
        Lc = int(0.05 * SR); tc = np.arange(Lc) / SR
        def clk(): return (signal.sosfilt(signal.butter(2, [900, 4200], "bandpass", fs=SR, output="sos"), rng.standard_normal(Lc)) * np.exp(-tc / 0.006)
                           + np.sin(2 * np.pi * 95 * tc) * np.exp(-tc / 0.02) * 0.8)
        fs_ = np.array([f for f in fire_s if f < NS], int); acc = 0.0; last = None; pend = None   # every clack lands ON a piston bang (owner: in sync)
        for f in fs_:
            vf = v[f]
            if pend is not None and f >= pend:                                   # second axle of the bogie: the first bang ≥ 0.1 s later
                fx[f:f + Lc] += clk()[:max(0, min(Lc, NS - f))] * (0.6 + 0.4 * vf) * 0.85; pend = None
            if vf > 0.35 and last is not None: acc += (f - last) / SR * vf * 2.2
            last = f
            if acc >= 1:
                acc -= 1; fx[f:f + Lc] += clk()[:max(0, min(Lc, NS - f))] * (0.6 + 0.4 * vf); pend = f + int(0.1 / max(vf, 0.4) * SR)
        fx *= lvl2 / (np.sqrt(np.mean(fx ** 2)) + 1e-12) * 0.35
        gust = 0.75 + 0.25 * np.sin(2 * np.pi * 0.23 * t) * np.sin(2 * np.pi * 0.071 * t + 1)
        bang = np.zeros(NS); bang[fs_] = 1; bang = signal.lfilter([1.0], [1, -np.exp(-1 / (0.03 * SR))], bang); bang /= bang.max() + 1e-9   # each bang pushes a puff of air
        wind = signal.sosfilt(signal.butter(2, [180, 1600], "bandpass", fs=SR, output="sos"), rng.standard_normal(NS)) * gust * (0.15 + 0.85 * v ** 1.5) * (0.7 + 0.3 * np.minimum(1, bang * 1.5))
        wind *= lvl2 / (np.sqrt(np.mean(wind ** 2)) + 1e-12) * 0.22
        y[:NS] += (fx + wind) * TRAINFX
    if BOOST:                                                                   # owner: "bass-boosted piston, same pitch" — the bang's own low end lifted
        ba, bf = VOICE[key]["bass"]; lo = signal.sosfilt(signal.butter(2, bf, "lowpass", fs=SR, output="sos"), y); lv = np.sqrt(np.mean(lo ** 2)) + 1e-12
        y = y + BOOST * ba * (0.45 * lo + 0.5 * np.tanh(lo / lv * 0.7) * lv)   # each engine's own bass shelf (linear + a little saturation for punch)
    if METAL and fire_ev:                                                       # owner: slight metal ring — one strike per piston bang, exactly on the bang
        tr = 2.0 if kind == "loco" else 1.0; lv = np.sqrt(np.mean(y ** 2)) + 1e-12; ring = np.zeros_like(y)
        modes = ((347, 1.0), (781, 0.8), (1297, 0.6), (2113, 0.4), (3170, 0.25)); jit = [fm * (0.97 + 0.06 * rng.random()) for fm, _ in modes]
        cache = {}
        for (s0, a0, r0) in fire_ev:
            iv = 60 / max(r0, 60) * (e["cyc"] / 360) / n; tau = round(float(np.clip(0.5 * iv, 0.0015, 0.045)), 4)   # each ting dies before the next bang
            if tau not in cache:
                Lm = int(5 * tau * SR) + 1; tm = np.arange(Lm) / SR
                cache[tau] = sum(np.sin(2 * np.pi * f * tm) * gm * np.exp(-tm / (tau * (1.2 - 0.15 * k))) for k, (f, (_, gm)) in enumerate(zip(jit, modes))) * np.minimum(1, tm / 0.0004)
            g = cache[tau]; m = min(len(g), len(ring) - s0); ring[s0:s0 + m] += g[:m] * a0
        y = y + ring * (lv / (np.sqrt(np.mean(ring ** 2)) + 1e-12)) * 0.16 * METAL * tr
    if key in BIG: y = bulk(y, BIG[key], rpm); y[:NS] += dom(R, e, NS, BIG[key]) * np.sqrt(np.mean(y[:NS] ** 2))
    return y, th


def dom(R, e, NS, k):
    """huge engines (owner v9c): a deep 'dom' once per engine cycle — the heavy flywheel/frame boom under the bangs.
    Dropping sine 78→46 Hz, 0.11 s decay, louder under load; dom-dom-dom at idle, a pulsing boom at full power."""
    cyc = e["cyc"]; th = R["th"]; fi = R["fire"]; ld = R["ld"]; out = np.zeros(NS + SR)
    n = int(0.42 * SR); t = np.arange(n) / SR; f = 46 + 32 * np.exp(-t / 0.035)
    g = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.11) * np.minimum(1, t / 0.003)
    g += signal.sosfilt(signal.butter(2, 260, "lowpass", fs=SR, output="sos"), rng.standard_normal(n)) * np.exp(-t / 0.02) * 0.5
    cnt = np.floor(th / cyc); hit = np.where((np.diff(cnt) > 0) & fi[1:])[0] + 1
    for i in hit:
        s0 = int(i / IS * SR)
        if s0 < NS: out[s0:s0 + n] += g[:len(out) - s0] * (0.45 + 0.55 * ld[i]) * (0.9 + 0.2 * rng.random())
    out = out[:NS]; rms = np.sqrt(np.mean(out ** 2)) + 1e-9
    return out / rms * 0.42 * k * float(os.environ.get("DOMK", 1))


def bulk(y, k, rpm):
    """big engines sound big: (1) body — the low end saturated so the mounts/frame 'speak', (2) a short metal hall (early
    reflections + a 0.8 s tail) = a heavy machine in a big space, (3) a sheet-metal shake that follows each bang's envelope"""
    lvl = np.sqrt(np.mean(y ** 2)) + 1e-9
    lo = signal.sosfilt(signal.butter(2, 140, "lowpass", fs=SR, output="sos"), y); body = np.tanh(lo / lvl * 0.9) * lvl
    n = int(0.9 * SR); t = np.arange(n) / SR; ir = rng.standard_normal(n) * np.exp(-t / 0.13) * 0.12; ir[0] = 0
    for d, gn in ((0.019, 0.5), (0.031, 0.38), (0.047, 0.3), (0.066, 0.22), (0.089, 0.16)): ir[int(d * SR)] += gn
    ir = signal.sosfilt(signal.butter(2, 3200, "lowpass", fs=SR, output="sos"), ir)
    hall = signal.fftconvolve(y, ir)[:len(y)]; hall *= lvl / (np.sqrt(np.mean(hall ** 2)) + 1e-9)
    env = np.convolve(np.abs(y), np.ones(int(0.004 * SR)) / int(0.004 * SR), "same")
    rattle = signal.sosfilt(signal.butter(2, [280, 1400], "bandpass", fs=SR, output="sos"), rng.standard_normal(len(y))) * env
    rattle *= lvl / (np.sqrt(np.mean(rattle ** 2)) + 1e-9)
    return y + k * (0.55 * body + 0.28 * hall)   # owner 2026-12-05: no metal rattle


def music(dur, revs):
    """the SAME background track as the posted Engine Lab film (owner v9e): media/engine-lab-film/source/engine_sfx.py music() —
    original racing track, 128 BPM, A minor (A F C G): kick + snare + hats, off-beat saw bass, 16th arp, pad, a noise riser into
    each pull; quieter under the title, ducked while an engine pulls (revs = [(start, end)])"""
    def filt(x, lo=None, hi=None, order=4):
        X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
        if hi: X /= 1 + (f / hi) ** order
        if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** order
        return np.fft.irfft(X, len(x))
    r2 = np.random.default_rng(11); n = int(dur * SR); t = np.arange(n) / SR; o = np.zeros(n); beat = 60 / 128; T0 = revs[0][0] - 3.0 if revs else 2.6
    def kick(): L = int(0.35 * SR); tt = np.arange(L) / SR; f = 50 + 120 * np.exp(-tt * 30); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 7)
    def snare(): L = int(0.25 * SR); tt = np.arange(L) / SR; return filt(r2.standard_normal(L), 1500, 9000) * np.exp(-tt * 18) * 0.6 + np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 25) * 0.4
    def hat(): L = int(0.06 * SR); tt = np.arange(L) / SR; return filt(r2.standard_normal(L), 7000, 15000) * np.exp(-tt * 60) * 0.25
    K, Sn, Ht = kick(), snare(), hat(); prog_ = [57, 53, 48, 55]
    def put(sig, at, g):
        i = int(at * SR); m = min(len(sig), n - i)
        if m > 0 and i >= 0: o[i:i + m] += sig[:m] * g
    nb = int(dur / beat)
    for b in range(nb):
        tb = b * beat; root = prog_[(b // 4) % 4]; inten = 0.4 if tb < T0 + 0.5 else 1.0
        put(K, tb, 0.9 * inten)
        if b % 4 in (1, 3): put(Sn, tb, 0.55 * inten)
        for q in (0, 0.5): put(Ht, tb + q * beat, 0.5 * inten)
        L = int(beat * 0.45 * SR); tt = np.arange(L) / SR; f = 440 * 2 ** ((root - 12 - 69) / 12); saw = 2 * ((f * tt) % 1) - 1
        put(filt(saw, None, 900) * np.exp(-tt * 6), tb + 0.5 * beat, 0.32 * inten)
        for q, iv in enumerate([0, 7, 12, 7]):
            L = int(beat * 0.22 * SR); tt = np.arange(L) / SR; f = 440 * 2 ** ((root + iv + 12 - 69) / 12)
            put((np.sign(np.sin(2 * np.pi * f * tt)) * 0.5 + np.sin(2 * np.pi * f * 2 * tt) * 0.3) * np.exp(-tt * 14), tb + q * beat / 4, 0.05 * inten)
    for bar in range(nb // 4 + 1):
        root = prog_[bar % 4]; tb = bar * 4 * beat; L = int(4 * beat * SR); tt = np.arange(L) / SR
        ch = sum(np.sin(2 * np.pi * 440 * 2 ** ((root + iv - 69) / 12) * tt + iv) for iv in (0, 3 if root in (57,) else 4, 7, 12))
        put(filt(ch, None, 2500) * np.minimum(1, tt / 0.6) * np.minimum(1, (4 * beat - tt) / 0.6) * 0.035, tb, 1)
    for a, _ in revs:                                                             # riser into each pull
        L = int(1.5 * SR); tt = np.arange(L) / SR; put(filt(r2.standard_normal(L), 400, 9000) * (tt / 1.5) ** 2 * 0.12, a - 1.5, 1)
    o = filt(o, 70, None, 2); duck = np.ones(n)
    for a, b in revs: duck -= 0.6 * np.clip(np.minimum((t - a) / 0.3, (b - t) / 0.4), 0, 1)
    o *= duck; return o / (np.sqrt(np.mean(o ** 2)) + 1e-9)


def lufs(x):
    import subprocess, tempfile, wave, re
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        with wave.open(f.name, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
        o = subprocess.run(["ffmpeg", "-hide_banner", "-i", f.name, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[0-9.]+) LUFS", o)[-1])


def loud(x, target):
    """louder engines (owner): soft-clip limiter, drive raised until the film measures target LUFS (peaks stay < -0.6 dBFS)"""
    x = x / (np.abs(x).max() + 1e-9); drive = 2.0
    for _ in range(6):
        y = np.tanh(x * drive) / np.tanh(drive) * 0.93; L = lufs(y); print(f"  drive {drive:.2f} → {L:.1f} LUFS", flush=True)
        if abs(L - target) < 0.4: break
        drive *= 10 ** ((target - L) / 20)
    return y


def main():
    keys = ORDER; sync = {"FS": FS, "FIN": FIN, "segs": []}; t0 = 0.0; parts = []
    banks = {}
    for k in keys:
        banks[k] = grain_bank(k)
        pre = 2.6 if k == keys[0] else 0.0; Lk = L + pre                              # engine 1 stands still under the title, then starts
        R = run(k, Lk, delay=pre); y, th = render(k, R, Lk, banks[k]); y = y / (np.sqrt(np.mean(y[int((2.5 + pre) * SR):int((T_LIM + pre) * SR)] ** 2)) + 1e-9) * 0.1
        sfx = shift_fx(SHIFT.get(k))
        if sfx is not None:
            for sh in R["shifts"]:
                i0 = int(sh * SR); y[i0:i0 + len(sfx)] += sfx[:max(0, len(y) - i0)] * 0.1   # 0.1 = the section's RMS level
        parts.append((t0, y))
        d = lambda a: [round(float(v), 1) for v in a]
        fr = R["fire"]; iv = []; on = None
        for i, f in enumerate(fr):
            if f and on is None: on = i / IS
            if not f and on is not None: iv.append([round(on, 4), round(i / IS, 4)]); on = None
        if on is not None: iv.append([round(on, 4), round(len(fr) / IS, 4)])
        sync["segs"].append({"key": k, "start": round(t0, 4), "len": Lk, "th": d(th), "rpm": d(R["rpm"][:: IS // 50]), "load": [round(float(v), 2) for v in R["ld"][:: IS // 50]], "gear": [int(v) for v in R["gear"][:: IS // 50]],
                             "fire": iv, "pops": R["pops"]})
        print(f"{k:9s} max rpm {R['rpm'].max():6.0f}  first fire {iv[0][0]:.2f}s  pops {R['pops'][:3]}", flush=True)
        t0 += Lk
    TF = t0; sync["TF"] = round(TF, 4); dur = TF + FIN
    out = np.zeros(int((dur + 2.6) * SR))
    for s, y in parts: a = int(s * SR); out[a:a + len(y)] += y
    sync["finale"] = {}
    for j, k in enumerate(keys):
        dl = 0.05 * j; R = run(k, FIN, finale=True, delay=dl); y, th = render(k, R, FIN, banks[k]); y = y / (np.sqrt(np.mean(y[int(0.8 * SR):int(4 * SR)] ** 2)) + 1e-9) * 0.045
        a = int(TF * SR); out[a:a + len(y)] += y
        fr = R["fire"]; iv = []; on = None
        for i, f in enumerate(fr):
            if f and on is None: on = i / IS
            if not f and on is not None: iv.append([round(on, 4), round(i / IS, 4)]); on = None
        if on is not None: iv.append([round(on, 4), round(len(fr) / IS, 4)])
        sync["finale"][k] = {"th": [round(float(v), 1) for v in th], "rpm": [round(float(v), 1) for v in R["rpm"][:: IS // 50]], "fire": iv, "pops": R["pops"]}
    revs = [(s["start"] + (2.6 if j == 0 else 0) + T_REV, s["start"] + (2.6 if j == 0 else 0) + T_LIM + 0.6) for j, s in enumerate(sync["segs"])]
    mus = music(len(out) / SR, revs); fade = np.clip(np.minimum(np.arange(len(out)) / SR / 1.5, (len(out) / SR - np.arange(len(out)) / SR) / 2.0), 0, 1)
    out += mus * 0.016 * fade                                                     # the posted film's track, ≈ −16 dB RMS under the engines
    out = loud(out, -13.0)
    import wave
    with wave.open(os.path.join(OUT, "score.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
    json.dump(sync, open(os.path.join(OUT, "sync.json"), "w"), separators=(",", ":"))
    lj = json.load(open(os.path.join(OUT, "vo/lines.json"))); lj["duration"] = round(dur + 2.4, 2); [l.update(at=round(dur - 0.3, 2)) for l in lj["lines"] if l["key"] == "end"]; json.dump(lj, open(os.path.join(OUT, "vo/lines.json"), "w"), indent=1)
    print(f"score.wav {dur + 2.6:.1f}s  (sections end at {TF:.1f}s)")


if __name__ == "__main__":
    main()
