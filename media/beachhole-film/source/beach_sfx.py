# Beach → tsunami tower sound design → extra.wav (48 kHz stereo), mixed by kit/synth.py under the music and the voice.
# Every cue comes from the picture: cues.json is dumped from the page (window.CUES(): the story's shot times, the moments the
# dig mocap throws sand, the moments boats/cars hit the square columns). Nothing is sampled: all sounds are synthesized here.
#   surf + wind on the beach · spade bites and sand tosses on the real dig strokes · the far wave rumbling · the flood rushing
#   in · footsteps on sand at the running take's cadence · the wave slamming the solid wall, cracking, bursting · concrete
#   pour · pile-driver blows · boats and cars crunching into columns · warning siren · ladder clanks · drain gurgle and fish
#   flops · blanket, radio static, crab clicks.
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); DUR = D["duration"]; CU = json.load(open("cues.json")); T = CU["T"]
N = int(DUR * SR); TT = np.arange(N) / SR; rng = np.random.default_rng(5)
out = np.zeros((2, N))
def filt(x, lo=None, hi=None, order=4):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: X /= 1 + (f / hi) ** order
    if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(X, len(x))
def put(sig, t, g=1.0, pan=0.0):
    i = int(t * SR)
    if i < 0: sig = sig[-i:]; i = 0
    j = min(N, i + len(sig))
    if i >= N or j <= i: return
    s = sig[: j - i]; out[0, i:j] += s * g * (1 - max(pan, 0)); out[1, i:j] += s * g * (1 + min(pan, 0))
def env(n, a, d): x = np.arange(n) / SR; return np.minimum(1, x / max(a, 1e-4)) * np.exp(-x / d)
def noise(n): return rng.standard_normal(n)
def seg(a, b, fi=0.4, fo=0.6):   # 0..1 gate over [a, b] with fades
    return np.clip((TT - a) / fi, 0, 1) * np.clip((b - TT) / fo, 0, 1)
def thud(f=55, d=0.3, n=0.9): k = int(n * SR); x = np.arange(k) / SR; return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.5 * np.exp(-x * 20))) / SR) * env(k, 0.002, d)
def crunch(d=0.25, lo=400, hi=6000): k = int(d * 2.5 * SR); return filt(noise(k), lo, hi) * env(k, 0.001, d / 3) * (0.5 + 0.5 * (rng.random(k) > 0.6))
def whoosh(d, lo=200, hi=2500): k = int(d * SR); x = np.linspace(0, 1, k); return filt(noise(k), lo, hi) * np.sin(np.pi * x) ** 2
def click(f0=2600, d=0.015): k = int(0.05 * SR); x = np.arange(k) / SR; return (np.sin(2 * np.pi * f0 * x) + 0.4 * np.sin(2 * np.pi * f0 * 1.9 * x)) * env(k, 0.0005, d)
def step_sand(): k = int(0.14 * SR); return filt(noise(k), 250, 2600) * env(k, 0.004, 0.035)
def step_hard(): k = int(0.1 * SR); return filt(noise(k), 700, 7000) * env(k, 0.001, 0.02) + thud(90, 0.03, 0.1)[:k] * 0.5

# --- shot windows (same logic as story.js) ---
beach = 1 - seg(T["scour"], T["junk"], 0.15, 0.15)                     # everything but the cutaway is outdoors
surfN = filt(noise(N), 150, 1800); swell = 0.55 + 0.45 * np.sin(2 * np.pi * TT / 7.5) ** 2
calm = (1 - seg(T["pour"], T["up"], 0.5, 1.0)) * (1 - seg(T["see"], T["build"], 0.5, 1.0))
out += surfN * 0.035 * swell * beach * calm * (1 - 0.7 * seg(T["drain"] + 1.0, T["through"], 1.5, 0.5))
out += filt(noise(N), 80, 600) * 0.02 * beach                            # wind
# the far wave out at sea (r1) and on the horizon (a7): a low rolling rumble
rum = filt(noise(N), 25, 140) * (0.8 + 0.2 * np.sin(2 * np.pi * TT * 0.7))
out += rum * 0.18 * (seg(0.0, T["pour"] + 0.8, 0.8, 0.6) * np.clip(TT / T["pour"], 0.3, 1) + seg(T["coming"], T["through"] + 0.5, 0.5, 0.6) + 0.6 * seg(T["house"], T["plus"], 0.4, 0.5))
# the flood: rushing, churning water whenever the bore is moving through the shot
roar = filt(noise(N), 60, 2400) + 0.6 * filt(noise(N), 1500, 6000) * (rng.random(N) > 0.0)
flood = 0.8 * seg(T["pour"] + 0.6, T["sea"] + 0.4, 0.3, 0.6) + 1.0 * seg(T["sea"], T["up"], 0.4, 0.8) + 1.0 * seg(T["see"] + 1.3, T["melt"] + 0.2, 0.8, 0.4) \
    + 0.5 * seg(T["melt"], T["build"], 0.3, 0.5) + 1.0 * seg(T["hit"] + 0.8, T["cube"] + 0.3, 0.6, 0.6) + 0.7 * seg(T["open"], T["tower"], 0.4, 0.5) \
    + 0.8 * seg(T["junk"], T["warn"], 0.4, 0.6) + 0.9 * seg(T["through"] + 0.6, T["roof"] + 0.6, 0.8, 1.0) + 0.3 * seg(T["roof"], T["end"], 0.5, 1.0)
