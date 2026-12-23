# All sounds synthesised here (no samples). Times come from the same expressions as story.js.
import json, wave, numpy as np
from scipy.signal import butter, sosfilt
SR = 48000; D = json.load(open("vo/lines.json")); L = {l["key"]: l for l in D["lines"]}; N = int(SR * D["duration"]); out = np.zeros((2, N)); rng = np.random.default_rng(5)
at = lambda k: L[k]["at"]; end = lambda k: L[k]["at"] + L[k]["dur"]; fr = lambda k, a: L[k]["at"] + L[k]["dur"] * a; TAU = 2 * np.pi; T = np.arange(N) / SR
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, min(hi, 23000)], "band", fs=SR, output="sos"), x)
def place(s, t, g=1.0, pan=0.0):
    i = int(t * SR); s = np.asarray(s)[: max(0, N - i)]
    if i < 0 or not len(s): return
    out[0, i:i + len(s)] += s * g * np.sqrt((1 - pan) / 2) * 1.414; out[1, i:i + len(s)] += s * g * np.sqrt((1 + pan) / 2) * 1.414
def nz(d): return rng.standard_normal(int(d * SR))
def swish(d, f=900, w=2.2): x = bp(nz(d), f / w, f * w); return x * np.sin(np.linspace(0, np.pi, len(x))) ** 2
def ring(fs, d, dec, amps=None): t = np.arange(int(d * SR)) / SR; return sum((amps[i] if amps else 1 / (i + 1)) * np.sin(TAU * f * t + i) * np.exp(-t * dec * (1 + 0.35 * i)) for i, f in enumerate(fs))
def clank(b=520): return ring([b, b * 1.83, b * 2.71, b * 4.13], 0.9, 7) * 0.4 + np.pad(bp(nz(0.02), 1500, 9000), (0, int(0.88 * SR)))[: int(0.9 * SR)] * 0.4
def knock(f=170): t = np.arange(int(0.25 * SR)) / SR; return np.sin(TAU * f * t * (1 + 0.4 * np.exp(-t * 60))) * np.exp(-t * 26) + bp(nz(0.25), 300, 2400) * np.exp(-t * 70) * 0.4
def tick(f=3200): t = np.arange(int(0.04 * SR)) / SR; return np.sin(TAU * f * t) * np.exp(-t * 160)
sm = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))
def seg(a, b, fi=0.12, fo=0.15): return np.clip((T - a) / fi, 0, 1) * np.clip((b - T) / fo, 0, 1)
def bed(x, g, pan=0): out[0] += x * g * (1 - pan * 0.5); out[1] += x * g * (1 + pan * 0.5)
noise = rng.standard_normal(N)
# quiet kitchen room tone
bed(bp(noise, 90, 420, 1), 0.006)
# l1 / l2 / l4: one swish per swing of the hand (x = sin 2π f t → fastest at t = n / 2f)
for a, b, f, g in [(0.35, at("l2") - 0.1, 2.7, 0.30), (at("l2"), at("l3") + 0.1, 1.1, 0.22), (at("l4"), at("l5") - 0.1, 2.6, 0.28)]:
    for n in range(int(a * 2 * f) + 1, int(b * 2 * f) + 1): place(swish(0.34 / f, 700 + 250 * (n % 2)), n / (2 * f) - 0.17 / f, g, 0.35 * (-1) ** n)
