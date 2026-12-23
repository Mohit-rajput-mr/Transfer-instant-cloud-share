# Sound design + music for the Telebuck film, synthesized here (no samples), timed from the voice (vo/lines.json,
# vo/words.json) the same way shots.py times the picture. A line re-voiced later keeps the effects where the picture has them
# (vo/lock_*.json, written by kit/revoice.py). Works for both cuts: a line the short leaves out simply has no sound.
# Writes extra.wav (effects) and music.wav (a quiet mystery that turns into a warm drive), 48 kHz stereo, for kit/synth.py.
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
LK = lambda n: f"vo/lock_{n}.json" if os.path.exists(f"vo/lock_{n}.json") else f"vo/{n}.json"
d_ = json.load(open(LK("lines"))); LN = {l["key"]: (l["at"], l["dur"]) for l in d_["lines"]}
T = {k: v[0] for k, v in LN.items()}; E = {k: v[0] + v[1] for k, v in LN.items()}
WD = json.load(open(LK("words"))) if os.path.exists("vo/words.json") else {}
MISS = []; DIGITS = {}
def W(k, word, n=0):
    if k not in T: return None
    hits = [w for w in WD.get(k, []) if w[0].lower().strip(",.?!:;").startswith((word.lower(), *DIGITS.get(word, ())))]
    if len(hits) > n: return T[k] + hits[n][1]
    MISS.append((k, word)); return None
def WS(k, words):
    """Every time one of `words` is said in line k (in order)."""
    if k not in T: return []
    return [T[k] + w[1] for w in WD.get(k, []) if w[0].lower().strip(",.?!:;") in words]
dur = d_["duration"] + 0.6; N = int(dur * SR) + SR
out = np.zeros((2, N)); rng = np.random.default_rng(63)
bp = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x)
norm = lambda a: a / (np.abs(a).max() + 1e-9)
def put(sig, t0, g=1.0, pan=0.0, buf=None):
    if t0 is None: return
    b = out if buf is None else buf
    i = int(round(t0 * SR))
    if i < 0: sig = sig[-i:]; i = 0
    if i >= N or g <= 0: return
    s = sig[: N - i] * g
    b[0, i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan)) * 1.41; b[1, i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan)) * 1.41
def env(n, a, r): e = np.ones(n); ka = max(1, int(a * n)); kr = max(1, int(r * n)); e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 2; return e
def dec(d, k): return np.exp(-np.arange(int(d * SR)) / SR * k)
noise = lambda d, lo, hi: norm(bp(rng.standard_normal(int(d * SR)), lo, hi))
tone = lambda f, d: np.sin(2 * np.pi * f * np.arange(int(d * SR)) / SR)
sweep = lambda f0, f1, d: np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f1, int(d * SR))) / SR)
tt = np.arange(N) / SR
def win(a, b, fade=0.3):
    w = np.zeros(N)
    if a is None or b is None: return w
    w[max(0, int(a * SR)):min(N, int(b * SR))] = 1
    return np.clip(lpf(w, 1 / fade), 0, 1)
def bed(lo, hi, g, mask):
    x = norm(bp(rng.standard_normal(N), lo, hi)) * mask * g
    put(x, 0, 1.0, -0.15); put(np.roll(x, 7000), 0, 1.0, 0.15)
def hum(fs, g, mask, pan=0.0):
    s = sum(a * np.sin(2 * np.pi * f * tt) for f, a in fs); put(s * mask * g, 0, 1.0, pan)
