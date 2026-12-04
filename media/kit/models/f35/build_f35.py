# Assembles the public-domain Printables model 1351212 "F-35 Lightning II" (leon legeeker) into one jet in metres.
# Film frame: x = right wing, y = up, z = aft (nose toward -z), origin = centre of the fuselage at the wing root.
# Parts (STL, mm): nose (radome + cockpit), body (wings, intakes, stabs, nozzle), verts (the two canted fins).
import sys, json, struct, numpy as np
C = sys.argv[1] if len(sys.argv) > 1 else "cand"; OUT = sys.argv[2] if len(sys.argv) > 2 else "f35a.glb"
def stl(p):
    b = open(p, "rb").read(); n = struct.unpack("<I", b[80:84])[0]
    d = np.frombuffer(b[84:84 + n * 50], dtype=np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")]))
    return d["v"].astype(np.float64)                       # (n, 3, 3)
def place(T, f):                                            # f maps (x,y,z) arrays → (X,Y,Z); keep outward winding
    X, Y, Z = f(T[..., 0], T[..., 1], T[..., 2]); P = np.stack([X, Y, Z], -1)
    e1 = np.array([f(1, 0, 0), f(0, 1, 0), f(0, 0, 1)], float); 
    if np.linalg.det(e1 - np.array(f(0, 0, 0), float)) < 0: P = P[:, ::-1]
    return P
body = place(stl(f"{C}/a_body.stl"), lambda x, y, z: (y - 112.55, x - 103.85, z + 0 * x))
nose = place(stl(f"{C}/a_nose.stl"), lambda x, y, z: (x + 0 * y, y + 0 * x, -z + 0 * x))
fins = stl(f"{C}/a_verts.stl")
# fin root sits on the top surface of the body at |x| ≈ 25.7, 74 mm behind the wing-root front face
bv = body.reshape(-1, 3); sel = (np.abs(np.abs(bv[:, 0]) - 25.7) < 1.5) & (bv[:, 2] > 74) & (bv[:, 2] < 112)
top = np.percentile(bv[sel, 1], 98) if sel.any() else 4.3
fins = place(fins, lambda x, y, z: (x + 0 * y, z + top - 1.8 + 0 * x, y + 95.1 + 74.0))
# canopy: the outer, up-facing skin above the sill, from the windscreen base (z -66) to the chevron aft edge (z -12.5 … -15);
# the printed part's inner walls under it are dropped so the canopy can be see-through over our own cockpit tub
def canopy_split(T):
    c = T.mean(1); x, y, z = c[:, 0], c[:, 1], c[:, 2]
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
    sill = 6.0 + 4.0 * np.clip((z + 66.0) / 20.0, 0, 1); rear = -12.5 - 2.5 * np.minimum(np.abs(x), 6.0) / 6.0
    zone = (z > -67) & (z < rear) & (y > 3.0)
    can = zone & (y > sill) & (n[:, 1] > 0.05)
    inner = zone & ~can & (np.abs(x) < 9.6)
    return T[can], T[~can & ~inner]
parts = {"nose": nose, "body": body, "fins": fins}   # the canopy is a smooth mask in the film shader (canopyMask), not a cut
S = 0.062                                                   # mm → m: length ≈ 15.2 m (real F-35A 15.67 m), span ≈ 10.9 m
allv = np.concatenate([p.reshape(-1, 3) for p in parts.values()]) * S
lo, hi = allv.min(0), allv.max(0); print("size m", (hi - lo).round(2), "lo", lo.round(2), "hi", hi.round(2))
cz = 0.0                                                    # keep z = 0 at the nose/body joint (≈ the front of the wing root)
def weld_normals(T, crease=35):
    V = T.reshape(-1, 3); q = np.round(V / 0.02).astype(np.int64)
    u, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.reshape(-1)
    P = np.zeros((len(u), 3)); np.add.at(P, inv, V); cnt = np.bincount(inv, minlength=len(u))[:, None]; P /= cnt
    F = inv.reshape(-1, 3); a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; fn = np.cross(b - a, c - a)
    good = np.linalg.norm(fn, axis=1) > 1e-9; F, fn = F[good], fn[good]; fu = fn / np.linalg.norm(fn, axis=1)[:, None]
    vn = np.zeros_like(P); 
    for k in range(3): np.add.at(vn, F[:, k], fn)
    vn /= np.maximum(np.linalg.norm(vn, axis=1)[:, None], 1e-12)
    # corner normal: the smooth vertex normal unless the face bends away more than the crease (then a second pass
    # averages only the faces on this side of the crease)
    cosc = np.cos(np.radians(crease)); CN = np.zeros((len(F), 3, 3))
    for k in range(3):
        d = (vn[F[:, k]] * fu).sum(1); CN[:, k] = np.where(d[:, None] > cosc, vn[F[:, k]], fu)
    return P, F, CN
out = {}
for name, T in parts.items():
    P, F, CN = weld_normals(T * S)
    # split corners into (vertex, quantized normal) keys → indexed mesh
    vid = F.reshape(-1); nq = np.round(CN.reshape(-1, 3) * 64).astype(np.int64)
    key = np.concatenate([vid[:, None], nq], 1); uk, idx = np.unique(key, axis=0, return_inverse=True)
    pos = P[uk[:, 0]].astype(np.float32); nor = CN.reshape(-1, 3)[np.unique(idx.reshape(-1), return_index=True)[1]]
    nor = (nor / np.linalg.norm(nor, axis=1)[:, None]).astype(np.float32)
    out[name] = (pos, nor, idx.reshape(-1).astype(np.uint32)); print(name, len(F), "tris", len(pos), "verts")
# ---- write GLB (one mesh per part, no materials: the film assigns them) ----
bin_ = bytearray(); views = []; accs = []; meshes = []; nodes = []
def add(arr, target, comp, typ, mm=False):
    while len(bin_) % 4: bin_.append(0)
    off = len(bin_); bin_.extend(arr.tobytes()); views.append({"buffer": 0, "byteOffset": off, "byteLength": arr.nbytes, "target": target})
    a = {"bufferView": len(views) - 1, "componentType": comp, "count": int(arr.shape[0]), "type": typ}
    if mm: a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
for name, (pos, nor, idx) in out.items():
    ip = add(pos, 34962, 5126, "VEC3", True); inn = add(nor, 34962, 5126, "VEC3"); ii = add(idx, 34963, 5125, "SCALAR")
    meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": ip, "NORMAL": inn}, "indices": ii}]})
    nodes.append({"name": name, "mesh": len(meshes) - 1})
while len(bin_) % 4: bin_.append(0)
J = {"asset": {"version": "2.0", "generator": "build_f35.py", "copyright": "F-35 Lightning II by leon legeeker (Printables 1351212), public domain"},
     "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": meshes, "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(bin_)}]}
js = json.dumps(J).encode(); js += b" " * ((4 - len(js) % 4) % 4)
with open(OUT, "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_))); f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack("<II", len(bin_), 0x004E4942)); f.write(bin_)
print("wrote", OUT, len(bin_) / 1e6, "MB")
