# fire_sim.py's result -> small .vdb files Blender reads: assets/fire/000.vdb …
import sys, os, numpy as np, pyopenvdb as vdb
z = np.load(sys.argv[1]); os.makedirs(sys.argv[2], exist_ok=True)
def soft(n, f=.22): u = np.minimum(np.arange(n) + .5, n - .5 - np.arange(n)) / (f * n); u = np.clip(u, 0, 1); return u * u * (3 - 2 * u)
Z_, Y_, X_ = z["d"].shape[1:]; top = np.clip((Z_ - .5 - np.arange(Z_)) / (.35 * Z_), 0, 1); EDGE = top[:, None, None] * soft(Y_)[None, :, None] * soft(X_)[None, None, :]      # the smoke thins out before the edge of the simulated box
for i, (h, d) in enumerate(zip(z["h"], z["d"])):
    gs = []
    for n, a, tol in (("heat", h * 1.2 / 40, .02), ("density", d * EDGE * 1.28 / 40, .01)): a = a.astype(np.float32); g = vdb.FloatGrid(); g.copyFromArray(a.transpose(2, 1, 0).copy(), tolerance=tol); g.name = n; g.saveFloatAsHalf = True; g.gridClass = vdb.GridClass.FOG_VOLUME; gs.append(g)
    vdb.write(f"{sys.argv[2]}/{i:03d}.vdb", grids=gs)
print(sum(os.path.getsize(f"{sys.argv[2]}/{f}") for f in os.listdir(sys.argv[2])) >> 10, "KB")