out += roar * 0.05 * flood
uw = filt(noise(N), 40, 400) * 0.08 * seg(T["scour"], T["junk"], 0.15, 0.15)   # cutaway: muffled water over the sand
out += uw
# --- r1 / r3: the spade bites the sand, then the sand is tossed (at the mocap's own throw moments) ---
for i, tt in enumerate(CU["dig1"] + CU["dig2"]):
    g = 0.6 if tt < T["pour"] else 0.45
    put(crunch(0.18, 300, 3500), tt - 0.45, 0.35 * g, -0.2); put(thud(70, 0.05, 0.2), tt - 0.45, 0.25 * g)
    put(whoosh(0.35, 600, 5000) * np.linspace(1, 0.3, int(0.35 * SR)), tt - 0.05, 0.22 * g, 0.3)
    put(filt(noise(int(0.5 * SR)), 1200, 9000) * env(int(0.5 * SR), 0.02, 0.15) * (rng.random(int(0.5 * SR)) > 0.85), tt + 0.35, 0.25 * g, 0.4)   # sand pattering down
# --- r2: the first wave pours into the hole ---
rimT = CU.get("rim") or T["pour"] + 1.0
put(whoosh(1.4, 80, 3000), rimT - 0.7, 0.5); put(thud(45, 0.4, 1.2), rimT, 0.35)
k = int((T["out"] - T["pour"] - 0.9) * SR); put(filt(noise(k), 200, 2000) * (0.4 + 0.6 * np.abs(np.sin(np.arange(k) / SR * 9))) * np.linspace(1, 0.4, k), T["pour"] + 0.9, 0.12)   # gurgling fill
for i in range(6): put(step_sand(), T["scramble"] + 0.25 * i + 0.1, 0.35, 0.1)                        # scrambling up the wall
# --- footsteps: real running take, cadence = v / stride (stride ≈ 1.6 m sprinting, 0.75 m walking) ---
def steps(t0, t1, v, stride, g=0.35, hard=False, pan=0.0):
    dt = stride / 2 / v; t = t0
    while t < t1: put(step_hard() if hard else step_sand(), t, g * (0.85 + 0.3 * rng.random()), pan + 0.1 * rng.standard_normal()); t += dt * (0.97 + 0.06 * rng.random())
steps(T["sea"], T["sea"] + 2.5, 5.2, 1.6, 0.25)
steps(T["climb"], T["see"] - 1.1, 1.3, 0.72, 0.3)
steps(T["flee"], T["flee"] + 2.2, 5.2, 1.6, 0.35)
steps(T["race"], T["race"] + 2.4, 5.6, 1.6, 0.4)
steps(T["warn"], T["ladder"], 5.0, 1.6, 0.3)
for d in (0.0, 0.11, 0.23, 0.31): steps(T["runUp"] + d * 2, T["house"], 4.2, 1.5, 0.22, hard=True)
steps(T["drain"], T["runNow"], 1.3, 0.72, 0.2)
for d in (0.0, 0.15, 0.25): steps(T["runNow"] + d, T["coming"], 5.0, 1.6, 0.22)
# --- r4: the wave crashes over the hill; a2: the hill melts (hiss of sand into water) ---
hillT = CU.get("hill") or T["see"] + (9 - 3 + 20) / 11   # from the physics run (cues.json)
put(thud(40, 0.6, 1.8), hillT, 0.4); put(whoosh(1.8, 100, 5000), hillT - 0.3, 0.5)
k = int((T["build"] - T["melt"]) * SR); put(filt(noise(k), 2000, 9000) * np.sin(np.linspace(0, np.pi, k)) ** 0.5, T["melt"], 0.06)
# --- r5: concrete pour (thick glugs) and the walls rising ---
t = T["build"] + 0.3
while t < T["hit"] - 0.4: put(filt(noise(int(0.25 * SR)), 60, 500) * env(int(0.25 * SR), 0.03, 0.08), t, 0.35); t += 0.22 + 0.15 * rng.random()
# --- r6: the bore slams the solid wall, it cracks, it bursts ---
hitT = CU.get("wall") or T["hit"] + (24 - 5 + 12) / ((24 + 42) / 3.6)   # the moment the bore reaches the wall, from the physics run
put(thud(32, 0.9, 2.5), hitT, 0.55); put(crunch(0.6, 100, 4000), hitT, 0.25); put(whoosh(2.0, 300, 8000), hitT - 0.1, 0.25)
for i in range(14): put(click(1500 + 2000 * rng.random(), 0.01), T["crack"] - 0.3 + i * 0.09 + 0.05 * rng.random(), 0.25 + 0.25 * i / 14, 0.5 * rng.standard_normal())
put(crunch(0.5, 200, 7000), T["crack"] + 0.5, 0.35)
put(thud(28, 0.8, 2.0), T["burst"], 0.55); put(crunch(1.2, 80, 6000), T["burst"], 0.35)
for i in range(18): put(crunch(0.12, 800, 7000), T["burst"] + 0.2 + 1.4 * rng.random(), 0.25, rng.uniform(-0.6, 0.6))   # shards landing
# --- a3: the water cube (a gentle slosh) ---
put(whoosh(1.2, 150, 1500), T["cube"] + 0.2, 0.15)
# --- r8 hero: wind gust; r9: pile-driver blows (three columns, seven blows each) ---
put(whoosh(1.5, 100, 2000), T["tower"] - 0.2, 0.18)
for ci in range(3):
    for b in range(1, 8):
        tb = T["piles"] + 0.2 + 3.1 * (b / 7 + ci * 0.12) / 1.25
        put(thud(48, 0.35, 1.0), tb, 0.4 if ci == 0 else 0.2, (ci - 1) * 0.5); put(click(900, 0.04), tb, 0.35, (ci - 1) * 0.5)