def whoosh(t0, d=1.0, g=0.12): put(noise(d, 200, 5000) * np.linspace(0, 1, int(d * SR)) ** 2 * env(int(d * SR), 0.05, 0.2), t0 - d * 0.8, g)
def blip(f, t0, g, pan=0.0, d=0.06): put(tone(f, d) * dec(d, 60), t0, g, pan)
def click(t0, g=0.12, pan=0.0): put(noise(0.025, 1500, 9000) * dec(0.025, 160) + 0.5 * tone(140, 0.025) * dec(0.025, 120), t0, g, pan)
def ding(t0, g=0.05): put(sum(tone(f, 1.4) * dec(1.4, 3 + i) for i, f in enumerate((1046.5, 1568, 2093))), t0, g)
def chord(t0, fs, d, g): put(sum(tone(f, d) for f in fs) * env(int(d * SR), 0.3, 0.5), t0, g)
def ping(f, t0, g, pan=0.0, d=0.5): put((tone(f, d) + 0.3 * tone(f * 2.01, d)) * dec(d, 9), t0, g, pan)
def tap(t0, g=0.05): put(noise(0.012, 2500, 9000) * dec(0.012, 300) + 0.4 * tone(900, 0.012) * dec(0.012, 250), t0, g)


def at(k, word, n=0, off=0.0):
    t = W(k, word, n); return None if t is None else t + off
def sfx(f, t0, *a, **k):
    if t0 is not None: f(t0, *a, **k)
def thud(t0, g=0.3): put(lpf(noise(1.2, 30, 400), 180) * dec(1.2, 3.5) + tone(52, 1.2) * dec(1.2, 3.0), t0, g)
def pop(t0, g=0.05, pan=0.0, f=520): put(sweep(f, f * 1.9, 0.09) * dec(0.09, 22) + 0.5 * noise(0.09, 1500, 7000) * dec(0.09, 90), t0, g, pan)
def horn(t0, g, pan, f=392.0, d=0.45):   # a far car horn: two reeds, softened by distance
    n = int(d * SR); s = sum(np.sign(tone(f * r, d)) * 0.5 for r in (1.0, 1.26)); put(lpf(s, 1100) * env(n, 0.08, 0.25), t0, g, pan)
def passby(t0, d, g, p0=-0.8, p1=0.8):   # a car going past: tyre hiss that swells and crosses the picture
    n = int(d * SR); x = np.linspace(-1, 1, n); s = (lpf(noise(d, 60, 5000), 2200) + 0.6 * lpf(noise(d, 40, 300), 200)) * np.exp(-(x / 0.33) ** 2); p = p0 + (p1 - p0) * (x + 1) / 2; i = int(t0 * SR)
    if i < 0 or i >= N: return
    m = min(n, N - i); out[0, i:i + m] += (s * np.sqrt(0.5 * (1 - p)) * g)[:m]; out[1, i:i + m] += (s * np.sqrt(0.5 * (1 + p)) * g)[:m]

def paper(t0, g=0.05, pan=0.0, d=0.28): put(noise(d, 1800, 9000) * env(int(d * SR), 0.2, 0.6) * (0.6 + 0.4 * np.sin(2 * np.pi * 34 * np.arange(int(d * SR)) / SR)), t0, g, pan)
def key(t0, g=0.05, pan=0.0): put(noise(0.02, 1200, 7000) * dec(0.02, 190) + 0.5 * tone(210, 0.02) * dec(0.02, 160), t0, g, pan)
def buzz(t0, d=0.7, g=0.06): put(np.sign(tone(148, d)) * 0.35 * env(int(d * SR), 0.03, 0.08) + 0.4 * tone(74, d) * env(int(d * SR), 0.03, 0.08), t0, g)
def clang(t0, g=0.05, pan=0.0, f=410): put(sum(a * tone(f * r, 1.6) * dec(1.6, 3.2 + 1.4 * r) for r, a in ((1, 1), (2.76, 0.6), (5.4, 0.35), (8.9, 0.2))), t0, g, pan)
def scribble(a, b, g=0.03, pan=0.1):
    for t0 in np.arange(a, b, 0.105): d = rng.uniform(0.06, 0.1); put(noise(d, 2500, 8000) * env(int(d * SR), 0.3, 0.4), t0 + rng.uniform(-0.015, 0.015), g * rng.uniform(0.6, 1), pan)
