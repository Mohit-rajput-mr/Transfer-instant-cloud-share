# HGU-55/P pilot helmet + MBU oxygen mask + hose (Printables 475861 by Daniel, CC BY-SA 4.0), welded and simplified with
# meshoptimizer (simp.mjs) → pos.bin / idx.bin; here: split into connected parts, crease normals, metres, face toward +z.
import sys, json, struct, numpy as np
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
D = sys.argv[1]; OUT = sys.argv[2]
P = np.fromfile(D + "/pos.bin", np.float32).reshape(-1, 3).astype(float); F = np.fromfile(D + "/idx.bin", np.uint32).reshape(-1, 3)
P = P * np.array([-1, 1, -1])                                 # 180° about y: the face looks toward +z like the avatars
used = np.unique(F); remap = -np.ones(len(P), int); remap[used] = np.arange(len(used)); P = P[used]; F = remap[F]
n = len(P); e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
nc, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
fl = lab[F[:, 0]]; cnt = np.bincount(fl, minlength=nc); order = np.argsort(-cnt)
print("components", nc, "biggest", cnt[order[:12]])
# the shell = the biggest component; its sphere centre/size sets the scale (real HGU-55 shell ≈ 0.27 m front-to-back)
GROUP = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else None
# scale + centre from the dome: least-squares sphere through the top cap of the shell (real HGU-55 outer radius ≈ 0.14 m)
top = P[:, 1].max(); cap = P[P[:, 1] > top - 12.0]
A = np.c_[2 * cap, np.ones(len(cap))]; sol = np.linalg.lstsq(A, (cap ** 2).sum(1), rcond=None)[0]; c = sol[:3]; R = np.sqrt(sol[3] + c @ c)
print("dome centre", c.round(2), "radius", round(R, 2), "cap pts", len(cap)); S = 0.14 / R
P = (P - c) * S
# the oxygen mask (component #3) hangs unhooked at the side in the print: re-seat it on the face (rigid move by PCA axes:
# cup depth → +z (rim toward the face), mask height → y with the wider chin end down), mouth ≈ 10 cm below and in front
def reseat(k, tgt):
    vid = np.unique(F[fl == order[k]]); v = P[vid]; m = v.mean(0); w, U = np.linalg.eigh(np.cov((v - m).T))
    d, mid, a = U[:, 0], U[:, 1], U[:, 2]; q = v - m
    if np.ptp(q[q @ d > 0] @ a) + np.ptp(q[q @ d > 0] @ mid) > np.ptp(q[q @ d < 0] @ a) + np.ptp(q[q @ d < 0] @ mid): d = -d   # rim side → -d
    if np.ptp(q[q @ a > 0] @ mid) > np.ptp(q[q @ a < 0] @ mid): a = -a                                                           # wide end → -a
    if GROUP.get("flip_a"): a = -a
    if GROUP.get("flip_d"): d = -d
    mid = np.cross(a, d)
    R = np.stack([mid, a, d])                      # rows: new x, y, z  (closed front of the cup → +z, nose end → +y)
    P[vid] = (q @ R.T) + tgt
if GROUP: [reseat(order[0] * 0 + i, np.array(GROUP["mask_at"])) for i in GROUP.get("mask_idx", [])]
def comp_bbox(k): v = P[np.unique(F[fl == k])]; return v.min(0), v.max(0)
groups = {"shell": [], "mask": [], "hose": [], "parts": []}
if GROUP is None:   # debug: the 24 biggest components as c0..c23 so they can be told apart in the viewer
    groups = {f"c{i}": [order[i]] for i in range(24)}; groups["rest"] = list(order[24:]); order = []
if GROUP:
    pick = lambda name: [order[i] for i in GROUP.get(name, [])]
    groups = {"shell": pick("shell_idx"), "mask": pick("mask_idx"), "cover": pick("cover_idx")}
    taken = set(sum(groups.values(), [])) | set(pick("drop_idx"))
    def side_junk(k):   # the mask's own harness hung with it on the right side of the shell: drop it
        lo_, hi_ = comp_bbox(k); ct = (lo_ + hi_) / 2; return ct[0] > GROUP.get("junk_x", 9) and ct[1] < GROUP.get("junk_y", 9)
    groups["parts"] = [k for k in order if k not in taken and not side_junk(k)]
for g, ks in groups.items(): print(g, len(ks), int(sum(cnt[k] for k in ks)))
def normals(Pp, Fp, crease=float(__import__("os").environ.get("CREASE", "40"))):
    a, b, cc = Pp[Fp[:, 0]], Pp[Fp[:, 1]], Pp[Fp[:, 2]]; fn = np.cross(b - a, cc - a); fu = fn / np.maximum(np.linalg.norm(fn, axis=1), 1e-15)[:, None]
    vn = np.zeros_like(Pp); [np.add.at(vn, Fp[:, k], fn) for k in range(3)]; vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-15)[:, None]
    CN = np.stack([np.where(((vn[Fp[:, k]] * fu).sum(1) > np.cos(np.radians(crease)))[:, None], vn[Fp[:, k]], fu) for k in range(3)], 1)
    vid = Fp.reshape(-1); nq = np.round(CN.reshape(-1, 3) * 64).astype(np.int64); uk, idx = np.unique(np.concatenate([vid[:, None], nq], 1), axis=0, return_inverse=True)
    nor = CN.reshape(-1, 3)[np.unique(idx.reshape(-1), return_index=True)[1]]
    return Pp[uk[:, 0]].astype(np.float32), (nor / np.linalg.norm(nor, axis=1)[:, None]).astype(np.float32), idx.reshape(-1).astype(np.uint32)
bin_ = bytearray(); views = []; accs = []; meshes = []; nodes = []
def add(arr, target, comp, typ, mm=False):
    while len(bin_) % 4: bin_.append(0)
    off = len(bin_); bin_.extend(arr.tobytes()); views.append({"buffer": 0, "byteOffset": off, "byteLength": arr.nbytes, "target": target})
    a = {"bufferView": len(views) - 1, "componentType": comp, "count": int(arr.shape[0]), "type": typ}
    if mm: a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
for g, ks in groups.items():
    if not ks: continue
    Fg = F[np.isin(fl, ks)]; pos, nor, idx = normals(P, Fg)
    ip = add(pos, 34962, 5126, "VEC3", True); inn = add(nor, 34962, 5126, "VEC3"); ii = add(idx, 34963, 5125, "SCALAR")
    meshes.append({"name": g, "primitives": [{"attributes": {"POSITION": ip, "NORMAL": inn}, "indices": ii}]}); nodes.append({"name": g, "mesh": len(meshes) - 1})
while len(bin_) % 4: bin_.append(0)
J = {"asset": {"version": "2.0", "copyright": "HGU-55/P Pilot Helmet by Daniel (Printables 475861), CC BY-SA 4.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}],
     "nodes": nodes, "meshes": meshes, "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(bin_)}]}
js = json.dumps(J).encode(); js += b" " * ((4 - len(js) % 4) % 4)
with open(OUT, "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(bin_))); f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js); f.write(struct.pack("<II", len(bin_), 0x004E4942)); f.write(bin_)
print("wrote", OUT, round(len(bin_) / 1e6, 2), "MB")
