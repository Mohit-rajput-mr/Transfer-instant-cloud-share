# Sound for the pyramid film, synthesized here (no samples), timed from the voice (vo/lines.json, vo/words.json) like shots.py.
# Writes extra.wav (rooms, motors, stone, electronics) and music.wav (a quiet documentary score), 48 kHz stereo, for kit/synth.py.
# Rule of this film: restrained. Every effect belongs to something in the picture, and silence comes before each discovery.
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000
LK = lambda n: f"vo/lock_{n}.json" if os.path.exists(f"vo/lock_{n}.json") else f"vo/{n}.json"
d_ = json.load(open(LK("lines"))); LN = {l["key"]: (l["at"], l["dur"]) for l in d_["lines"]}; T = {k: v[0] for k, v in LN.items()}; E = {k: v[0] + v[1] for k, v in LN.items()}; WD = json.load(open(LK("words"))); KEYS = [l["key"] for l in d_["lines"]]
def W(k, w, n=0): h = [x for x in WD[k] if x[0].lower().strip(",.?!:;'\"").startswith(w.lower())]; return T[k] + h[n][1]
nx = lambda k: T[KEYS[KEYS.index(k) + 1]] if k != KEYS[-1] else E[k]
dur = d_["duration"] + 0.6; N = int(dur * SR) + SR; out = np.zeros((2, N)); wet = np.zeros((2, N)); rng = np.random.default_rng(41); tt = np.arange(N) / SR
bp = lambda x, lo, hi, o=2: sosfilt(butter(o, [lo, hi], "bandpass", fs=SR, output="sos"), x)
lpf = lambda x, fc: sosfilt(butter(2, fc, "lowpass", fs=SR, output="sos"), x); norm = lambda a: a / (np.abs(a).max() + 1e-9); n_ = lambda d: int(d * SR)
def dec(d, k): return np.exp(-np.arange(n_(d)) / SR * k)
def env(n, a, r): e = np.ones(n); ka = max(1, int(a * n)); kr = max(1, int(r * n)); e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 2; return e
noise = lambda d, lo, hi: norm(bp(rng.standard_normal(n_(d) + 64), lo, hi)[:n_(d)]); tone = lambda f, d: np.sin(2 * np.pi * f * np.arange(n_(d)) / SR)
def put(sig, t0, g=1.0, pan=0.0, buf=None, room=0.0):
    """room = how much of it goes through the stone passage's echo."""
    i = int(round(t0 * SR)); sig = sig[-i:] if i < 0 else sig; i = max(0, i)
    if i >= N or g <= 0: return
    s = sig[: N - i] * g
    for b, k in ((out if buf is None else buf, 1.0), (wet, room)):
        if k: b[0, i:i + len(s)] += k * s * np.sqrt(0.5 * (1 - pan)) * 1.41; b[1, i:i + len(s)] += k * s * np.sqrt(0.5 * (1 + pan)) * 1.41
def win(a, b, fade=0.35): w = np.clip(np.minimum((tt - a) / fade, (b - tt) / fade) + 0.5, 0, 1); return w * w * (3 - 2 * w)
def cutm(m): i = np.flatnonzero(m > 0); return slice(i[0], i[-1] + 1) if len(i) else slice(0, 1)      # only the stretch that sounds is computed
def bed(lo, hi, g, m, wob=0.0):
    q = cutm(m); x = bp(rng.standard_normal(q.stop - q.start), lo, hi); x *= m[q] * g / (3.9 * x.std() + 1e-9)
    if wob: x *= 1 + wob * np.interp(tt[q], np.arange(0, dur + 3, 0.9), rng.uniform(-1, 1, len(np.arange(0, dur + 3, 0.9))))
    out[0, q] += x; out[1, q] += np.roll(x, 9100) * np.minimum(1, m[q] * 4)