# --- r10: boats and cars crunching into the square columns; r11: the junk scraping past the round ones ---
for h in CU["hits"]: put(thud(60, 0.25, 0.8), h, 0.45, 0.2 * rng.standard_normal()); put(crunch(0.35, 300, 6000), h, 0.55)
for i in range(6): put(whoosh(0.9, 300, 3000), T["round"] + 0.8 + i * 0.5, 0.15, rng.uniform(-0.5, 0.5))
put(whoosh(0.6, 400, 6000), T["round"] - 0.1, 0.25)
# --- r12: the warning siren, the ladder clanks ---
sir = seg(T["warn"], T["runUp"], 0.6, 0.8); f = 520 + 180 * np.sin(2 * np.pi * TT / 3.2)
out += np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.035 * sir * (0.7 + 0.3 * np.sin(2 * np.pi * TT * 0.3))
for i in range(5): put(click(1800, 0.03), T["ladder"] + 0.3 + i * 0.5, 0.35, -0.2); put(thud(140, 0.05, 0.15), T["ladder"] + 0.3 + i * 0.5, 0.2)
put(whoosh(1.3, 200, 3000), T["ramp"] + 0.1, 0.25)
# --- r15: the line rises to the roof (a soft rising tone) ---
k = int(0.9 * SR); x = np.arange(k) / SR; put(np.sin(2 * np.pi * np.cumsum(440 + 300 * x / 0.9) / SR) * np.sin(np.pi * x / 0.9) * 0.4, T["plus"] + 1.0, 0.18)
# --- r16: the sea draining away (a long sucking gurgle), fish flopping on the sand ---
k = int(3.5 * SR); put(filt(noise(k), 100, 1200) * np.sin(np.linspace(0, np.pi, k)) * (0.5 + 0.5 * np.abs(np.sin(np.arange(k) / SR * 6))), T["drain"] - 0.4, 0.2)
for i in range(16): put(crunch(0.08, 800, 5000), T["drain"] + 2.0 + 3.0 * rng.random(), 0.15, rng.uniform(-0.6, 0.6))
# --- r18: blanket flap, radio static, crab clicks ---
put(whoosh(0.5, 150, 1200), T["roof"] + 0.1, 0.35)
k = int((T["congr"] - T["roof"] - 0.9) * SR); put(filt(noise(k), 1500, 6000) * 0.4 * (0.6 + 0.4 * np.sin(np.arange(k) / SR * 30)), T["roof"] + 0.9, 0.05, 0.4)
for i in range(16): put(click(3800, 0.008), T["roof"] + 1.9 + i * 0.09 + 0.03 * rng.random(), 0.18, 0.1)
for i in range(6): put(click(3400, 0.008), T["roof"] + 3.2 + i * 0.16, 0.2, 0.1)

out = np.tanh(out * 1.6) / 1.6 * 0.9;   # soft limiter: impacts stay punchy without burying the voice
w = wave.open("extra.wav", "w"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out.T * 32767).astype(np.int16).tobytes()); w.close(); print("extra.wav", DUR, "s; peak", np.abs(out).max().round(3))
