# meshoptimizer output (pos.bin f32 xyz + idx.bin u32) → GLB with smooth normals (+ optional vertex colours from a python rule)
# python3 mesh2glb.py <dir with pos.bin/idx.bin> out.glb --zup --height H (metres, y) | --length L (largest horizontal) [--face +z|-z|+x|-x]
import sys, json, struct, numpy as np, argparse
ap = argparse.ArgumentParser(); ap.add_argument("src"); ap.add_argument("out"); ap.add_argument("--zup", action="store_true")
ap.add_argument("--height", type=float); ap.add_argument("--length", type=float); ap.add_argument("--face", default="+z"); ap.add_argument("--color", default="")
a = ap.parse_args()
P = np.fromfile(a.src + "/pos.bin", np.float32).reshape(-1, 3).astype(np.float64); I = np.fromfile(a.src + "/idx.bin", np.uint32).reshape(-1, 3)
u, inv = np.unique(I.ravel(), return_inverse=True); P = P[u]; I = inv.reshape(-1, 3).astype(np.uint32)
if a.zup: P = P[:, [0, 2, 1]] * np.array([1, 1, -1])
# face: rotate so the longest horizontal axis points along +z; then flip if needed
ext = P.max(0) - P.min(0)
if ext[0] > ext[2]: P = P[:, [2, 1, 0]] * np.array([1, 1, -1])
if a.face == "-z": P[:, [0, 2]] *= -1
P -= np.array([(P[:, 0].max() + P[:, 0].min()) / 2, P[:, 1].min(), (P[:, 2].max() + P[:, 2].min()) / 2])
s = a.height / (P[:, 1].max()) if a.height else a.length / (P[:, 2].max() - P[:, 2].min()); P *= s
tri = P[I]; fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); N = np.zeros_like(P)
for k in range(3): np.add.at(N, I[:, k], fn)
N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
C = None
if a.color: ns = {"np": np, "P": P, "N": N}; exec(open(a.color).read(), ns); C = ns["C"].astype(np.float32)
P = P.astype(np.float32); N = N.astype(np.float32)
bufs = [P.tobytes(), N.tobytes()] + ([C.tobytes()] if C is not None else []) + [I.astype(np.uint32).tobytes()]
offs = np.cumsum([0] + [len(b) for b in bufs]).tolist(); blob = b"".join(bufs)
acc = [{"bufferView": 0, "componentType": 5126, "count": len(P), "type": "VEC3", "min": P.min(0).tolist(), "max": P.max(0).tolist()}, {"bufferView": 1, "componentType": 5126, "count": len(P), "type": "VEC3"}]
attrs = {"POSITION": 0, "NORMAL": 1}
if C is not None: acc.append({"bufferView": 2, "componentType": 5126, "count": len(P), "type": "VEC3"}); attrs["COLOR_0"] = 2
acc.append({"bufferView": len(bufs) - 1, "componentType": 5125, "count": I.size, "type": "SCALAR"})
g = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": "model"}],
     "meshes": [{"primitives": [{"attributes": attrs, "indices": len(acc) - 1}]}], "accessors": acc,
     "bufferViews": [{"buffer": 0, "byteOffset": offs[i], "byteLength": len(b)} for i, b in enumerate(bufs)], "buffers": [{"byteLength": len(blob)}]}
js = json.dumps(g).encode(); js += b" " * (-len(js) % 4); blob += b"\0" * (-len(blob) % 4)
open(a.out, "wb").write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(blob), 0x004E4942) + blob)
print(a.out, len(P), "verts", len(I), "tris", "size", (P.max(0) - P.min(0)).round(3))
