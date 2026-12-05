"""Earth from orbit in Cycles: real NASA day/night/cloud/water/topology maps, atmosphere (volume scatter), city lights, missiles, EMP."""
import bpy, math, os
import numpy as np
from mathutils import Vector

R = 6371.0  # km (scene units in the space shots are kilometres)
def ll(lat, lon, alt=0.0):
    a, o = math.radians(lat), math.radians(lon); k = R + alt
    return Vector((k * math.cos(a) * math.cos(o), -k * math.cos(a) * math.sin(o), k * math.sin(a)))
def unit(v): return Vector(v).normalized()

class Space:
    def __init__(self, sc, texdir):
        self.sc = sc; self.tex = texdir; self.objs = []
        col = bpy.data.collections.new("space"); sc.collection.children.link(col); self.col = col
        self._world(); self._earth(); self._clouds(); self._atmo(); self._sun(); self.base = list(self.objs); self._fx()

    def _link(self, ob):
        self.col.objects.link(ob); self.objs.append(ob)
        if hasattr(self, 'base'): ob.visible_shadow = False
        return ob
    def show(self, on):
        for o in self.objs: o.hide_render = (not on) or (o not in self.base)
        self.ring.hide_render = True

    def _img(self, n, name, nc="sRGB"):
        im = bpy.data.images.load(os.path.join(self.tex, name)); im.colorspace_settings.name = nc
        t = n.new("ShaderNodeTexEnvironment"); t.image = im; t.interpolation = "Cubic"; return t

    def _world(self):
        w = bpy.data.worlds.new("space"); w.use_nodes = True; n = w.node_tree.nodes; l = w.node_tree.links; n.clear()
        tc = n.new("ShaderNodeTexCoord"); v1 = n.new("ShaderNodeTexVoronoi"); v1.voronoi_dimensions = "3D"; v1.feature = "F1"; v1.inputs["Scale"].default_value = 420; v1.inputs["Randomness"].default_value = 1.0
        l.new(tc.outputs["Generated"], v1.inputs["Vector"])
        cr = n.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position = 0.0; cr.color_ramp.elements[1].position = 0.06
        cr.color_ramp.elements[0].color = (1, 1, 1, 1); cr.color_ramp.elements[1].color = (0, 0, 0, 1); l.new(v1.outputs["Distance"], cr.inputs[0])
        v2 = n.new("ShaderNodeTexVoronoi"); v2.voronoi_dimensions = "3D"; v2.feature = "F1"; v2.inputs["Scale"].default_value = 420; l.new(tc.outputs["Generated"], v2.inputs["Vector"])
        br = n.new("ShaderNodeMath"); br.operation = "POWER"; l.new(v2.outputs["Color"], br.inputs[0]) if False else None
        nz = n.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 90; l.new(tc.outputs["Generated"], nz.inputs["Vector"])
        mul = n.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; l.new(cr.outputs["Color"], mul.inputs[0]); l.new(nz.outputs["Fac"], mul.inputs[1])
        pw = n.new("ShaderNodeMath"); pw.operation = "POWER"; l.new(mul.outputs[0], pw.inputs[0]); pw.inputs[1].default_value = 1.2
        sc_ = n.new("ShaderNodeMath"); sc_.operation = "MULTIPLY"; sc_.inputs[1].default_value = 5.0; l.new(pw.outputs[0], sc_.inputs[0])
        tint = n.new("ShaderNodeMix"); tint.data_type = "RGBA"; tint.inputs["A"].default_value = (0.8, 0.88, 1.0, 1); tint.inputs["B"].default_value = (1.0, 0.92, 0.8, 1); l.new(nz.outputs["Fac"], tint.inputs["Factor"])
        em = n.new("ShaderNodeEmission"); l.new(tint.outputs["Result"], em.inputs["Color"]); l.new(sc_.outputs[0], em.inputs["Strength"])
        bg = n.new("ShaderNodeBackground"); bg.inputs["Strength"].default_value = 1.0
        # bg colour = star colour * brightness; emission shader is not allowed in world, use Background with colour scaled
        mx = n.new("ShaderNodeVectorMath"); mx.operation = "SCALE"; l.new(tint.outputs["Result"], mx.inputs[0]); l.new(sc_.outputs[0], mx.inputs["Scale"]); l.new(mx.outputs[0], bg.inputs["Color"])
        o = n.new("ShaderNodeOutputWorld"); l.new(bg.outputs[0], o.inputs[0]); self.world = w

    def _earth(self):
        sc = self.sc; bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128, radius=R); ob = bpy.context.object; ob.name = "earth"
        bpy.ops.object.shade_smooth(); self.col.objects.link(ob); sc.collection.objects.unlink(ob); self.objs.append(ob); self.earth = ob
        m = bpy.data.materials.new("earth"); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; l = nt.links; n.clear()
        out = n.new("ShaderNodeOutputMaterial"); pb = n.new("ShaderNodeBsdfPrincipled"); l.new(pb.outputs[0], out.inputs[0])
        tc = n.new("ShaderNodeTexCoord"); nrm = n.new("ShaderNodeVectorMath"); nrm.operation = "NORMALIZE"; l.new(tc.outputs["Object"], nrm.inputs[0])
        day = self._img(n, "earth-blue-marble.jpg"); night = self._img(n, "earth-night.jpg"); water = self._img(n, "earth-water.png", "Non-Color"); topo = self._img(n, "earth-topology.png", "Non-Color")
        for t in (day, night, water, topo): l.new(nrm.outputs[0], t.inputs["Vector"])
        gam = n.new("ShaderNodeGamma"); gam.inputs["Gamma"].default_value = 1.0; l.new(day.outputs["Color"], gam.inputs["Color"])
        sat = n.new("ShaderNodeHueSaturation"); sat.inputs["Saturation"].default_value = 1.18; sat.inputs["Value"].default_value = 1.0; l.new(gam.outputs[0], sat.inputs["Color"]); l.new(sat.outputs[0], pb.inputs["Base Color"])
        rg = n.new("ShaderNodeMapRange"); rg.inputs["From Min"].default_value = 0; rg.inputs["From Max"].default_value = 1; rg.inputs["To Min"].default_value = 0.72; rg.inputs["To Max"].default_value = 0.07
        sep = n.new("ShaderNodeSeparateColor"); l.new(water.outputs["Color"], sep.inputs[0]); l.new(sep.outputs[0], rg.inputs["Value"]); l.new(rg.outputs[0], pb.inputs["Roughness"])
        bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.6; bp.inputs["Distance"].default_value = 6.0
        l.new(topo.outputs["Color"], bp.inputs["Height"]); l.new(bp.outputs[0], pb.inputs["Normal"])
        # city lights: night map, only on the dark side, dimmed inside the EMP radius
        geo = n.new("ShaderNodeNewGeometry"); self.sundir = n.new("ShaderNodeCombineXYZ"); dt = n.new("ShaderNodeVectorMath"); dt.operation = "DOT_PRODUCT"
        l.new(geo.outputs["Normal"], dt.inputs[0]); l.new(self.sundir.outputs[0], dt.inputs[1])
        dk = n.new("ShaderNodeMapRange"); dk.inputs["From Min"].default_value = -0.02; dk.inputs["From Max"].default_value = 0.12; dk.inputs["To Min"].default_value = 1; dk.inputs["To Max"].default_value = 0; dk.clamp = True; l.new(dt.outputs["Value"], dk.inputs["Value"])
        self.burstv = n.new("ShaderNodeCombineXYZ"); bd = n.new("ShaderNodeVectorMath"); bd.operation = "DOT_PRODUCT"; l.new(nrm.outputs[0], bd.inputs[0]); l.new(self.burstv.outputs[0], bd.inputs[1])
        self.cosrad = n.new("ShaderNodeValue"); self.cosrad.outputs[0].default_value = 2.0  # >1: no dark area
        inside = n.new("ShaderNodeMath"); inside.operation = "GREATER_THAN"; l.new(bd.outputs["Value"], inside.inputs[0]); l.new(self.cosrad.outputs[0], inside.inputs[1])
        keep = n.new("ShaderNodeMath"); keep.operation = "SUBTRACT"; keep.inputs[0].default_value = 1.0; l.new(inside.outputs[0], keep.inputs[1])
        self.lights = n.new("ShaderNodeValue"); self.lights.outputs[0].default_value = 1.0
        m1 = n.new("ShaderNodeMath"); m1.operation = "MULTIPLY"; l.new(dk.outputs[0], m1.inputs[0]); l.new(keep.outputs[0], m1.inputs[1])
        m2 = n.new("ShaderNodeMath"); m2.operation = "MULTIPLY"; l.new(m1.outputs[0], m2.inputs[0]); l.new(self.lights.outputs[0], m2.inputs[1])
        m3 = n.new("ShaderNodeMath"); m3.operation = "MULTIPLY"; m3.inputs[1].default_value = 30.0; l.new(m2.outputs[0], m3.inputs[0])
        bw = n.new("ShaderNodeRGBToBW"); l.new(night.outputs["Color"], bw.inputs[0])
        mr2 = n.new("ShaderNodeMapRange"); mr2.inputs["From Min"].default_value = 0.10; mr2.inputs["From Max"].default_value = 0.55; mr2.clamp = True; l.new(bw.outputs[0], mr2.inputs["Value"])
        m4 = n.new("ShaderNodeMath"); m4.operation = "MULTIPLY"; l.new(m3.outputs[0], m4.inputs[0]); l.new(mr2.outputs[0], m4.inputs[1])
        pb.inputs["Emission Color"].default_value = (1.0, 0.72, 0.38, 1); l.new(m4.outputs[0], pb.inputs["Emission Strength"])
        ob.data.materials.append(m)

    def _clouds(self):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=192, ring_count=96, radius=R + 11); ob = bpy.context.object; ob.name = "clouds"; bpy.ops.object.shade_smooth()
        self.col.objects.link(ob); self.sc.collection.objects.unlink(ob); self.objs.append(ob)
        m = bpy.data.materials.new("clouds"); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; l = nt.links; n.clear()
        out = n.new("ShaderNodeOutputMaterial"); tc = n.new("ShaderNodeTexCoord"); nrm = n.new("ShaderNodeVectorMath"); nrm.operation = "NORMALIZE"; l.new(tc.outputs["Object"], nrm.inputs[0])
        t = self._img(n, "clouds.png", "sRGB"); l.new(nrm.outputs[0], t.inputs["Vector"])
        sep = n.new("ShaderNodeSeparateColor"); l.new(t.outputs["Color"], sep.inputs[0])
        mr = n.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.12; mr.inputs["From Max"].default_value = 0.85; mr.clamp = True; l.new(sep.outputs[0], mr.inputs["Value"])
        df = n.new("ShaderNodeBsdfDiffuse"); df.inputs["Color"].default_value = (0.95, 0.96, 0.98, 1); df.inputs["Roughness"].default_value = 0.9
        tr = n.new("ShaderNodeBsdfTransparent"); mx = n.new("ShaderNodeMixShader"); l.new(mr.outputs[0], mx.inputs["Fac"]); l.new(tr.outputs[0], mx.inputs[1]); l.new(df.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], out.inputs["Surface"])
        ob.data.materials.append(m)
        ob.visible_shadow = True

    def _atmo(self):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=R + 110); ob = bpy.context.object; ob.name = "atmosphere"; bpy.ops.object.shade_smooth()
        self.col.objects.link(ob); self.sc.collection.objects.unlink(ob); self.objs.append(ob); ob.visible_shadow = False
        m = bpy.data.materials.new("atmo"); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; l = nt.links; n.clear()
        out = n.new("ShaderNodeOutputMaterial"); vs = n.new("ShaderNodeVolumeScatter"); vs.inputs["Color"].default_value = (0.32, 0.58, 1.0, 1); vs.inputs["Density"].default_value = 0.00095; vs.inputs["Anisotropy"].default_value = 0.25
        l.new(vs.outputs[0], out.inputs["Volume"]); ob.data.materials.append(m)

    def _sun(self):
        sd = bpy.data.lights.new("sunS", "SUN"); sd.energy = 5.0; sd.angle = math.radians(0.53); ob = bpy.data.objects.new("sunS", sd); self._link(ob); self.sun = ob
        fd = bpy.data.lights.new("moonS", "SUN"); fd.energy = 0.0; fd.angle = math.radians(2.0); fd.color = (0.62, 0.76, 1.0); fo = bpy.data.objects.new("moonS", fd); self._link(fo); self.moon = fo

    def set_sun(self, lat, lon):
        d = unit(ll(lat, lon)); self.sun.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        # light travels FROM the sun TOWARD the earth: a sun light points along -Z; align -Z with -d
        self.sun.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        for i, c in enumerate(d): self.sundir.inputs[i].default_value = c

    def set_moon(self, lat, lon, e):
        self.moon.data.energy = e
        if e > 0: self.moon.rotation_euler = unit(ll(lat, lon)).to_track_quat("Z", "Y").to_euler()
    def set_lights(self, k): self.lights.outputs[0].default_value = k
    def set_dark(self, lat, lon, ang_deg):
        if ang_deg <= 0: self.cosrad.outputs[0].default_value = 2.0; return
        for i, c in enumerate(unit(ll(lat, lon))): self.burstv.inputs[i].default_value = c
        self.cosrad.outputs[0].default_value = math.cos(math.radians(ang_deg))

    # ---- effects: missile arcs, flashes, EMP shell, ground ring, route line, markers
    def _emit(self, name, col, st):
        m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); em = n.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*col, 1); em.inputs["Strength"].default_value = st
        o = n.new("ShaderNodeOutputMaterial"); m.node_tree.links.new(em.outputs[0], o.inputs[0]); return m

    def arc(self, a, b, apogee, N=200, width=9.0, mat=None, lift=0.0):
        pa, pb = unit(ll(*a)), unit(ll(*b)); om = math.acos(max(-1, min(1, pa.dot(pb)))); pts = []
        for i in range(N + 1):
            s = i / N; p = (pa * math.sin((1 - s) * om) + pb * math.sin(s * om)) / math.sin(om); pts.append(p * (R + lift + apogee * 4 * s * (1 - s)))
        cu = bpy.data.curves.new("arc", "CURVE"); cu.dimensions = "3D"; sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
        for p, c in zip(sp.points, pts): p.co = (*c, 1)
        cu.bevel_depth = width; cu.bevel_resolution = 1; cu.bevel_factor_end = 0.0; cu.use_fill_caps = True
        ob = bpy.data.objects.new("arc", cu); ob.data.materials.append(mat or self._emit("trail", (1.0, 0.72, 0.35), 10)); self._link(ob); ob.hide_render = True
        head = bpy.data.objects.new("head", None)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=width * 2.6); hd = bpy.context.object; self.sc.collection.objects.unlink(hd); hd.data.materials.append(self._emit("head", (1, 0.95, 0.8), 60)); self._link(hd); hd.hide_render = True
        return {"ob": ob, "head": hd, "pts": pts, "N": N}

    def arc_set(self, a, s):
        a["ob"].hide_render = s <= 0; a["ob"].data.bevel_factor_end = max(0.0, min(1.0, s))
        a["head"].hide_render = not (0 < s < 1); a["head"].location = a["pts"][min(a["N"], int(max(0, min(1, s)) * a["N"]))]

    def _fx(self):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1); fl = bpy.context.object; self.sc.collection.objects.unlink(fl); fl.data.materials.append(self._emit("flash", (1.0, 0.7, 0.35), 40)); self.flash = self._link(fl); fl.hide_render = True
        self.flashes = []
        for i in range(5):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1); f = bpy.context.object; self.sc.collection.objects.unlink(f); f.data.materials.append(self._emit("fl%d" % i, (1.0, 0.7, 0.35), 40)); self.flashes.append(self._link(f)); f.hide_render = True
        # EMP wavefront shell: fresnel glow
        m = bpy.data.materials.new("shell"); m.use_nodes = True; nt = m.node_tree; n = nt.nodes; l = nt.links; n.clear()
        lw = n.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.3; em = n.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (0.35, 0.72, 1.0, 1)
        pw = n.new("ShaderNodeMath"); pw.operation = "POWER"; l.new(lw.outputs["Facing"], pw.inputs[0]); pw.inputs[1].default_value = 2.0
        self.shell_amt = n.new("ShaderNodeValue"); self.shell_amt.outputs[0].default_value = 1.0
        ms = n.new("ShaderNodeMath"); ms.operation = "MULTIPLY"; l.new(pw.outputs[0], ms.inputs[0]); l.new(self.shell_amt.outputs[0], ms.inputs[1]); ms.inputs[1].default_value = 1.0
        mm = n.new("ShaderNodeMath"); mm.operation = "MULTIPLY"; mm.inputs[1].default_value = 6.0; l.new(ms.outputs[0], mm.inputs[0]); l.new(mm.outputs[0], em.inputs["Strength"])
        tr = n.new("ShaderNodeBsdfTransparent"); mx = n.new("ShaderNodeMixShader"); l.new(lw.outputs["Facing"], mx.inputs["Fac"]); l.new(em.outputs[0], mx.inputs[1]); l.new(tr.outputs[0], mx.inputs[2])
        o = n.new("ShaderNodeOutputMaterial"); l.new(mx.outputs[0], o.inputs[0])
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1); sh = bpy.context.object; self.sc.collection.objects.unlink(sh); sh.data.materials.append(m); self.shell = self._link(sh); sh.hide_render = True; sh.visible_shadow = False
        self.ring_mat = self._emit("ring", (0.45, 0.8, 1.0), 12)
        me = bpy.data.meshes.new("ring"); self.ring = bpy.data.objects.new("ring", me); self.ring.data.materials.append(self.ring_mat); self.col.objects.link(self.ring); self.ring.hide_render = True; self.ring.visible_shadow = False
        self.dots = []

    def dot(self, lat, lon, r=14.0, col=(1, 1, 1), st=30):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=r); d = bpy.context.object; self.sc.collection.objects.unlink(d); d.data.materials.append(self._emit("dot", col, st)); self._link(d); d.location = ll(lat, lon, 2); d.hide_render = True; return d

    def set_ring(self, lat, lon, ang_deg, width_deg, on=True):
        """thin band on the surface at angular distance ang_deg from (lat, lon)"""
        if not on or ang_deg <= 0.01: self.ring.hide_render = True; return
        c = unit(ll(lat, lon)); up = Vector((0, 0, 1)); e = c.cross(up)
        if e.length < 1e-3: e = Vector((1, 0, 0))
        e.normalize(); nn = c.cross(e); nn.normalize(); M = 192; verts = []; faces = []
        for r_, off in ((ang_deg - width_deg / 2, 0), (ang_deg + width_deg / 2, 1)):
            th = math.radians(r_)
            for i in range(M):
                a = 2 * math.pi * i / M; d = c * math.cos(th) + (e * math.cos(a) + nn * math.sin(a)) * math.sin(th); verts.append(d * (R + 14))
        for i in range(M): j = (i + 1) % M; faces.append((i, j, M + j, M + i))
        me = self.ring.data; me.clear_geometry(); me.from_pydata([tuple(v) for v in verts], [], faces); me.update(); self.ring.hide_render = False
