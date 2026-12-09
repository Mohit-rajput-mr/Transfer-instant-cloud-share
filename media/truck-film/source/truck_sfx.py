# The truck that finally started v2 — our own sound design, timed to the reel replica (story.js T). The truck is never seen:
# heard through the closed front door (bass only), then open air once he swings it open.
import json, wave
import numpy as np
SR = 48000
D = json.load(open("vo/lines.json")); DUR = D["duration"]; N = int(DUR * SR); rng = np.random.default_rng(11)
T = dict(c3=(0.4, 1.12), fire=1.12, rise0=1.55, walk0=2.05, walk1=3.2, open0=3.3, open1=3.95, blip=5.2, rev=7.1, away=8.6, hop=10.35)
tt = np.arange(N) / SR
def filt(x, lo=None, hi=None, order=4):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: X /= 1 + (f / hi) ** order
    if lo: X /= 1 + (lo / np.maximum(f, 0.5)) ** order
    return np.fft.irfft(X, len(x))
noise = lambda n: rng.standard_normal(n)
def env(n, a, d): u = np.arange(n) / SR; return np.minimum(1, u / max(a, 1e-4)) * np.exp(-u / d)
def place(buf, sig, t0, g=1.0):
    i0 = int(t0 * SR); j0 = max(0, i0); s = sig[j0 - i0:][: N - j0]; buf[j0:j0 + len(s)] += s * g
smooth = lambda k: np.clip(k, 0, 1) ** 2 * (3 - 2 * np.clip(k, 0, 1))

eng = np.zeros(N)    # everything the truck makes (mono, before the inside/outside muffle)
# ---- starter: motor whine + one compression "chug" per stroke (4.2 Hz, the same rate the picture shakes at)
def crank(a, b, last=False):
    n = int((b - a) * SR); u = np.arange(n) / SR
    whine_f = 150 + 18 * np.sin(2 * np.pi * 4.2 * u) - 25 * (u / (b - a))       # it drags on each compression, battery fading
    ph = 2 * np.pi * np.cumsum(whine_f) / SR
    whine = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph + 0.4)) * 0.16
    whine += filt(noise(n), 900, 4000) * 0.05
    e = np.minimum(1, u / 0.03) * np.minimum(1, (b - a - u) / 0.04).clip(0)
    sig = whine * e
    for k in range(int((b - a) * 4.2)):   # chug: a low rubbery thump at each compression peak
        t0 = (k + 0.25) / 4.2; m = int(0.2 * SR); v = np.arange(m) / SR
        th = (np.sin(2 * np.pi * (70 + 30 * np.exp(-v * 30)) * v) * np.exp(-v / 0.06) + filt(noise(m), 60, 500) * env(m, 0.002, 0.04)) * 0.55
        i = int(t0 * SR); sig[i:i + m] += th[: max(0, n - i)][:m] * (1 - 0.25 * k / 12)
    place(eng, sig, a)
    place(eng, filt(noise(int(0.12 * SR)), 400, 5000) * env(int(0.12 * SR), 0.001, 0.02) * 0.5, b)   # starter clunks out
    if not last:   # it almost catches: two or three wet coughs, then nothing
        for j, dt in enumerate((0.08, 0.27, 0.52)[: 2 + (a > 3)]):
            m = int(0.35 * SR); v = np.arange(m) / SR
            cough = (np.sin(2 * np.pi * 55 * v) * np.exp(-v / 0.07) * 0.9 + filt(noise(m), 80, 1800) * env(m, 0.002, 0.06) * 0.8)
            place(eng, cough, b + dt, 0.8 - 0.2 * j)
crank(*T["c3"], last=True)
# third crank: the last second it starts to stumble — half-firings poke through the starter
for k in range(9):
    t0 = T["c3"][1] - 0.9 + k * 0.1 + rng.uniform(-0.02, 0.02); m = int(0.18 * SR); v = np.arange(m) / SR
    place(eng, (np.sin(2 * np.pi * 60 * v) * np.exp(-v / 0.05) + filt(noise(m), 100, 2500) * env(m, 0.001, 0.03)) * (0.25 + 0.06 * k), t0)

