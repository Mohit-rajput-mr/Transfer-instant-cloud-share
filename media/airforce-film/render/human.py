"""Articulated human built from smooth ellipsoid segments (hips, knees, shoulders, elbows) — poses: stand / walk / run / sit."""
import bpy, math
from mathutils import Vector

def build(prim, mat, sc, parent, name, suit=(0.02, 0.02, 0.025), shirt=(0.85, 0.86, 0.9), hair=(0.05, 0.035, 0.03), skin=(0.6, 0.42, 0.32), h=1.78, tie=None):
    k = h / 1.78
    su = mat(name + "_suit", suit, 0.68, 0.0, 0.0); sh = mat(name + "_shirt", shirt, 0.72); sk = mat(name + "_skin", skin, 0.5); hr = mat(name + "_hair", hair, 0.55); shoe = mat(name + "_shoe", (0.025, 0.02, 0.02), 0.35)
    def E(n, parent_, loc): e = bpy.data.objects.new(name + n, None); sc.collection.objects.link(e); e.parent = parent_; e.location = loc; return e
    def ell(n, mt, loc, scale, par):
        o = prim("sphere", name + n, mt, loc, scale, (0, 0, 0), parent=par, r=1.0); return o
    root = E("_root", parent, (0, 0, 0)); pel = E("_pel", root, (0, 0, 0.93 * k))
    ell("_hip", su, (0, 0, 0.02 * k), (0.13 * k, 0.185 * k, 0.12 * k), pel)
    chest = E("_chest", pel, (0, 0, 0.12 * k))
    ell("_torso", su, (0, 0, 0.26 * k), (0.13 * k, 0.2 * k, 0.3 * k), chest)
    ell("_shirt", sh, (0.075 * k, 0, 0.42 * k), (0.06 * k, 0.07 * k, 0.15 * k), chest)
    if tie: ell("_tie", mat(name + "_tie", tie, 0.5), (0.115 * k, 0, 0.36 * k), (0.015 * k, 0.025 * k, 0.12 * k), chest)
    ell("_neck", sk, (0, 0, 0.58 * k), (0.045 * k, 0.045 * k, 0.07 * k), chest)
    head = E("_head", chest, (0, 0, 0.67 * k)); ell("_skull", sk, (0.01 * k, 0, 0.1 * k), (0.095 * k, 0.082 * k, 0.115 * k), head)
    ell("_hair", hr, (-0.012 * k, 0, 0.145 * k), (0.1 * k, 0.088 * k, 0.085 * k), head)
    ell("_nose", sk, (0.09 * k, 0, 0.09 * k), (0.02 * k, 0.015 * k, 0.03 * k), head)
    legs, arms = [], []
    for s in (1, -1):
        hip = E("_hipj%d" % s, pel, (0, 0.095 * k * s, 0))
        ell("_thigh%d" % s, su, (0, 0, -0.21 * k), (0.075 * k, 0.075 * k, 0.225 * k), hip)
        knee = E("_knee%d" % s, hip, (0, 0, -0.44 * k)); ell("_shin%d" % s, su, (0, 0, -0.21 * k), (0.058 * k, 0.058 * k, 0.225 * k), knee)
        ell("_foot%d" % s, shoe, (0.06 * k, 0, -0.455 * k), (0.12 * k, 0.05 * k, 0.04 * k), knee)
        legs.append((hip, knee))
        sho = E("_shoj%d" % s, chest, (0, 0.215 * k * s, 0.48 * k)); ell("_uarm%d" % s, su, (0, 0, -0.14 * k), (0.052 * k, 0.052 * k, 0.15 * k), sho)
        elb = E("_elbow%d" % s, sho, (0, 0, -0.29 * k)); ell("_farm%d" % s, su, (0, 0, -0.125 * k), (0.045 * k, 0.045 * k, 0.14 * k), elb)
        ell("_hand%d" % s, sk, (0, 0, -0.275 * k), (0.04 * k, 0.025 * k, 0.06 * k), elb)
        arms.append((sho, elb))
    return {"root": root, "pel": pel, "chest": chest, "head": head, "legs": legs, "arms": arms, "k": k}

def pose(H, kind="stand", ph=0.0, lean=0.0):
    k = H["k"]; pel = H["pel"]; ch = H["chest"]
    def rY(o, a): o.rotation_euler = (0, a, 0)
    pel.location = (0, 0, 0.93 * k); ch.rotation_euler = (0, 0.0, 0)
    if kind in ("walk", "run"):
        A = 0.55 if kind == "walk" else 0.95; KB = 0.7 if kind == "walk" else 1.5; AS = 0.45 if kind == "walk" else 0.9; EB = 0.35 if kind == "walk" else 1.3
        pel.location = (0, 0, (0.93 - 0.015 * abs(math.sin(ph))) * k if kind == "walk" else (0.93 - 0.05 * abs(math.sin(ph))) * k)
        ch.rotation_euler = (0, 0.04 if kind == "walk" else 0.2, 0)
        for i, (hip, knee) in enumerate(H["legs"]):
            p = ph + i * math.pi
            rY(hip, -A * math.sin(p)); rY(knee, KB * max(0.0, math.sin(p + 1.1)) + 0.05)
        for i, (sho, elb) in enumerate(H["arms"]):
            p = ph + i * math.pi + math.pi
            rY(sho, -AS * math.sin(p)); rY(elb, -EB * (0.5 + 0.5 * math.sin(p + 0.6)) - 0.1)
    elif kind == "sit":
        pel.location = (0, 0, 0.52 * k)
        for hip, knee in H["legs"]: rY(hip, -1.5); rY(knee, 1.5)
        for sho, elb in H["arms"]: rY(sho, -0.75); rY(elb, -1.0)
        ch.rotation_euler = (0, 0.05, 0)
    elif kind == "climb":
        pel.location = (0, 0, (0.93 - 0.02 * abs(math.sin(ph))) * k)
        for i, (hip, knee) in enumerate(H["legs"]):
            p = ph + i * math.pi; rY(hip, -0.9 * max(0.0, math.sin(p)) - 0.1); rY(knee, 1.1 * max(0.0, math.sin(p)))
        for i, (sho, elb) in enumerate(H["arms"]): rY(sho, -0.5); rY(elb, -0.4)
        ch.rotation_euler = (0, 0.18, 0)
    else:  # stand
        for hip, knee in H["legs"]: rY(hip, 0.0); rY(knee, 0.0)
        for sho, elb in H["arms"]: rY(sho, 0.05); rY(elb, -0.2)
    ch.rotation_euler.y += lean
