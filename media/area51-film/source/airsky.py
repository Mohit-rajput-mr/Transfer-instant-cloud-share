# The world of the outside shots: a physical sky for the altitude above the horizon, the baked cloud panorama (clouds.py) below it.
# The panorama is looked up through the cloud plane, so the clouds slide past with the right parallax when the airplane moves.
from core import *
SK = {}
def build_sky():
    sc = bpy.context.scene; w = bpy.data.worlds.new("air"); w.use_nodes = True; nt = w.node_tree; N = nt.nodes; N.clear(); L = nt.links
    def nd(t, **k):
        x = N.new(t)
        for a, b in k.items(): setattr(x, a, b)
        return x
    def ma(op, a, b=0.0, c=0.0, cl=False):
        x = nd("ShaderNodeMath", operation=op, use_clamp=cl)
        for i, z in enumerate((a, b, c)):
            if isinstance(z, (int, float)): x.inputs[i].default_value = z
            else: L.new(z, x.inputs[i])
        return x.outputs[0]
    def val(n, v): x = nd("ShaderNodeValue"); x.outputs[0].default_value = v; SK[n] = x.outputs[0]; return x.outputs[0]
    tc = nd("ShaderNodeTexCoord"); rot = nd("ShaderNodeVectorRotate", rotation_type="Z_AXIS"); L.new(tc.outputs["Generated"], rot.inputs["Vector"]); SK["rot"] = rot.inputs["Angle"]
    s = nd("ShaderNodeSeparateXYZ"); L.new(rot.outputs[0], s.inputs[0]); x, y, z = s.outputs
    hgt = val("h", 8.0); dn = ma("MAXIMUM", ma("MULTIPLY", z, -1.0), 0.0005); k = ma("DIVIDE", ma("MINIMUM", ma("DIVIDE", hgt, dn), 260.0), 1.0)
    fade = ma("SUBTRACT", 1.0, ma("DIVIDE", ma("MINIMUM", ma("DIVIDE", hgt, dn), 260.0), 260.0))         # far away nothing slides
    X = ma("ADD", ma("MULTIPLY", x, ma("DIVIDE", hgt, dn)), ma("MULTIPLY", val("sx", 0.0), fade)); Y = ma("ADD", ma("MULTIPLY", y, ma("DIVIDE", hgt, dn)), ma("MULTIPLY", val("sy", 0.0), fade))
    dist = ma("SQRT", ma("ADD", ma("MULTIPLY", X, X), ma("MULTIPLY", Y, Y))); el = ma("ARCTAN2", ma("MULTIPLY", hgt, 1.0), dist); below = ma("GREATER_THAN", ma("MULTIPLY", z, -1.0), 0.0006)
    el0 = ma("ARCSINE", z); elev = ma("ADD", ma("MULTIPLY", below, ma("MULTIPLY", el, -1.0)), ma("MULTIPLY", ma("SUBTRACT", 1.0, below), el0))
    u = ma("DIVIDE", ma("ARCTAN2", Y, X), 2 * math.pi); u = ma("FRACT", ma("ADD", u, 1.0)); H_ = math.radians(100); v = ma("DIVIDE", ma("ADD", elev, math.pi / 2), H_)
    cb = nd("ShaderNodeCombineXYZ"); L.new(u, cb.inputs[0]); L.new(v, cb.inputs[1])
    tx = nd("ShaderNodeTexImage", extension="EXTEND", interpolation="Cubic"); L.new(cb.outputs[0], tx.inputs["Vector"]); SK["pano"] = tx
    tx2 = nd("ShaderNodeTexImage", extension="EXTEND"); L.new(cb.outputs[0], tx2.inputs["Vector"]); SK["pano2"] = tx2
    m0 = nd("ShaderNodeMix", data_type="RGBA"); L.new(tx.outputs["Color"], m0.inputs["A"]); L.new(tx2.outputs["Color"], m0.inputs["B"]); L.new(val("mix2", 0.0), m0.inputs["Factor"])
    # what the metal mirrors and what lights the scene: a soft copy of the same clouds (a sharp one sparkles in the reflections)
    sf_ = nd("ShaderNodeTexImage", extension="EXTEND", interpolation="Cubic"); L.new(cb.outputs[0], sf_.inputs["Vector"]); SK["soft"] = sf_; lp = nd("ShaderNodeLightPath"); m9 = nd("ShaderNodeMix", data_type="RGBA"); L.new(sf_.outputs["Color"], m9.inputs["A"]); L.new(m0.outputs["Result"], m9.inputs["B"]); L.new(lp.outputs["Is Camera Ray"], m9.inputs["Factor"]); m0 = m9
    sq = nd("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY"); sq.inputs["Factor"].default_value = 1; L.new(m0.outputs["Result"], sq.inputs["A"]); L.new(m0.outputs["Result"], sq.inputs["B"])
    sc2 = nd("ShaderNodeVectorMath", operation="SCALE"); L.new(sq.outputs["Result"], sc2.inputs[0]); L.new(val("pk", 2.0), sc2.inputs["Scale"])
    sky = nd("ShaderNodeTexSky"); sky.sky_type = "MULTIPLE_SCATTERING"; sky.sun_disc = False; SK["sky"] = sky; L.new(rot.outputs[0], sky.inputs["Vector"]) if "Vector" in sky.inputs else None
    sc3 = nd("ShaderNodeVectorMath", operation="SCALE"); L.new(sky.outputs[0], sc3.inputs[0]); L.new(val("sk", 0.12), sc3.inputs["Scale"])
    # the panorama ends in haze at its horizon line; a few degrees of blend hide the join
    hz = val("hz", -0.061); bl = nd("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP"); L.new(z, bl.inputs["Value"]); L.new(ma("SUBTRACT", hz, 0.006), bl.inputs["From Min"]); L.new(ma("ADD", hz, 0.001), bl.inputs["From Max"])
    hzc = nd("ShaderNodeRGB"); SK["hzc"] = hzc.outputs[0]; gl = nd("ShaderNodeMapRange", interpolation_type="SMOOTHERSTEP"); L.new(z, gl.inputs["Value"]); L.new(ma("SUBTRACT", hz, 0.01), gl.inputs["From Min"]); L.new(ma("ADD", hz, val("hzw", 0.10)), gl.inputs["From Max"])
    m1 = nd("ShaderNodeMix", data_type="RGBA"); L.new(gl.outputs[0], m1.inputs["Factor"]); L.new(hzc.outputs[0], m1.inputs["A"]); L.new(sc3.outputs[0], m1.inputs["B"])
    m2 = nd("ShaderNodeMix", data_type="RGBA"); L.new(bl.outputs[0], m2.inputs["Factor"]); L.new(sc2.outputs[0], m2.inputs["A"]); L.new(m1.outputs["Result"], m2.inputs["B"])
    bg = nd("ShaderNodeBackground"); L.new(m2.outputs["Result"], bg.inputs["Color"]); L.new(val("s", 1.0), bg.inputs["Strength"]); out = nd("ShaderNodeOutputWorld"); L.new(bg.outputs[0], out.inputs["Surface"])
    SK["world"] = w; w.cycles.sampling_method = "MANUAL"; w.cycles.sample_map_resolution = 512
    SK["sun"] = sun_light("airsun", (0, 0, -1), 4.0, (1, .95, .88), None, .6)
