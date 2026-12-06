# Sound-only check for the owner: 1 cylinder → 2, 3 … 18 added one at a time → run-up → 1,500 rpm hold. Same piston model as the film.
import numpy as np, json, os, sys, wave
import deltic_sound as ds
W = 360.0                                  # demo speed: 60 rpm, every cylinder bangs once a second
one, step = 4.0, 1.5                       # cylinder 1 alone for 4 s, then a new one every 1.5 s
adds = [one + i * step for i in range(17)]; p0 = adds[-1] + 3.0; p1 = p0 + 7.0; hold = 12.0; DUR = p1 + hold + 2.0
ds.DUR = DUR; ds.N = int(DUR * ds.IS); ds.t = np.arange(ds.N) / ds.IS; t = ds.t
ds.T.update({"pay": p1, "end": p1 + hold})
top = ds.RPM_TOP * 6; w = np.where(t < p0, W, np.where(t < p1, W * (top / W) ** (np.clip((t - p0) / (p1 - p0), 0, 1) ** 1.35), top))
w *= np.clip((DUR - 0.6 - t) / 1.4, 0, 1) ** 0.5 + 0 * t
phi = np.cumsum(w) / ds.IS - 10; rpm = np.gradient(phi) * ds.IS / 6
order = [(ds.FB, ds.FK)] + [(b, k) for b, k, _ in ds.T["adds"]]
vis = []
for b in range(3):
    for k in range(6):
        i = order.index((b, k)); vis.append([b, k, [[-1 if i == 0 else adds[i - 1] - 0.1, 1e9]]])
PB = ds.piston_bank(); eng = ds.engine_track(phi + ds.FF, rpm, vis, PB); eng = ds.match_ref(eng, rpm)
tt = np.arange(len(eng)) / ds.SR; eng *= np.clip(np.minimum(tt / 0.05, (DUR - tt) / 1.5), 0, 1)
cwd = os.getcwd(); os.chdir(ds.ENG); sys.path.insert(0, ds.ENG); import pistonsound as ps; os.chdir(cwd); out = ps.loud(eng, -13.0)
o = sys.argv[1]
with wave.open(o, "wb") as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(ds.SR); f.writeframes((np.repeat(out[:, None], 2, 1) * 32767).astype("<i2").tobytes())
print("cylinder n starts at:", {1: 0.0, **{i + 2: a for i, a in enumerate(adds)}}); print("run-up", p0, "→ full power", p1, "hold to", p1 + hold, "dur", DUR)
