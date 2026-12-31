# The clean-up robot (CC BY 4.0, see models.json) read straight from its .glb: first robot only, merged, as sculpt/joker.npz + its colours.
import json, struct, numpy as np
d = open("assets/glb/joker.glb", "rb").read(); n = struct.unpack("<I", d[12:16])[0]; g = json.loads(d[20:20 + n]); B = d[20 + n + 8:]; CT = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}; NC = {"SCALAR": 1, "VEC3": 3, "VEC2": 2, "VEC4": 4}
def acc(i):
    a = g["accessors"][i]; bv = g["bufferViews"][a["bufferView"]]; o = bv.get("byteOffset", 0) + a.get("byteOffset", 0); t = np.dtype(CT[a["componentType"]]); c = NC[a["type"]]; st = bv.get("byteStride", 0)
    if st and st != t.itemsize * c: return np.stack([np.frombuffer(B, t, c, o + k * st) for k in range(a["count"])])
    return np.frombuffer(B, t, a["count"] * c, o).reshape(-1, c)
def mat(x):
    if "matrix" in x: return np.array(x["matrix"]).reshape(4, 4).T
    m = np.eye(4); q = x.get("rotation", [0, 0, 0, 1]); a, b, c, w = q; R = np.array([[1 - 2 * (b * b + c * c), 2 * (a * b - c * w), 2 * (a * c + b * w)], [2 * (a * b + c * w), 1 - 2 * (a * a + c * c), 2 * (b * c - a * w)], [2 * (a * c - b * w), 2 * (b * c + a * w), 1 - 2 * (a * a + b * b)]]); m[:3, :3] = R * np.array(x.get("scale", [1, 1, 1])); m[:3, 3] = x.get("translation", [0, 0, 0]); return m
V, F, M, k = [], [], [], 0
def walk(i, P):
    global k
    x = g["nodes"][i]; m = P @ mat(x)
    if "mesh" in x:
        for p in g["meshes"][x["mesh"]]["primitives"]:
            v = acc(p["attributes"]["POSITION"]).astype(float) @ m[:3, :3].T + m[:3, 3]
            if v[:, 0].max() < 1.10 * S: f = acc(p["indices"]).reshape(-1, 3).astype(np.int64); V.append(v); F.append(f + k); M.append(np.full(len(f), p.get("material", 0))); k += len(v)
    for c in x.get("children", []): walk(c, m)
S = 100.0
for r in g["scenes"][0]["nodes"]: walk(r, np.eye(4))
v = np.concatenate(V); f = np.concatenate(F); m = np.concatenate(M); v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1); print(v.min(0), v.max(0), len(f)); e = v.max(0) - v.min(0); s = 3.4 / max(e); lo, hi = v.min(0), v.max(0); v = (v - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) * s
u, i = np.unique(np.round(v * 2000).astype(np.int16), axis=0, return_inverse=True); f = i.reshape(-1)[f]; ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); mm = [(q.get("name", ""), q.get("pbrMetallicRoughness", {}).get("baseColorFactor", [.5, .5, .5, 1])[:3]) for q in g["materials"]]; np.savez_compressed("sculpt/joker.npz", v=u, f=f[ok].astype(np.int32), m=m[ok].astype(np.int8), names=np.array([a for a, _ in mm]), rgb=np.array([b for _, b in mm])); print(len(u), ok.sum(), mm)