def hum(fs, g, m): q = cutm(m); out[:, q] += sum(a * np.sin(2 * np.pi * f * tt[q] + p) for p, (f, a) in enumerate(fs)) * m[q] * g
# ---------------------------------------------------------------- the places
def shaft(a, b, g=1.0): m = win(a, b); bed(45, 190, 0.030 * g, m, 0.25); bed(300, 900, 0.0035 * g, m, 0.4); hum(((61, 0.6), (92, 0.25)), 0.0045 * g, m)      # the dead air of a stone tube
def chamber(a, b, g=1.0): m = win(a, b); bed(60, 320, 0.022 * g, m, 0.2); bed(700, 2600, 0.0022 * g, m, 0.3)
def desert(a, b, g=1.0): m = win(a, b, 0.6); bed(140, 700, 0.030 * g, m, 0.6); bed(900, 3200, 0.006 * g, m, 0.8)
def lab(a, b, g=1.0): m = win(a, b); bed(80, 420, 0.014 * g, m, 0.1); hum(((50, 0.5), (100, 0.4), (150, 0.12)), 0.004 * g, m)
def deep(a, b, g=1.0): m = win(a, b, 0.7); hum(((41.2, 0.8), (55, 0.35), (61.8, 0.2)), 0.014 * g, m); bed(35, 110, 0.020 * g, m, 0.3)      # the cutaway: a low, clean depth
def space(a, b): m = win(a, b, 0.8); hum(((49, 0.6), (73.4, 0.3), (98, 0.12)), 0.012, m)
def cam(a, b, g=1.0): m = win(a, b, 0.05); hum(((3150, 0.3), (6300, 0.12)), 0.0011 * g, m); bed(2500, 7000, 0.0022 * g, m)                 # the inspection camera's own electronics
# ---------------------------------------------------------------- the machine
def servo(t0, d, g=0.05, f=230, pan=0.0, room=0.5):
    """A small geared motor: the whine follows its speed up and down, with the grit of the gears in it."""
    n = n_(d); u = np.linspace(0, 1, n); sp = np.clip(np.minimum(u / 0.16, (1 - u) / 0.16), 0, 1) ** 0.6; ph = 2 * np.pi * np.cumsum(f * (0.55 + 0.45 * sp)) / SR
    s = 0.6 * np.sin(ph) + 0.35 * np.sin(2.01 * ph + 0.4) + 0.22 * np.sin(5.03 * ph) + 0.12 * np.sin(11.1 * ph); s = s * (1 + 0.35 * np.sin(ph / 7.0)) + 0.55 * bp(rng.standard_normal(n), 1200, 5200) * (0.5 + 0.5 * np.sin(ph / 3))
    put(lpf(s, 4200) * sp, t0, g * 0.42, pan, room=room)
def pad(t0, g=0.05, pan=0.0): put(lpf(noise(0.12, 90, 1500), 700) * dec(0.12, 42) + 0.5 * tone(96, 0.12) * dec(0.12, 40), t0, g * 1.5, pan, room=0.7)   # a soft pad set on stone
def scrape(t0, d, g=0.02, pan=0.0): n = n_(d); put(noise(d, 700, 4200) * env(n, 0.25, 0.35) * (0.65 + 0.35 * norm(lpf(rng.standard_normal(n), 28))), t0, g, pan, room=0.6)
def climb(a, b, rate, g=1.0, u0=0.35, s0=None):
    """The inchworm's own rhythm (robot.gait): stretch, grip, let go, catch up."""
    s0 = a if s0 is None else s0; u = u0 + (a - s0) * rate; k = int(np.floor(u)) - 1
    while True:
        k += 1; tk = lambda f: s0 + (k + f - u0) / rate
        if tk(0) > b: break
        for f0, f1, f in ((0.22, 0.52, 236), (0.70, 1.0, 208)):
            p, q = max(a, tk(f0)), min(b, tk(f1))
            if q - p > 0.08: servo(p, q - p, 0.052 * g, f, -0.1 if f > 220 else 0.1); scrape(p, q - p, 0.013 * g)
        for f in (0.06, 0.58):
            if a <= tk(f) < b: pad(tk(f), 0.05 * g, 0.12 if f > 0.3 else -0.12)
        for f in (0.14, 0.64):
            if a <= tk(f) < b: put(noise(0.05, 1800, 6500) * dec(0.05, 90), tk(f), 0.012 * g, room=0.5)
def click(t0, g=0.03, pan=0.0): put(noise(0.02, 1500, 8000) * dec(0.02, 220) + 0.4 * tone(320, 0.02) * dec(0.02, 200), t0, g, pan, room=0.3)
def stone(t0, g=0.12, d=0.9, pan=0.0): put(lpf(noise(d, 60, 2600), 1500) * dec(d, 7.5) + 0.8 * tone(58, d) * dec(d, 9), t0, g, pan, room=0.8)
def chips(t0, d, n, g=0.02):
    for _ in range(n): q = t0 + d * rng.random() ** 1.6; put(noise(0.03, 1800, 9000) * dec(0.03, 150), q, g * rng.uniform(0.3, 1), rng.uniform(-0.5, 0.5), room=0.6)