def rew(a, b, g=0.05):   # tape running backwards
    d = b - a
    if d <= 0.1: return
    n = int(d * SR); x = np.arange(n) / SR; f = 900 + 500 * np.sin(2 * np.pi * 7 * x) + 700 * x / d; put((np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + 0.8 * noise(d, 900, 6000) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 13 * x)))) * env(n, 0.06, 0.08), a, g); put(np.roll(noise(d, 80, 300), 0) * env(n, 0.1, 0.1), a, g)
def factory(a, b, g=0.03):
    m = win(a, b, 0.25); bed(50, 260, g, m); bed(400, 2600, g * 0.18, m); hum(((49, 0.5), (98, 0.3), (147, 0.14)), g * 0.35, m)
def welding(a, b, g=0.03, pan=0.4):
    m = win(a, b, 0.1); x = norm(bp(rng.standard_normal(N), 1500, 8000)) * m * (np.abs(lpf(rng.standard_normal(N), 25)) * 6).clip(0.1, 1.6) * g; put(x, 0, 1.0, pan)
def truck_in(a, b, g=0.09):
    n = int((b - a) * SR); x = np.arange(n) / SR; u = x / (b - a); f = 46 - 14 * u; s = sum(np.sin(2 * np.pi * np.cumsum(f) / SR * h) / h for h in (1, 2, 3, 4, 6)); put(lpf(s, 420) * env(n, 0.15, 0.1) * (0.5 + 0.5 * u), a, g); put(noise(0.8, 900, 8000) * dec(0.8, 5), b - 0.05, 0.09)   # the air brake
def crowd_yes(t0, g=0.03):
    for i in range(9): f = rng.uniform(170, 420); d = 0.9; n = int(d * SR); v = np.sin(2 * np.pi * np.cumsum(np.linspace(f, f * 1.25, n)) / SR); s = sum(np.sin(2 * np.pi * np.cumsum(np.linspace(f, f * 1.2, n)) / SR * h) * a for h, a in ((1, .5), (2, .6), (3, .7), (4, .4), (6, .2))); put(bp(s, 350, 2600) * env(n, 0.12, 0.6), t0 + rng.uniform(0, 0.18), g, rng.uniform(-0.7, 0.7))
L = lambda k: k in T
nxt = lambda k: min([v for v in T.values() if v > T[k] + 0.01] or [dur])
# ---- openings
if L("t_intro"):
    thud(0.0, 0.42); hum(((55, 0.6), (82.4, 0.3)), 0.012, win(0, T["q_you"], 0.6)); r = at("t_intro", "reason", 0, -0.15) or 5
    for i in range(5): c = 1.7 + i * (r - 1.7) / 5; whoosh(c, 0.4, 0.10); put(lpf(noise(0.25, 40, 600), 300) * dec(0.25, 14), c, 0.16)
    thud(r, 0.3)
    for t0 in np.arange(0.1, E["q_full"], 0.18):
        if not 1.7 < t0 < r: paper(t0, 0.020, rng.uniform(-0.7, 0.7), 0.22)
    sfx(thud, at("q_full", "left", 0, -0.05), 0.34); sfx(lambda t0: hum(((41.2, 0.7),), 0.02, win(t0, E["q_full"], 0.4)), at("q_full", "days"))
if L("q_rare"):
    for i in range(24): pop(T["q_rare"] + 0.035 * i, 0.018, rng.uniform(-0.7, 0.7), 420 + 12 * i)
    e = at("q_rare", "eight") or T["q_rare"] + 4.5
    for i in range(43): click(e - 0.9 + 0.026 * i, 0.05, rng.uniform(-0.7, 0.7))
    thud(e + 0.25, 0.3)