# ---- it fires: an old small-block V8 (4 firings per crank revolution / 2 = rpm/60*4), rough and lumpy
rpm = np.zeros(N)
f0 = T["fire"]
def seg(t, a, b, v0, v1, shape=smooth): k = np.clip((t - a) / (b - a), 0, 1); return v0 + (v1 - v0) * shape(k)
r = np.where(tt < f0, 0, seg(tt, f0, f0 + 0.35, 500, 2700))
r = np.where(tt > f0 + 0.35, seg(tt, f0 + 0.35, f0 + 1.3, 2700, 850), r)
for b0, top in ((T["blip"], 2100), (T["rev"], 3000), (T["rev"] + 0.8, 2400)):   # the thief blips it, then gives it a proper rev
    r = np.where(tt > b0, seg(tt, b0, b0 + 0.25, 850, top), r); r = np.where(tt > b0 + 0.25, seg(tt, b0 + 0.25, b0 + 0.8, top, 850), r)
r = np.where(tt > T["away"], seg(tt, T["away"], T["away"] + 1.6, 900, 2400), r)                  # into gear, away it goes
r = np.where(tt > T["away"] + 1.6, seg(tt, T["away"] + 1.6, T["away"] + 1.9, 2400, 1700), r)    # shift
r = np.where(tt > T["away"] + 1.9, seg(tt, T["away"] + 1.9, DUR, 1700, 2300), r)
rpm = r
fire_hz = rpm / 60 * 4
ph = np.cumsum(fire_hz) / SR
cyl = np.floor(ph).astype(int); frac = ph - np.floor(ph)
lump = 1 + 0.35 * np.sin(2 * np.pi * cyl / 8 * 3) + 0.25 * rng.standard_normal(cyl.max() + 2)[cyl]   # uneven cylinders
miss = (rng.random(cyl.max() + 2) < 0.06)[cyl] * (tt < f0 + 1.5)                                     # an occasional miss when cold
pulse = np.exp(-frac * 9) * lump * (1 - miss)
body = filt(pulse - pulse.mean(), 25, 700, 3) * 0.9 + filt(pulse * noise(N), 150, 3500) * 0.25
on = (tt >= f0) * 1.0
load = 1 + 0.5 * (rpm - 850).clip(0) / 1800
eng += body * on * load * 0.55
# the catch: one big backfire bang + a cloud of rattling
m = int(1.0 * SR); v = np.arange(m) / SR
place(eng, (np.sin(2 * np.pi * (48 + 40 * np.exp(-v * 20)) * v) * np.exp(-v / 0.18) * 1.2 + filt(noise(m), 60, 4000) * env(m, 0.0005, 0.05) * 1.2), f0)
place(eng, filt(noise(int(0.6 * SR)), 1500, 7000) * env(int(0.6 * SR), 0.01, 0.15) * 0.18, f0 + 0.05)   # loose heat shield rattle
# fan-belt squeal on the first rev (worn belt)
m = int(0.7 * SR); v = np.arange(m) / SR
place(eng, np.sin(2 * np.pi * np.cumsum(2300 + 400 * np.sin(2 * np.pi * 7 * v)) / SR) * np.sin(np.pi * v / 0.7) ** 2 * 0.06, f0 + 0.1)

# ---- distance + inside/outside: which shot are we in (same cuts as story.js)
o = smooth((tt - T["open0"]) / (T["open1"] - T["open0"]))   # the front door swinging open lets the street in
go = smooth((tt - T["away"]) / 2.4)
dist = 1 / (1 + 1.6 * go + 0.8 * (tt > T["away"] + 2.4) * (tt - T["away"] - 2.4))
near = eng * dist * 0.55   # still out on the driveway, ~10 m away
muff = filt(eng, None, 600, 3) * 0.45      # through glass and walls: bass only
truck = near * o + muff * (1 - o)
dull = filt(truck, None, 2500, 2); g2 = go.clip(0, 1); truck = truck * (1 - g2) + dull * g2   # air takes the top off as it leaves