def low(t0, g=0.2, d=2.6): put(lpf(0.8 * tone(46, d) * dec(d, 1.7) + 0.5 * tone(92, d) * dec(d, 2.0) + 0.28 * tone(138, d) * dec(d, 2.6) + 0.12 * lpf(noise(d, 30, 400), 240) * dec(d, 3), 420), t0, g * 0.5)            # a soft low note: something matters now
def swell(t1, d=1.6, g=0.05): n = n_(d); put(noise(d, 120, 1400) * np.linspace(0, 1, n) ** 3 * np.minimum(1, (n - np.arange(n)) / (0.04 * SR)), t1 - d, g, room=0.5)
def tick(t0, g=0.02, pan=0.0, f=2100): put(tone(f, 0.05) * dec(0.05, 95) + 0.5 * noise(0.05, 3000, 9000) * dec(0.05, 190), t0, g, pan)
def air(t0, d=0.7, g=0.03): n = n_(d); put(noise(d, 250, 2600) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2, t0, g)
# ================================================================ the film
C = [0, 1.35, 2.25, 3.10, 3.95, 4.85]                                    # the trailer inside the first five seconds
shaft(0, C[4], 1.1); climb(0, C[1], 0.7, 1.1); cam(C[1], C[2]); servo(C[2], 0.8, 0.035, 420); cam(C[3], C[4], 1.2); deep(C[4], C[5], 1.4)
for c in C[1:5]: low(c - 0.02, 0.085, 0.8)
low(C[4], 0.20, 1.6); shaft(C[5], E["h_what"] + 0.6); climb(C[5], nx("h_passage"), 1.4, 0.9, s0=0.0); cam(C[5], nx("h_passage")); m = W("h_block", "And") - 0.1; climb(T["h_block"], m, 1.6, 0.8); cam(m, E["h_what"] + 0.3); servo(m, E["h_block"] - m, 0.028, 180); swell(E["h_what"] + 0.55, 1.4, 0.028)
z = W("p_open", "a") - 0.05; space(T["p_open"] - 0.5, z); chamber(z, W("p_paper", "And")); low(z, 0.09, 1.4); click(W("p_paper", "sheet"), 0.02); deep(W("p_paper", "And") - 0.1, E["p_paper"] + 0.3); air(W("p_paper", "climbs") - 0.1, 1.6, 0.018)
chamber(T["p_hidden"] - 0.3, E["p_why"] + 0.3); q = W("p_hidden", "1872")
for i in range(5): t0 = q - 2.35 + i * 0.47; put(sum(a * tone(f, 0.25) * dec(0.25, 22 + 8 * j) for j, (f, a) in enumerate(((2350, 0.6), (3920, 0.35), (6100, 0.2)))), t0, 0.022, 0.1, room=1.0); put(noise(0.05, 400, 5000) * dec(0.05, 80), t0, 0.05, 0.1, room=0.8); chips(t0 + 0.02, 0.35, 4, 0.02)     # a chisel on limestone, 1872
stone(q, 0.17, 1.2); chips(q, 1.3, 34, 0.035); desert(T["p_why"] - 0.2, E["p_why"] + 0.3, 0.6)
a, b = W("r_name", "So") - 0.1, W("r_name", "this") - 0.15; chamber(T["r_name"], a, 0.8); lab(a, E["r_grip"]); climb(a, b, 0.62, 0.55, u0=0.0, s0=T["r_name"]); low(b, 0.10, 1.6)
K = [(W("r_grip", "grips") + 0.0, "p"), (W("r_grip", "stretches") - 0.15, "s"), (W("r_grip", "grips", 1), "p"), (W("r_grip", "catches") - 0.05, "s")]
for t0, w in K: (pad(t0 + 0.12, 0.10), click(t0 + 0.05, 0.03)) if w == "p" else (servo(t0, 0.9, 0.070, 236, room=0.15), scrape(t0, 0.8, 0.010))
climb(W("r_grip", "It") - 0.1, E["r_grip"], 0.8, 0.8, u0=0.0); m = W("r_pads", "because") - 0.1; shaft(T["r_pads"], E["r_pads"] + 0.2); servo(T["r_pads"] + 0.45, 1.1, 0.045, 150); pad(T["r_pads"] + 1.55, 0.11); climb(m, E["r_pads"], 0.55, 0.8, u0=0.0); chamber(T["r_see"], E["r_see"] + 0.4); climb(T["r_see"], E["r_see"] + 0.3, 0.5, 0.45, u0=0.0)
shaft(T["d_steep"], W("d_cable", "One") - 0.1, 1.2); b, c, d = W("d_steep", "Thirty") - 0.08, W("d_steep", "The") - 0.1, W("d_steep", "And") - 0.1
climb(T["d_steep"], b, 0.8); climb(b, c, 0.8, 0.75); climb(c, d, 0.8, 0.55); climb(d, E["d_steep"], 0.7, 0.35); cam(T["d_steep"], b); m = W("d_cable", "If") - 0.12; chamber(T["d_cable"] - 0.1, m); hum(((120, 0.5), (240, 0.2)), 0.003, win(T["d_cable"], m)); [click(T["d_cable"] + x, 0.012, 0.3) for x in (0.6, 0.72, 1.5, 1.61, 1.7)]; shaft(m, E["d_stop"] + 0.8, 1.2); climb(m, E["d_cable"], 0.5, 0.30)
servo(T["d_stop"], E["d_stop"] - T["d_stop"] - 0.9, 0.035, 170); cam(T["d_stop"], E["d_stop"]); pad(E["d_stop"] - 0.75, 0.10); low(E["d_stop"] - 0.35, 0.11, 2.0)
shaft(T["s_slab"], E["s_corner"] + 0.4, 0.9); cam(T["s_slab"], E["s_slab"], 0.7); a, b = W("s_before", "One") - 0.1, W("s_before", "Another") - 0.05; climb(T["s_before"], a, 0.5, 0.6); cam(a, b, 1.6)
n = n_(1.65); u = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(66 + 10 * np.minimum(1, u / 0.3)) / SR; dr = (0.5 * np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.2 * np.sin(5 * ph) + 0.55 * bp(rng.standard_normal(n), 500, 3800) * (0.6 + 0.4 * np.sin(ph * 0.5))) * env(n, 0.08, 0.10); put(dr, b + 0.2, 0.060, room=0.9); chips(b + 0.5, 1.9, 30, 0.018); servo(b + 1.85, 0.5, 0.03, 260)     # the 2002 drill
m = W("s_ahead", "All") - 0.1; cam(T["s_ahead"], E["s_ahead"], 1.5); air(m - 0.3, 0.6, 0.020); low(W("s_ahead", "second") - 0.1, 0.10, 1.8); swell(E["s_corner"] + 0.45, 1.6, 0.024)
lab(T["c_snake"] - 0.1, E["c_snake"] + 0.2, 0.9); servo(W("c_snake", "on") - 0.1, 1.25, 0.050, 520, room=0.1); servo(E["c_snake"] - 0.9, 0.8, 0.030, 560, room=0.1); a, b = W("c_through", "into") - 0.1, W("c_through", "And") - 0.05; shaft(T["c_through"], E["c_through"] - 0.2, 0.9); cam(T["c_through"], b, 0.7); servo(T["c_through"], a - T["c_through"], 0.030, 330); scrape(T["c_through"] + 0.8, 1.0, 0.014); servo(a, b - a - 0.2, 0.028, 330); servo(b + 0.1, E["c_through"] - b - 0.6, 0.042, 540)
# ---- the marks: everything stops, then one low note under the word
low(T["m_paint"] - 0.06, 0.17, 3.0); shaft(T["m_paint"] + 0.4, E["m_who"] + 0.4, 0.55); cam(T["m_paint"], E["m_red"], 0.6); servo(T["m_red"] + 0.3, 1.2, 0.012, 540)
shaft(T["e_line"], E["e_second"] + 0.4, 0.6); a, b = W("e_line", "And") - 0.1, W("e_mason", "Some") - 0.1
for i, k in enumerate(("Some", "read", "figures")): tick(W("e_mason", k), 0.010, -0.2 + 0.2 * i, 1500 + 200 * i)
servo(T["e_back"], W("e_back", "Behind") - T["e_back"] - 0.2, 0.038, 540); low(W("e_back", "loops") - 0.1, 0.08, 1.6); scrape(W("e_back", "polished"), 0.7, 0.010); cam(T["e_second"], E["e_second"], 0.8); low(W("e_second", "2011") if any(x[0].startswith("2011") for x in WD["e_second"]) else T["e_second"] + 2, 0.06); swell(E["e_second"] + 0.5, 1.3, 0.02); deep(T["e_else"] - 0.1, E["e_else"] + 0.5, 1.1); air(W("e_else", "what") - 0.5, 1.8, 0.022)
# ---- the second investigation
desert(T["v_team"] - 0.3, W("v_team", "They") - 0.1); chamber(W("v_team", "They") - 0.2, W("v_found", "they"), 0.9); hum(((50, 0.4), (100, 0.3), (400, 0.05)), 0.005, win(T["v_team"] + 1.2, E["v_team"])); deep(W("v_found", "they") - 0.3, E["v_void"] + 0.7, 1.3); swell(T["v_void"] - 0.04, 1.8, 0.040); low(T["v_void"] - 0.04, 0.20, 3.2); desert(T["v_how"] - 0.3, E["v_how"] + 0.4, 0.9)
space(T["u_space"] - 0.3, E["u_space"] + 0.4); s = W("u_space", "shatter") - 0.05; air(s - 1.1, 1.1, 0.030); put(noise(1.8, 1500, 9000) * dec(1.8, 2.6), s, 0.030); low(s, 0.12, 2.0)
for i in range(90): x = rng.random() ** 0.7; tick(s + 0.05 + 2.4 * x, 0.010 * (1.1 - x), rng.uniform(-0.8, 0.8), rng.uniform(1700, 4200))
desert(T["u_hand"] - 0.1, E["u_hand"] + 0.2, 0.6)
for i in range(6): tick(T["u_hand"] + 0.3 + i * 0.8, 0.034 if i % 2 == 0 else 0.018, rng.uniform(-0.5, 0.5), 2600)
a, b = W("u_stone", "So") - 0.1, W("u_stone", "count") - 0.1; deep(T["u_stone"], a, 0.9); chamber(a, b); lab(b, E["u_stone"] + 0.2, 0.5)
for i in range(34): tick(T["u_stone"] + rng.random() * (b - T["u_stone"]), rng.uniform(0.006, 0.016), rng.uniform(-0.8, 0.8), rng.uniform(1700, 3400))
for i in range(230): x = np.sqrt(rng.random()); tick(b + x * (E["u_stone"] - b - 0.1), rng.uniform(0.003, 0.011), rng.uniform(-0.6, 0.6), rng.uniform(1900, 3600))      # months of hits, piling up
chamber(T["u_three"], W("u_three", "All")); hum(((50, 0.4), (100, 0.3)), 0.005, win(T["u_three"], W("u_three", "All"))); m = W("u_three", "All") - 0.2; deep(m, E["u_three"] + 0.3, 1.1)
for i in range(3): put(sum(a_ * tone(f * h, 1.6) * dec(1.6, 2.2 + h) for h, a_ in ((1, 1), (2, 0.3))) for f in (196, 246.9, 293.7)[i:i + 1]) if False else put(sum(a_ * tone((196, 246.9, 293.7)[i] * h, 1.6) * dec(1.6, 2.2 + h) for h, a_ in ((1, 1), (2, 0.3))), m - 0.15 + 0.45 * i, 0.022, -0.3 + 0.3 * i)
lab(T["u_trust"] - 0.1, E["u_trust"] + 0.2, 0.5); desert(T["u_nfc"] - 0.2, W("u_nfc", "camera")); g = W("u_nfc", "camera"); shaft(g - 0.3, T["u_real"] - 0.45, 0.9); servo(g + 0.2, 1.6, 0.034, 420); low(T["u_real"] - 0.36, 0.17, 3.0); shaft(T["u_real"] - 0.2, T["b_big"] - 0.2, 0.6)
deep(T["b_big"] - 0.2, E["k_none"] + 0.5, 1.1); low(T["b_big"], 0.12, 2.6); w = W("k_unknown", "several"); air(w - 0.3, 0.7, 0.016); air(W("k_unknown", "sloping") - 0.35, 0.8, 0.016)
desert(T["k_sound"] - 0.3, E["k_sound"] + 0.4, 0.9); s = W("k_sound", "sound") - 0.05
for i in range(2): put(tone(740, 0.9) * dec(0.9, 6), s + 0.55 * i, 0.030, room=1.0); put(tone(740, 0.9) * dec(0.9, 6), s + 0.55 * i + 0.24, 0.011, 0.4, room=1.0)      # a pulse into the stone, and its echo
# ---- the ending: the marks get their answer
shaft(T["i_open"] - 0.2, E["i_marks"] + 0.3, 0.6); cam(T["i_marks"], E["i_marks"], 0.6)
for i, w in enumerate(("a", "twenty", "one")): tick(W("i_marks", w, int(w == "one")) + 0.05, 0.020, 0.2 - 0.2 * i, 1500 + 200 * i)
low(W("i_marks", "Together") - 0.05, 0.10, 1.8); m = W("i_match", "And") - 0.1; deep(T["i_match"] - 0.2, E["i_match"] + 0.3, 1.0); air(T["i_match"] + 0.1, 1.6, 0.020); climb(m, E["i_match"], 0.7, 0.35); low(E["i_match"] - 0.45, 0.10, 1.8); shaft(T["i_note"] - 0.2, E["i_note"] + 0.5, 0.6)
# the Big Void: treasure (a room of metal: a few soft rings, never coins falling), a throne, an empty coffer
def ring(t0, g=0.012, f=1150, pan=0.0): put(sum(a_ * tone(f * h, 1.8) * dec(1.8, 2.4 + 1.6 * i) for i, (h, a_) in enumerate(((1, 1), (2.74, 0.45), (5.41, 0.2)))), t0, g, pan, room=1.0)
deep(T["i_void"] - 0.4, E["i_void"] + 0.4, 1.3); swell(T["i_gold"] - 0.1, 1.5, 0.035); low(T["i_void"], 0.16, 2.8); chamber(T["i_gold"] - 0.2, W("i_more", "Khufu") - 0.1); low(T["i_gold"], 0.12, 2.6)
for w, f in (("treasure", 1150), ("Tutankhamun", 880), ("more", 1320), ("coffin", 700)): ring(W("i_gold", w) - 0.05, 0.010, f, 0.2 if f > 1000 else -0.2)
a = W("i_more", "So") - 0.12; desert(T["i_more"] - 0.1, a, 0.7); chamber(a, E["i_throne"] + 0.5); low(a, 0.13, 2.6); ring(W("i_more", "gold") - 0.05, 0.012, 990); ring(W("i_throne", "iron") - 0.05, 0.012, 520); low(T["i_throne"], 0.08, 1.8)
a = W("i_but", "Khufu") - 0.12; chamber(T["i_but"], E["i_but"] + 0.5, 1.1); swell(a, 1.0, 0.018); stone(W("i_but", "Empty") - 0.05, 0.05, 1.2)
a = W("i_hall", "Or") - 0.12; chamber(T["i_hall"] - 0.1, a, 1.0); air(T["i_hall"], 1.4, 0.016); deep(a, E["i_best"] + 0.2, 1.1); low(T["i_best"], 0.12, 2.6)
def drag(t0, d, g=0.05):   # tons of granite creeping over timber: a slow groan, grit under the runners, wood taking the load
    n = n_(d); x_ = np.arange(n) / SR; w = 0.55 + 0.45 * np.sin(2 * np.pi * 0.62 * x_ - 1.2) ** 2; put(lpf(noise(d, 40, 900), 520) * env(n, 0.10, 0.12) * w, t0, g, 0, room=0.8); put(noise(d, 500, 2600) * env(n, 0.1, 0.12) * w ** 3, t0, g * 0.16, 0.1, room=0.6)
    for q in np.arange(0.4, d - 0.3, 0.83): f = rng.uniform(150, 230); u_ = np.arange(n_(0.34)) / SR; put(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.25 * u_ / 0.34 + 0.02 * norm(lpf(rng.standard_normal(len(u_)), 60)))) / SR) * env(len(u_), 0.3, 0.5) + 0.25 * noise(0.34, 300, 1800) * env(len(u_), 0.2, 0.6), t0 + q, g * rng.uniform(0.10, 0.22), rng.uniform(-0.3, 0.3), room=0.7)
