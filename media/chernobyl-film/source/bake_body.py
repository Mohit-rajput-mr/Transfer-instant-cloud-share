# Real human anatomy (BodyParts3D 4.0, CC BY 4.0, media/kit/models/anatomy) -> sculpt/body_<layer>.npz for Blender (mm, Z up, facing -Y).   python3 bake_body.py
import gzip, json, numpy as np
R = "kit/models/anatomy/"; A = json.load(open(R + "atlas.json")); B = [gzip.open(f"{R}body-{i}.bin.gz").read() for i in range(len(A["chunks"]))]
NOT = ("tibialis", "fibularis", "iliotibial", "subscap", "levator", "gingiva", "muscle", "ligament", "tendon")
MARROW = ("sternum", "manubrium", "vertebra", "sacrum", "hip bone", "rib", "atlas", "axis", "scapula", "clavicle")
def layer(p):
    n = p["name"].lower(); s = p["system"]
    if n == "skin": return "skin"
    if s == "skeletal" and not any(k in n for k in NOT): return "marrow" if any(k in n for k in MARROW) and "cartilage" not in n else "bone"
    if s == "cardiac" and n.startswith("wall"): return "heart"
    if s == "respiratory" and "bronch" in n: return "lung"
D = {}
for p in A["parts"]:
    k = layer(p)
    if k: D.setdefault(k, []).append(p)
for k, P in D.items():
    V_, F, o = [], [], 0
    for p in P: b = B[p["chunk"]]; v = np.frombuffer(b, np.float32, p["vertexCount"] * 3, p["positions"]).reshape(-1, 3); f = np.frombuffer(b, np.uint32, p["indexCount"], p["indices"]).reshape(-1, 3); V_.append(v); F.append(f + o); o += len(v)
    v = np.concatenate(V_); f = np.concatenate(F); v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1) * 1000
    np.savez_compressed(f"sculpt/body_{k}.npz", v=np.round(v * 10).astype(np.int16) if 0 else v.astype(np.float16) if 0 else v.astype(np.float32), f=f.astype(np.int32)); print(k, len(P), len(v), len(f), v.min(0).round(), v.max(0).round())