if L("q_you"): sfx(buzz, at("q_you", "chat", 0, -0.2), 0.35, 0.05); sfx(paper, at("q_you", "sticky", 0, -0.1), 0.06); [key((at("q_you", "file") or T["q_you"] + 6) + 0.1 * i, 0.06) for i in range(12)]
if L("m_hook"):
    thud(0.0, 0.42); s0, s1 = T["m_hook"], nxt("m_hook"); b = at("m_hook", "one", 0, -0.1) or s1 - 1.5
    for i in range(5): c = 0.6 + i * (b - 0.6) / 5; whoosh(c, 0.4, 0.10); put(lpf(noise(0.25, 40, 600), 300) * dec(0.25, 14), c, 0.16)
    thud(b, 0.32)
# ---- a soft whoosh under every change of chapter
for k in T:
    if k not in ("t_intro", "m_hook", "c_try", "m_guess", "m_half"): whoosh(T[k] - 0.04, 0.7, 0.05)
# ---- the case
if L("m_case"):
    f = at("m_case", "five") or T["m_case"] + 3; factory(T["m_case"], f - 0.1, 0.05); welding(T["m_case"], f - 0.1); clang(T["m_case"] + 1.1, 0.035, 0.5)
    for i in range(5): put(noise(0.08, 200, 2500) * dec(0.08, 60) + tone(120, 0.08) * dec(0.08, 50), f - 0.1 + 0.16 * i, 0.16, -0.5 + 0.25 * i)
    a = at("m_case", "we", 0, -0.1) or f + 1; factory(a, E["m_case"], 0.045); welding(a, E["m_case"])
if L("m_tue"):
    m = at("m_tue", "sends") or T["m_tue"] + 2; ding(m + 0.05, 0.10); buzz(m, 0.3, 0.05); o = at("m_tue", "24") or m + 1.2; put(sweep(300, 1200, 0.7) * env(int(0.7 * SR), 0.3, 0.4), o - 0.1, 0.03); ding(o + 0.4, 0.05)
if L("m_paper"): w = at("m_paper", "writes") or T["m_paper"] + 1; paper(w - 0.4, 0.05); scribble(w, E["m_paper"] + 0.1, 0.06)
if L("m_sheet"):
    w = at("m_sheet", "types") or T["m_sheet"] + 1
    for t0 in np.arange(w, (at("m_sheet", "one") or E["m_sheet"]) - 0.2, 0.085): key(t0 + rng.uniform(-0.02, 0.02), 0.085, rng.uniform(-0.2, 0.2))
if L("m_call"):
    y = (at("m_call", "it") or T["m_call"] + 2) - 1.0; put((tone(440, 0.35) + tone(480, 0.35)) * env(int(0.35 * SR), 0.05, 0.05), T["m_call"] + 0.05, 0.02); factory(y, nxt("m_call"), 0.10); welding(y, nxt("m_call"), 0.085); thud(y + 0.02, 0.16)
    for dt, f_, p_ in ((0.35, 330, -0.5), (0.95, 520, 0.6), (1.75, 270, -0.2), (2.4, 610, 0.4)): clang(y + dt, 0.085, p_, f_)
if L("m_board"): a = at("m_board", "wipes") or T["m_board"] + 1.2; b = at("m_board", "writes") or a + 1.4; factory(T["m_board"], nxt("m_board"), 0.03); [put(noise(0.2, 500, 3500) * env(int(0.2 * SR), 0.4, 0.4), t0, 0.05, 0.3 * (-1) ** i) for i, t0 in enumerate(np.arange(a, b - 0.1, 0.24))]; [put(noise(0.12, 1800, 5200) * env(int(0.12 * SR), 0.2, 0.4) + 0.12 * sweep(1500, 1900, 0.12) * env(int(0.12 * SR), 0.2, 0.4), t0, 0.05, 0.1) for t0 in np.arange(b + 0.1, E["m_board"], 0.17)]
for k in ("m_friday", "s_friday"):
    if L(k):
        b = (at(k, "beams", 0, -0.35) or E[k] - 0.9); truck_in(T[k] - 0.1, b - 0.1, 0.10)
        if k == "m_friday": thud(b, 0.42); hum(((41.2, 0.6), (43.6, 0.5)), 0.03, win(b, nxt(k), 0.2))
        else: thud(b, 0.25); chord(b, (261.6, 329.6, 392, 523.25), 1.8, 0.022); crowd_yes(b + 0.35, 0.05); [clang(b + 0.1 + 0.05 * i, 0.02, 0.2, 700 + 90 * i) for i in range(2)]