amb = np.zeros(N)
# room: TV murmur (a talk show at low volume, wordless) + fridge hum, inside shots only; night crickets outside
syl = np.abs(filt(noise(N), 2, 6, 2)); syl /= syl.max()
tv = filt(noise(N), 250, 2600) * (0.3 + syl) * 0.035
hum = np.sin(2 * np.pi * 60 * tt) * 0.006 + filt(noise(N), 40, 200) * 0.01
amb += hum
crick = np.zeros(N)
for k in range(3):
    fc = 4300 + 350 * k; rate = 15 + 2 * k; chirp = (np.sin(2 * np.pi * rate * tt + k) > 0.6) * (np.sin(2 * np.pi * 0.6 * tt + 2 * k) > -0.2)
    crick += np.sin(2 * np.pi * fc * tt) * filt(chirp.astype(float), None, 150, 2) * 0.012
amb += crick * (0.35 + 0.65 * o) + filt(noise(N), 60, 1500) * 0.006
# he gets up: sofa leather creak + two steps on the wood floor
m = int(0.6 * SR); v = np.arange(m) / SR
place(amb, filt(noise(m), 300, 1800) * np.sin(np.pi * v / 0.6) ** 2 * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * v)) * 0.16, T["rise0"])
for i in range(5):   # quick steps on the laminate (bare feet/socks: soft heel thud + slap)
    t0 = T["walk0"] + 0.12 + i * 0.24; m = int(0.15 * SR); v = np.arange(m) / SR
    place(amb, (np.sin(2 * np.pi * 95 * v) * np.exp(-v / 0.03) * 0.35 + filt(noise(m), 400, 4000) * env(m, 0.001, 0.012) * 0.25), t0)
# the front door: latch clack, weatherstrip unstick, hinge creak as it swings
m = int(0.1 * SR); v = np.arange(m) / SR; place(amb, (filt(noise(m), 1500, 9000) * env(m, 0.0005, 0.008) + np.sin(2 * np.pi * 1900 * v) * np.exp(-v / 0.01) * 0.3) * 0.5, T["open0"] - 0.05)
m = int(0.25 * SR); v = np.arange(m) / SR; place(amb, filt(noise(m), 80, 900) * env(m, 0.005, 0.06) * 0.4, T["open0"] + 0.08)
m = int(0.55 * SR); v = np.arange(m) / SR; place(amb, np.sin(2 * np.pi * np.cumsum(620 + 180 * np.sin(2 * np.pi * 5 * v)) / SR) * np.sin(np.pi * v / 0.55) ** 2 * 0.05, T["open0"] + 0.15)

def voice(name, t0, g, muffled=False):
    w = wave.open(f"vo/man_{name}.wav"); x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
    x = np.interp(np.arange(int(len(x) * SR / w.getframerate())) / SR, np.arange(len(x)) / w.getframerate(), x)
    if muffled: x = filt(x, 150, 1400, 3) * 1.3
    out = np.zeros(N); place(out, x, t0, g); return out
vo = voice("yes", T["open1"] + 0.3, 0.8) + voice("go", T["hop"] - 0.15, 0.8)

mix = truck * 0.9 + amb + vo
pk = np.abs(mix).max(); mix = mix / max(1, pk / 0.95)
st = np.stack([mix * (1 - 0.06 * np.sin(2 * np.pi * 0.07 * tt)), mix * (1 + 0.06 * np.sin(2 * np.pi * 0.07 * tt))])
with wave.open("extra.wav", "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(st.T, -1, 1) * 32767).astype("<i2").tobytes())
print("extra.wav", DUR, "s  peak", round(pk, 2))