drag(W("i_best", "Somebody") - 0.1, E["i_best"] - W("i_best", "Somebody") + 0.3, 0.026); a = W("i_ramp", "Egyptologist") - 0.12; b = W("i_ramp", "then") - 0.12; deep(T["i_ramp"] - 0.2, a, 1.1); low(W("i_ramp", "ramp") - 0.05, 0.13, 2.4); chamber(a, E["i_ramp"] + 0.4, 1.1); drag(a, b - a, 0.060)
shaft(T["i_inside"] - 0.4, E["i_inside"] + 0.5, 1.2); cam(T["i_inside"] - 0.3, E["i_inside"] + 0.4, 1.0); climb(T["i_inside"], E["i_inside"], 0.75, 0.55); low(W("i_inside", "Not") - 0.05, 0.10, 2.2)
a = W("z_end", "how") - 0.15; deep(T["z_end"] - 0.2, a, 1.1); low(T["z_end"], 0.12, 2.6); desert(a - 0.2, dur - 0.4, 1.0)
# ---- the stone passage's echo
n = n_(1.5); ir = np.stack([bp(rng.standard_normal(n), 180, 3600) * np.exp(-np.arange(n) / SR * 5.2) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
out += 0.55 * np.stack([fftconvolve(wet[c_], ir[c_])[:N] for c_ in (0, 1)])
# ================================================================ the score: D minor, 66 bpm. A held low string line, a felt piano, later a soft pulse.
M = np.zeros((2, N)); MW = np.zeros((2, N)); nt = lambda m_: 440 * 2 ** ((m_ - 69) / 12); BT = 60 / 66; BAR = 4 * BT
def strings(ms, t0, d, g, br=900):
    n = n_(d); x = np.arange(n) / SR
    for i, m_ in enumerate(ms):
        f = nt(m_); s = np.zeros(n)
        for v in range(4): vib = 1 + 0.0022 * np.sin(2 * np.pi * (4.6 + 0.35 * v) * x + v) * np.minimum(1, x / 1.5); ph = 2 * np.pi * np.cumsum(f * (1 + 0.0016 * (v - 1.5)) * vib) / SR; s += sum(np.sin(h * ph + v * h) / h ** 1.25 for h in range(1, 8))
        s = lpf(s, br) * env(n, 0.32, 0.36) / 4; put(s, t0, g, (-0.45, 0.35, -0.1, 0.5)[i % 4], M); put(s, t0, g * 0.5, (0.45, -0.35, 0.1, -0.5)[i % 4], MW)
def piano(m_, t0, g=0.05, pan=0.0, d=3.6):
    f = nt(m_); s = sum(a_ * tone(f * h * (1 + 0.00035 * h * h), d) * dec(d, 0.9 + 0.75 * h) for h, a_ in ((1, 1), (2, 0.42), (3, 0.16), (4, 0.07), (5, 0.03))); s[: n_(0.006)] *= np.linspace(0, 1, n_(0.006)); s = s + 0.035 * np.pad(noise(0.05, 200, 1800) * dec(0.05, 70), (0, len(s) - n_(0.05))); put(s, t0, g, pan, M); put(s, t0, g * 0.8, -pan, MW)
def pulse(m_, t0, g=0.04): f = nt(m_); put(lpf(sum(tone(f * h, 0.42) / h for h in (1, 2, 3)), 340) * dec(0.42, 9), t0, g, 0, M)
CH = {"Dm": (38, 50, 57, 65), "Bb": (34, 46, 58, 65), "Gm": (31, 50, 58, 62), "A": (33, 49, 57, 64), "F": (41, 48, 57, 65), "C": (36, 48, 55, 64), "Dsus": (38, 50, 57, 67)}
def part(a, b, prog, g=0.030, pn=0.0, pl=0.0, br=800, grow=1.0, seed=0):
    """One stretch of score from a to b: its chords in bars, how much piano, how much pulse, how it grows."""
    nb = max(1, int(round((b - a) / BAR))); bar = (b - a) / nb; r = np.random.default_rng(seed)
    for i in range(nb):
        t0 = a + i * bar; c = CH[prog[i % len(prog)]]; k = 1 + (grow - 1) * (i / max(1, nb - 1)); strings(c, t0 - 0.35, bar + 1.5, g * k, br * (0.8 + 0.2 * k))
        if pn:
            for s_, q in (((0, 3), (3, 2), (5, 1)) if i % 2 == 0 else ((0, 2), (4, 3))): piano(c[q] + 12, t0 + s_ * bar / 8 + r.uniform(-0.01, 0.01), pn * k * r.uniform(0.8, 1), (-0.2, 0.2)[s_ % 2])
        if pl:
            for s_ in range(8): pulse(c[0] + (12 if s_ in (3, 6) else 0), t0 + s_ * bar / 8, pl * k * (1.0 if s_ % 4 == 0 else 0.55))
part(0.0, C[5], ["Dm"], 0.034, 0, 0.055, grow=1.4); part(C[5], T["h_what"] - 0.3, ["Dm", "Bb"], 0.020, 0.030, seed=1); piano(69, T["h_what"], 0.045); piano(62, T["h_what"] + 0.05, 0.035)
part(T["p_open"] - 0.3, T["p_why"] - 0.3, ["Dm", "Bb", "F", "C", "Gm", "A"], 0.022, 0.034, seed=2); piano(64, W("p_why", "why"), 0.040); piano(57, W("p_why", "then"), 0.040)
part(T["r_name"], T["r_see"], ["F", "C", "Dm", "Bb"], 0.018, 0.026, 0.030, seed=3); part(T["d_steep"], E["d_cable"] - 0.6, ["Dm", "Dm", "Bb", "Gm"], 0.024, 0, 0.034, br=600, grow=1.35)
strings((38, 45), T["d_stop"] + 1.2, 6.5, 0.022, 420)                                                                # the passage stops: the score almost stops too
part(T["s_before"], E["s_ahead"] - 0.4, ["Gm", "Dm", "Bb", "A"], 0.020, 0.028, seed=4); piano(64, T["s_corner"] + 0.2, 0.040); piano(61, W("s_corner", "space"), 0.036)
part(T["c_snake"], W("c_through", "And") - 0.6, ["Dm", "Bb", "Gm"], 0.022, 0, 0.030, br=620, grow=1.4)                  # and then nothing at all, until the paint
strings((38, 50, 57), T["m_paint"] - 0.05, 5.6, 0.034, 900); piano(62, T["m_paint"], 0.060); piano(69, T["m_paint"] + 0.9, 0.045); piano(74, T["m_red"] + 0.3, 0.050)
part(W("m_red", "left"), E["m_who"], ["Bb", "Gm"], 0.024, 0.036, seed=5); part(T["e_line"], T["e_proof"] - 0.4, ["Dm", "F", "C", "Gm", "Bb"], 0.020, 0.032, seed=6); part(T["e_back"], E["e_back"] - 0.5, ["Dm", "Bb", "Gm"], 0.022, 0.028, seed=7)
piano(65, W("e_never", "why") + 0.1, 0.040); piano(64, W("e_never", "ever"), 0.040); part(T["e_second"], E["e_second"], ["Gm", "A"], 0.024, seed=8); part(T["e_else"], E["e_else"] + 0.3, ["Dm", "Bb"], 0.032, 0.036, 0.030, grow=1.4, seed=9)
part(T["v_team"], T["v_void"] - 0.9, ["Dm", "Dm", "Bb", "C"], 0.022, 0.024, 0.034, grow=1.6, seed=10); strings((26, 38, 50, 57, 64), T["v_void"] - 0.05, 4.6, 0.036, 1000); piano(74, T["v_void"], 0.050); piano(76, T["v_void"] + 1.1, 0.040)
part(T["v_how"], T["u_trust"] - 0.4, ["Gm", "Bb", "F", "C", "Dm", "Bb", "Gm", "A"], 0.021, 0.026, 0.036, grow=1.4, seed=11); part(T["u_nfc"], T["u_real"] - 1.2, ["Dm", "Bb", "C"], 0.022, 0, 0.034, grow=1.4)
strings((38, 50, 57, 66), T["u_real"] - 0.35, 5.2, 0.034, 1100); piano(66, T["u_real"] - 0.3, 0.050); piano(69, W("u_real", "corridor"), 0.045)                       # the one major chord: it was really there
part(T["b_big"], E["b_big"], ["Dm", "Bb", "F"], 0.030, 0.034, 0.040, grow=1.4, seed=12); piano(64, T["b_room"], 0.040); part(T["k_unknown"], E["k_sound"], ["Gm", "Dm", "Bb", "F", "Gm", "A"], 0.020, 0.030, seed=13)
part(T["i_open"], E["i_note"], ["Bb", "Gm", "Dm", "F", "C", "Bb"], 0.022, 0.034, 0.024, grow=1.3, seed=14); piano(69, E["i_note"] + 0.05, 0.045); strings((38, 45, 50), T["i_void"] - 0.2, 5.2, 0.030, 700); piano(62, T["i_void"], 0.050)
part(T["i_gold"], E["i_more"] + 0.1, ["Dm", "Bb", "F", "C"], 0.028, 0.034, 0.030, grow=1.5, seed=15); part(T["i_throne"], E["i_throne"], ["Gm"], 0.024, 0.030, seed=16); strings((38, 45, 53), T["i_but"], E["i_but"] - T["i_but"] + 0.8, 0.022, 520); piano(57, W("i_but", "Empty"), 0.050)
part(T["i_hall"], E["i_hall"], ["Gm", "Bb"], 0.020, 0.026, seed=17); part(T["i_best"], E["i_ramp"], ["Dm", "Bb", "F", "C", "Gm", "Bb"], 0.026, 0.030, 0.040, grow=1.6, seed=18)
part(T["i_inside"], E["i_inside"], ["Dm", "Bb", "Gm"], 0.024, 0.026, seed=19); part(T["z_end"], W("z_end", "how"), ["Bb", "C"], 0.032, 0.036, 0.030, grow=1.3, seed=20)
strings((38, 50, 57, 62, 66), W("z_end", "how") - 0.2, dur - W("z_end", "how") - 0.2, 0.036, 1100); piano(66, E["z_end"] + 0.10, 0.052); piano(69, E["z_end"] + 0.75, 0.042); piano(74, E["z_end"] + 1.4, 0.036)      # it comes home: D major, an answer
n = n_(3.2); ir = np.stack([lpf(rng.standard_normal(n), 3000) * np.exp(-np.arange(n) / SR * 2.1) for _ in range(2)]); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True)); M += 0.40 * np.stack([fftconvolve(MW[c_], ir[c_])[:N] for c_ in (0, 1)])
def wr(path, a):
    a = np.clip(a / max(1.0, np.abs(a).max() / 0.95), -1, 1); w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a.T * 32767).astype(np.int16).tobytes()); w.close()
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
wr("extra.wav", out); wr("music.wav", M); print("extra", round(db(out), 1), "dB peak", round(np.abs(out).max(), 2), "| music", round(db(M), 1), "dB peak", round(np.abs(M).max(), 2), "|", round(N / SR, 1), "s")