if L("m_cost"):
    a = at("m_cost", "a", 0) or T["m_cost"] + 1.5
    for i in range(4): buzz(T["m_cost"] + 0.05 + 0.55 * i, 0.4, 0.09) if T["m_cost"] + 0.05 + 0.55 * i < a - 0.2 else None
    e = at("m_cost", "and") or a + 2; m = win(a, e, 0.2); bed(200, 900, 0.03, m * (0.7 + 0.3 * np.sin(2 * np.pi * 0.4 * tt)))
    for t0 in np.arange(e + 0.1, E["m_cost"], 0.5): click(t0, 0.05)
if L("m_guess"):
    for i, w in enumerate(("chat", "paper", "spreadsheet", "phone", "whiteboard")): sfx(lambda t0, i=i: (thud(t0 - 0.08, 0.16), ping((220, 246.9, 261.6, 293.7, 329.6)[i], t0 - 0.08, 0.05)), at("m_guess", w))
    e, n = E["m_guess"], nxt("m_guess"); st = (n - e) / 3
    for i in range(3): t0 = e + 0.02 + i * st; ping(880, t0, 0.07, 0, 0.35); click(t0, 0.12); thud(t0, 0.1)
if L("m_rewind"):
    c = at("m_rewind", "the", 0, -0.12) or T["m_rewind"] + 1.4; c = (at("m_rewind", "chat") or c + 0.3) - 0.3; rew(T["m_rewind"], c, 0.05)
    a = at("m_rewind", "under", 0) or c + 2; [click(a - 0.6 + 0.045 * i, 0.03) for i in range(32)]
    a = at("m_rewind", "under", 1) or a + 4; put(lpf(noise(0.15, 100, 1800), 900) * dec(0.15, 30), a + 0.7, 0.12); sfx(lambda t0: (put(noise(0.09, 300, 3000) * dec(0.09, 45), t0 + 0.05, 0.16), hum(((55, 0.5),), 0.02, win(t0, E["m_rewind"], 0.3))), at("m_rewind", "went"))
if L("m_half"): b = at("m_half", "and") or T["m_half"] + 2; factory(T["m_half"], b, 0.09); welding(T["m_half"], b, 0.07); sfx(thud, at("m_half", "beams", 0, -0.05), 0.34)
if L("m_twist"):
    e = at("m_twist", "everybody") or T["m_twist"] + 2; [paper(e + 0.035 * i, 0.16, rng.uniform(-0.6, 0.6), 0.3) for i in range(6)]; thud(e, 0.22); sfx(lambda t0: hum(((55, 0.5), (82.4, 0.3)), 0.022, win(t0, E["m_twist"], 0.5)), at("m_twist", "nobody", 1))
if L("m_grow"):
    a = at("m_grow", "you") or T["m_grow"] + 1.5
    for i in range(60): paper(a + 0.1 * i, 0.022, rng.uniform(-0.6, 0.3), 0.18)
    for i, w in enumerate(("then", "then", "then")): sfx(lambda t0: pop(t0 + 0.25, 0.07), at("m_grow", w, i))
    sfx(lambda t0: (paper(t0 - 0.35, 0.10), thud(t0 - 0.05, 0.16)), at("m_grow", "don't"))