# name: altitude km, sun elevation, horizon haze colour, sky strength, sun strength + colour, haze band width above the horizon
SKIES = {"day": (12, 28, (.46, .60, .82), .11, 5.0, (1, .95, .87), .13), "gold": (12, 9, (.80, .55, .43), .13, 4.6, (1, .66, .36), .16), "dusk": (12, 28, (.30, .40, .60), .075, 5.0, (1, .90, .78), .16), "night": (12, 40, (.055, .08, .15), .006, .55, (.62, .74, 1.0), .12)}
def pano(n):
    p = os.path.join(ROOT, "geo", "pano", n + ".jpg"); im = bpy.data.images.load(p, check_existing=True); im.colorspace_settings.name = "Non-Color"; return im
def soft(n):
    k = n + "_soft"; im = bpy.data.images.get(k)
    if not im: im = pano(n).copy(); im.name = k; im.scale(300, 84)
    return im
def air(mood="day", name=None, az=0.0, move=(0, 0), h=8.0, s=1.0, alt=None, to=None, mix=0.0, sun=None):
    """Outside world: `az` turns the sun (deg from +x), `move` km flown over the clouds."""
    a, se, hz, sk, su, sc_, hw = SKIES[mood]; a = alt or a; sc = bpy.context.scene; sc.world = SK["world"]; SK["pano"].image = pano(name or {"dusk": "day"}.get(mood, mood)); SK["pano2"].image = pano(to) if to else SK["pano"].image; SK["mix2"].default_value = mix; SK["soft"].image = soft((to if to and mix > .5 else name) or {"dusk": "day"}.get(mood, mood))
    r = math.radians(az); SK["rot"].default_value = -r; c_, s_ = math.cos(-r), math.sin(-r); SK["sx"].default_value = move[0] * c_ - move[1] * s_; SK["sy"].default_value = move[0] * s_ + move[1] * c_; SK["h"].default_value = h
    T = SK["sky"]; T.altitude = a * 1000; T.sun_elevation = math.radians(se); T.sun_rotation = math.radians(90)      # the texture's sun at +x, like the panorama's
    SK["sk"].default_value = sk; SK["hzc"].default_value = (*hz, 1); SK["hz"].default_value = -math.sqrt(2 * a / 6371); SK["hzw"].default_value = hw; SK["s"].default_value = s
    d = V((math.cos(r) * math.cos(math.radians(se)), math.sin(r) * math.cos(math.radians(se)), math.sin(math.radians(se)))); L = SK["sun"]; L.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler(); L.data.energy = su * (s if sun is None else sun); L.data.color = sc_; L.hide_render = False; return d