place(knock(210), 0.15, 0.5)
# l2: electrons start to circle — a soft electric shimmer that swells with every swing
sh = bp(noise, 5200, 9500) * (0.4 + 0.6 * np.abs(np.cos(TAU * 1.1 * T))); bed(sh * seg(at("l2") + 0.6, at("l3") + 0.15, 0.6), 0.035)
place(swish(0.7, 500, 3), at("l3") - 0.45, 0.7)
# l3: electron–atom hits, thicker as the metal heats; low glow of heat underneath
a, b = at("l3") + 0.15, at("l4") - 0.1; t = a
while t < b: k = float(sm(fr("l3", 0.4), fr("l3", 0.95), t)); place(ring([1800 + 2600 * rng.random(), 5200], 0.16, 42), t, 0.05 + 0.07 * k, rng.uniform(-0.7, 0.7)); t += rng.exponential(0.075 - 0.045 * k)
bed(bp(noise, 60, 260) * sm(fr("l3", 0.4), fr("l3", 0.95), T) * seg(a, b), 0.16)
# l4: pot set on the stand
place(clank(430), at("l4") - 0.02, 0.42)
# l5: tired, slower swings + a heavy breath out
a, b = at("l5") - 0.1, at("l6") - 0.15; t = a + 0.15; per = 0.2
while t < b - 0.2: place(swish(per * 1.3, 520), t - per * 0.6, 0.24 * (0.21 / per) ** 0.3); t += per; per = min(1.0, per * 1.17)
x = bp(nz(0.9), 500, 2600); place(x * np.sin(np.linspace(0, np.pi, len(x))) ** 1.5, fr("l5", 0.95), 0.2)
# l6: the drill (gear whine + brush noise), magnet swishing round at 11 turns a second, rattling stand and jumping vegetables
a, b = at("l6") - 0.15, at("l7") - 0.1; place(tick(1200), a + 0.68, 0.8)
on = np.clip((T - a - 0.7) / 0.8, 0, 1); on = on * on * (3 - 2 * on); e = on * np.clip((b - T) / 0.12, 0, 1); f0 = 95 + 130 * on; ph = TAU * np.cumsum(f0) / SR
bed((0.5 * np.sign(np.sin(ph)) * 0.35 + 0.35 * np.sin(ph * 4.02) + 0.22 * np.sin(ph * 7.03 + np.sin(ph)) + 0.5 * bp(noise, 900, 5200)) * (1 + 0.25 * np.sin(TAU * 11 * T)) * e, 0.115, -0.4)
t = a + 1.1
while t < b - 0.1: place(clank(700 + 500 * rng.random()), t, 0.035 + 0.05 * rng.random(), rng.uniform(-0.2, 0.4)); t += rng.uniform(0.04, 0.09)
t = a + 1.3
while t < b - 0.1: place(knock(240 + 90 * rng.random()), t, 0.1, 0.6); t += rng.uniform(0.09, 0.2)
# l7: copper unrolls into a spiral, then the current switches on
a, b = fr("l7", 0.22), fr("l7", 0.56); w = bp(noise, 2600, 7800) * (0.55 + 0.45 * np.sin(TAU * 13 * T)) * seg(a, b, 0.2, 0.2); bed(w, 0.05)
place(clank(1500), b, 0.12); place(tick(900), fr("l7", 0.62), 0.9); place(swish(0.6, 300, 3), fr("l7", 0.62) - 0.05, 0.5)
# l7–l8: steady magnet = one flat, unchanging tone; pot goes on
bed((np.sin(TAU * 120 * T) + 0.3 * np.sin(TAU * 240 * T)) * seg(fr("l7", 0.62), at("l9") + 0.85, 0.5, 0.05), 0.028); place(clank(430), at("l8") - 0.08, 0.42)
# l9: a clunk each time the current turns round: sin 2π·0.55·(t − l9 − 0.9) crosses zero
n = 0
while (z := at("l9") + 0.9 + n / 1.1) < at("l10") - 0.1: place(knock(120 if n % 2 else 165), z, 0.75, -0.25 if n % 2 else 0.25); place(swish(0.5, 420 if n % 2 else 620, 2.4), z - 0.1, 0.32, 0.25 if n % 2 else -0.25); n += 1
# l10: socket hum, then the angry-bee buzz: mains 50 Hz → the pot is pulled 100 times a second
place(knock(300), at("l10"), 0.6); place(tick(2200), at("l10") + 0.02, 0.5); m = fr("l10", 0.55)
buzz = sum(np.sin(TAU * 100 * k * T + k) / k ** 0.75 for k in range(1, 12)); bed(buzz * seg(at("l10"), m, 0.1, 0.03), 0.006)
bed(buzz * (1 + 0.3 * np.sin(TAU * 7 * T)) * seg(m, at("l11") - 0.1, 0.12, 0.05), 0.062)
t = m + 0.1
while t < at("l11") - 0.15: place(clank(900 + 400 * rng.random()), t, 0.03); t += rng.uniform(0.03, 0.07)
# l11: the pitch climbs with the counter (2 × 50 → 2 × 24,000 a second) until nobody can hear it
a = at("l11") - 0.1; u = np.clip((T - a - 0.5) / (fr("l11", 0.6) - a - 0.5), 0, 1); u = np.where(u < 0.5, 4 * u ** 3, 1 - (-2 * u + 2) ** 3 / 2); f = 100 * 480 ** u; ph = TAU * np.cumsum(f) / SR
g = np.clip(1 - (f - 5000) / 11000, 0, 1) * seg(a, at("l12"), 0.05); bed((np.sin(ph) + 0.5 * np.sin(2 * ph) * (f < 9000) + 0.35 * np.sin(3 * ph) * (f < 6000)) * g * (0.35 + 0.65 * (f < 900)), 0.075)
# boiling: bubbles pop faster as the soup heats; a wooden spoon turns in the pot
def bubbles(a, b, rate, g):
    t = a
    while t < b: d = rng.uniform(0.02, 0.05); x = np.arange(int(d * SR)) / SR; f = rng.uniform(260, 820); place(np.sin(TAU * f * (x + 4 * x * x)) * np.sin(np.linspace(0, np.pi, len(x))), t, g * rng.uniform(0.4, 1), rng.uniform(-0.4, 0.4)); t += rng.exponential(1 / rate)
bubbles(fr("l11", 0.6), at("l12"), 16, 0.05); bubbles(at("l12") - 0.1, at("l13"), 34, 0.09); bubbles(at("l13"), D["duration"] - 0.9, 34, 0.085); bed(bp(noise, 300, 1800) * seg(at("l12") - 0.1, D["duration"] - 0.5, 0.5, 0.6), 0.010)
for a, b in [(at("l12"), at("l13") - 0.1), (at("l13") + 2.0, end("l13") + 0.6)]:
    t = a
    while t < b: place(ring([640, 1210], 0.12, 34), t, 0.05, 0.2); t += TAU / 2.6 / 2
# l13: glass slides over, pot lands, touch beep
a = at("l13") - 0.1; x = bp(nz(1.15), 1400, 5200); place(x * np.sin(np.linspace(0, np.pi, len(x))) ** 0.8, a + 0.35, 0.12); place(ring([2300, 4100, 6900], 0.5, 13), a + 1.5, 0.16); place(clank(430), a + 1.98, 0.5); place(ring([2050], 0.16, 4), a + 2.6, 0.09)
out = np.tanh(out * 1.15); print("extra peak", np.abs(out).max().round(2))
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32000).astype("<i2").tobytes())