# ---- the good week
if L("s_same"):
    f = (at("s_same", "same", 1) or T["s_same"] + 1.6) - 0.15; o = at("s_same", "place") or E["s_same"] - 1.5; rew(T["s_same"], f, 0.05)
    n = int(max(0.5, o - f) * SR); x = np.linspace(0, 1, n); put(noise((n + 8) / SR, 300, 7000)[:n] * x ** 1.5 * (0.7 + 0.3 * np.sin(2 * np.pi * np.cumsum(2 + 9 * x) / SR)), f, 0.09); put(np.sin(2 * np.pi * np.cumsum(110 * 2 ** (2 * x)) / SR) * x ** 2, f, 0.035)
    [paper(t0, 0.04 * (0.4 + (t0 - f) / max(0.1, o - f)), rng.uniform(-0.8, 0.8)) for t0 in np.arange(f, o, 0.07)]; thud(o + 0.45, 0.42); chord(o + 0.45, (261.6, 392, 523.25, 659.25), 3.0, 0.024); ding(o + 0.5, 0.05)
if L("s_flow"):
    a = T["s_flow"]; [key(a + 0.1 + 0.11 * i, 0.06) for i in range(10)]; sfx(lambda t0: (click(t0 - 0.05, 0.12), ding(t0, 0.06)), at("s_flow", "once"))
    for w, f in (("sales", 523.25), ("stockroom", 659.25), ("shop", 784)): sfx(lambda t0, f=f: ping(f, t0, 0.05, 0, 0.7), at("s_flow", w))
    b = at("s_flow", "stockroom") or a + 4; factory(b - 0.2, nxt("s_flow"), 0.03); sfx(lambda t0: (click(t0 + 0.45, 0.16), ding(t0 + 0.5, 0.07)), at("s_flow", "marks"))
if L("s_alert"): sfx(lambda t0: (ping(660, t0, 0.05), ping(660, t0 + 0.18, 0.05)), at("s_alert", "low")); sfx(ding, at("s_alert", "tuesday"), 0.07); sfx(lambda t0: put(sweep(330, 160, 0.5) * env(int(0.5 * SR), 0.1, 0.4), t0, 0.05), at("s_alert", "not"))
if L("s_truck"):
    a, b = T["s_truck"], nxt("s_truck"); factory(a, b, 0.04); m = win(a, b - 0.3, 0.2); hum(((196, 0.3), (392, 0.2), (589, 0.12)), 0.018, m); [clang(t0, 0.02, 0.1, 900) for t0 in np.arange(a + 0.4, b - 0.6, 0.5)]; put(lpf(noise(0.9, 30, 500), 220) * dec(0.9, 5), b - 0.25, 0.35); clang(b - 0.22, 0.06, 0, 240)
if L("s_boss"): bed(100, 600, 0.008, win(T["s_boss"], E["s_boss"])); sfx(lambda t0: tap(t0 + 0.1, 0.10), at("s_boss", "checks"))
if L("p_demo"):
    a = at("p_demo", "we") or T["p_demo"] + 5; [key(t0, 0.07, rng.uniform(-0.2, 0.2)) for t0 in np.arange(a + 0.2, E["p_demo"] - 0.4, 0.12)]; click(E["p_demo"] - 0.1, 0.18); ding(E["p_demo"], 0.07)
if L("p_click"):
    for w in ("open", "move", "break"): sfx(lambda t0: click(t0 + 0.12, 0.17), at("p_click", w))
    sfx(lambda t0: (put(noise(0.4, 1500, 9000) * dec(0.4, 12), t0 + 0.28, 0.12), thud(t0 + 0.28, 0.2)), at("p_click", "break")); sfx(ding, at("p_click", "demo"), 0.05)
if L("p_who"):
    sfx(lambda t0: (thud(t0 - 0.05, 0.2), chord(t0, (261.6, 392, 523.25), 2.0, 0.018)), at("p_who", "telebuck")); [sfx(lambda t0: whoosh(t0 - 0.08, 0.35, 0.07), at("p_who", w)) for w in ("builds", "around", "your")]
    for i, w in enumerate(("shops", "clinics", "gyms", "hotels", "factories")): sfx(lambda t0, i=i: (whoosh(t0, 0.35, 0.09), pop(t0 - 0.02, 0.08, 0, 420 + 60 * i)), at("p_who", w))
if L("p_more"): [pop(T["p_more"] + 0.05 * i, 0.05, rng.uniform(-0.6, 0.6), 480 + 20 * i) for i in range(9)]; sfx(lambda t0: [pop(t0 + 0.1 * i, 0.07, 0, 520 + 60 * i) for i in range(3)], at("p_more", "phone")); sfx(lambda t0: [pop(t0 - 0.1 + x * (nxt("p_more") - t0 + 0.1) / 4.2, 0.08, p, f) for x, p, f in ((0.0, -0.2, 620), (1.0, 0.2, 740), (1.95, -0.2, 620), (2.85, 0.2, 830))], at("p_more", "and"))
if L("p_how"):
    a = T["p_how"]; [put((tone(440, 0.3) + tone(480, 0.3)) * env(int(0.3 * SR), 0.05, 0.05), a + 0.1 + 0.6 * i, 0.03) for i in range(2)]; sfx(lambda t0: (paper(t0, 0.10), thud(t0 + 0.05, 0.1)), at("p_how", "plan")); sfx(lambda t0: scribble(t0, t0 + 0.6, 0.05), at("p_how", "fixed")); sfx(lambda t0: [(pop(t0 + 0.32 * i, 0.09, 0, 520 + 70 * i)) for i in range(4)], at("p_how", "friday", 0, -0.1))
if L("p_own"): a = T["p_own"]; [paper(a - 0.2 + 0.05 * i, 0.045, rng.uniform(-0.8, 0.8)) for i in range(50)]; sfx(lambda t0: (thud(t0, 0.14), ding(t0 + 0.05, 0.05)), at("p_own", "yours"))
for k in [x for x in ("p_try", "c_try") if L(x)]:   # c_try: the "don't take our word for it" opening
    sfx(lambda t0: click(t0 + 0.1, 0.17), at(k, "open")); a = at(k, "type") or T[k] + 3; [key(a + 0.11 * i, 0.07) for i in range(9)]; l = at(k, "try") or a + 1.4; lo = at(k, "lose") or l + 0.6; whoosh(lo + 0.2, 1.0, 0.16); put(sweep(900, 200, 0.6) * env(int(0.6 * SR), 0.1, 0.4), l + 0.1, 0.05); thud(lo + 0.42, 0.3); ding(lo + 0.5, 0.09)
if L("a_end"): t0 = T["a_end"]; thud(t0 - 0.05, 0.34); chord(t0, (130.8, 196, 261.6, 392, 523.25), 5.0, 0.022); ding(t0 + 0.1, 0.05)

def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1)
    w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()

# ---- music, 104 bpm. The mystery: A minor, plucked strings on tiptoe over a low pulse. It stops dead for the three seconds of
# guessing, thins to a few piano notes for the answer, and from "ONE PLACE" on it is a warm C-major drive to the end.
M = np.zeros((2, N)); nt = lambda m: 440 * 2 ** ((m - 69) / 12); BT = 60 / 104; BAR = 4 * BT
MYS = [(45, 48, 52), (45, 48, 53), (41, 45, 50), (40, 44, 47)]; GLO = [(48, 52, 55), (43, 47, 50), (45, 48, 52), (41, 45, 48)]
def pad(f, d, g): n = int(d * SR); x = np.arange(n) / SR; s = sum(a * (np.sin(2 * np.pi * f * h * x * 1.0028) + np.sin(2 * np.pi * f * h * x * 0.9972)) for h, a in ((1, 1), (2, 0.35), (3, 0.14), (4, 0.06))); return s * env(n, 0.25, 0.3) * g
def bass(f, d=0.26): x = np.arange(int(d * SR)) / SR; return lpf(sum(np.sin(2 * np.pi * f * h * x) / h for h in (1, 2, 3, 4)), 420) * dec(d, 8)
def pizz(f): return (tone(f, 0.35) + 0.5 * tone(2 * f, 0.35) + 0.25 * tone(3 * f, 0.35) + 0.1 * tone(4 * f, 0.35)) * dec(0.35, 15) + 0.05 * noise(0.35, 500, 3000) * dec(0.35, 80)
def piano(f, d=2.4): return sum(a * tone(f * h * (1 + 0.0004 * h * h), d) * dec(d, 1.6 + 0.9 * h) for h, a in ((1, 1), (2, 0.45), (3, 0.22), (4, 0.12), (5, 0.06)))
kick = lpf(sweep(120, 42, 0.28) * dec(0.28, 13), 260); hat = noise(0.05, 6000, 14000) * dec(0.05, 90); clap = noise(0.16, 900, 5000) * dec(0.16, 26)
g0 = E["m_guess"] - 0.05; answer = T.get("m_rewind", T["m_twist"]); one = (at("s_same", "place") or E["s_same"] - 1.2) + 0.45; same = T["s_same"]; tw = T["m_twist"]; end = T["a_end"]
TUNE = (0, 2, 1, 2, 0, 1, 2, 1); LEAD = {0: 76, 3: 79, 6: 84}
t0, i = 0.0, 0
while t0 < g0:   # tiptoe
    c = MYS[i % 4]
    for m in c[:2]: put(pad(nt(m), min(BAR + 0.5, g0 - t0 + 0.05), 0.020), t0, 1.0, rng.uniform(-0.4, 0.4), M)
    for s in range(8):
        a = t0 + s * BT / 2
        if a > g0: break
        if s in (0, 3, 4, 7): put(pizz(nt(c[TUNE[s]] + 12 + (12 if s == 7 else 0))), a, 0.048, (-0.35, 0.35)[s % 2], M)
        if s in (0, 5): put(bass(nt(c[0] - 12), 0.4), a, 0.075, 0, M)
        put(hat, a, 0.010 if s % 2 else 0.004, 0.2, M)
        if s in (2, 6): put(lpf(clap, 2200), a, 0.010, -0.1, M)
        if s in (0, 4) and i % 4 > 0: put(kick, a, 0.05, 0, M)
    t0 += BAR; i += 1
t0, i = answer, 0
while t0 < same - 0.4:   # the answer: a few low notes
    c = MYS[(i + (2 if t0 >= tw - 0.2 else 0)) % 4]
    for m in c: put(pad(nt(m), BAR + 0.8, 0.018), t0, 1.0, rng.uniform(-0.4, 0.4), M)
    for s, q in ((0, 0), (3, 2), (5, 1)): put(piano(nt(c[q] + 24)), t0 + s * BT / 2, 0.042, -0.15, M)
    put(bass(nt(c[0] - 12), 0.8), t0, 0.06, 0, M); t0 += BAR; i += 1
t0, i = one, 0
while t0 < dur - 0.4:   # one place: the drive
    c = GLO[i % 4]; last = t0 >= end - BAR * 0.5
    for m in c + (c[0] + 12,): put(pad(nt(m), BAR + 0.7, 0.022), t0, 1.0, rng.uniform(-0.5, 0.5), M)
    if last and t0 > end + 0.2: t0 += BAR; i += 1; continue
    for s in range(8):
        a = t0 + s * BT / 2; put(bass(nt(c[0] - 12)), a, 0.066 if s % 2 == 0 else 0.042, 0, M); put(pizz(nt(c[TUNE[s]] + 24)), a, 0.026, (-0.3, 0.3)[s % 2], M); put(hat, a + BT / 4, 0.006, 0.25, M)
        if s in LEAD and i % 2 == 0: put(piano(nt(c[(s // 3) % 3] + 24), 1.6), a, 0.034, 0.15, M)
    for s in range(4): put(kick, t0 + s * BT, 0.095, 0, M)
    for s in (1, 3): put(clap, t0 + s * BT, 0.016, -0.1, M)
    t0 += BAR; i += 1
wr("extra.wav", out); wr("music.wav", M); print("extra.wav music.wav", round(N / SR, 1), "words not heard:", MISS)
