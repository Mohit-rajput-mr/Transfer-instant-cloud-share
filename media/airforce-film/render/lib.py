# Blender (bpy 5.x) scene library for the Air Force One film: real glTF models at real-world scale, physical sky, terrain, Cycles settings.
import bpy, math, os, sys, json, random
import numpy as np
from mathutils import Vector, Matrix, Euler

HAZE_COL = (0.55, 0.70, 0.92, 1); HAZE_STR = 0.55
ASSETS = os.environ.get("AF_ASSETS", os.path.join(os.path.dirname(__file__), "assets"))
M = {"af1_len": 70.7, "kc135_len": 41.5}  # real-world lengths (m): VC-25A 231 ft 10 in; KC-135 136 ft 3 in

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene

def setup_render(sc, w=720, h=1280, spp=32, denoise=True):
    sc.render.engine = "CYCLES"; c = sc.cycles; c.device = "CPU"
    c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02; c.adaptive_min_samples = 8
    c.use_denoising = denoise; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"; c.denoising_prefilter = "ACCURATE"
    c.max_bounces = 6; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 4; c.volume_bounces = 1; c.caustics_reflective = False; c.caustics_refractive = False
    c.use_light_tree = True; c.light_sampling_threshold = 0.01; c.film_exposure = 1.0
    c.use_animated_seed = True
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGB"; sc.render.image_settings.compression = 5
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.view_settings.exposure = 0.0
    sc.render.use_motion_blur = False  # real motion blur is added per frame by sub-frame averaging in the driver when needed

def make_sky(sc, sun_elev=40, sun_rot=120, strength=1.0, altitude=4300, air=1.0, dust=1.0, haze=0.0):
    w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True; n = w.node_tree.nodes; n.clear()
    sk = n.new("ShaderNodeTexSky"); sk.sky_type = "MULTIPLE_SCATTERING"; sk.sun_elevation = math.radians(sun_elev); sk.sun_rotation = math.radians(sun_rot); sk.altitude = altitude; sk.air_density = air; sk.aerosol_density = dust; sk.ozone_density = 1.0; sk.sun_size = math.radians(0.545); sk.sun_intensity = 1.0
    bg = n.new("ShaderNodeBackground"); bg.inputs[1].default_value = strength; o = n.new("ShaderNodeOutputWorld")
    w.node_tree.links.new(sk.outputs[0], bg.inputs[0]); w.node_tree.links.new(bg.outputs[0], o.inputs[0])
    if haze > 0:
        vs = n.new("ShaderNodeVolumeScatter"); vs.inputs["Density"].default_value = haze; vs.inputs["Anisotropy"].default_value = 0.35; vs.inputs["Color"].default_value = (0.82, 0.9, 1.0, 1); w.node_tree.links.new(vs.outputs[0], o.inputs["Volume"])
    return sk, bg

def _fbm(x, y, oct=5, rid=False):
    s = np.zeros_like(x); a = 0.5; f = 1.0
    for i in range(oct):
        v = np.sin(x * f * 1.7 + np.cos(y * f * 1.3 + i)) * np.cos(y * f * 1.9 - np.sin(x * f * 0.8 + i * 2.1)) * 0.5 + 0.5
        s += a * (1 - abs(v * 2 - 1) if rid else v); f *= 2.07; a *= 0.5
    return s

def terrain(size=80000, n=420, peak=(-6000, 4000), base=-1500, seed=3):
    """Cascade-style heightfield (fbm + ridged mountains + one big glaciated stratovolcano). Z up, metres."""
    xs = np.linspace(-size / 2, size / 2, n); X, Y = np.meshgrid(xs, xs)
    d = np.hypot(X - peak[0], Y - peak[1]) / 9000.0
    cone = np.clip(1 - d, 0, 1) ** 1.55 * 4200
    H = base + _fbm(X / 7000, Y / 7000, 5) * 1100 + _fbm(X / 3400, Y / 3400, 6, True) * 800 * (0.35 + cone / 4200) + cone
    # valley floor haze: clamp to sea level for lakes
    verts = np.stack([X.ravel(), Y.ravel(), H.ravel()], 1)
    faces = []
    for j in range(n - 1):
        for i in range(n - 1):
            a = j * n + i; faces.append((a, a + 1, a + n + 1, a + n))
    me = bpy.data.meshes.new("terrain"); me.from_pydata(verts.tolist(), [], faces); me.update()
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new("terrain", me); bpy.context.scene.collection.objects.link(ob)
    # shader: altitude + slope -> forest / rock / snow, with fine noise breakup
    m = bpy.data.materials.new("terrain"); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; N.clear()
    out = N.new("ShaderNodeOutputMaterial"); pb = N.new("ShaderNodeBsdfPrincipled"); pb.inputs["Roughness"].default_value = 0.9
    pos = N.new("ShaderNodeNewGeometry"); sep = N.new("ShaderNodeSeparateXYZ"); L.new(pos.outputs["Position"], sep.inputs[0]); nrm = N.new("ShaderNodeSeparateXYZ"); L.new(pos.outputs["Normal"], nrm.inputs[0])
    noise = N.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 0.004; noise.inputs["Detail"].default_value = 12; noise.inputs["Roughness"].default_value = 0.6
    noise2 = N.new("ShaderNodeTexNoise"); noise2.inputs["Scale"].default_value = 0.05; noise2.inputs["Detail"].default_value = 8
    L.new(pos.outputs["Position"], noise.inputs["Vector"]); L.new(pos.outputs["Position"], noise2.inputs["Vector"])
    def ramp(stops):
        r = N.new("ShaderNodeValToRGB")
        for i, (p, c) in enumerate(stops):
            if i >= len(r.color_ramp.elements): r.color_ramp.elements.new(p)
            r.color_ramp.elements[i].position = p; r.color_ramp.elements[i].color = c
        return r
    # height -> colour
    hnorm = N.new("ShaderNodeMath"); hnorm.operation = "ADD"; L.new(sep.outputs["Z"], hnorm.inputs[0]); hnorm.inputs[1].default_value = 0
    hs = N.new("ShaderNodeMath"); hs.operation = "MULTIPLY"; L.new(hnorm.outputs[0], hs.inputs[0]); hs.inputs[1].default_value = 1 / 4400.0
    hn = N.new("ShaderNodeMath"); hn.operation = "ADD"; L.new(hs.outputs[0], hn.inputs[0]); L.new(noise.outputs["Fac"], hn.inputs[1]); hn2 = N.new("ShaderNodeMath"); hn2.operation = "SUBTRACT"; L.new(hn.outputs[0], hn2.inputs[0]); hn2.inputs[1].default_value = 0.5
    col = ramp([(0.0, (0.035, 0.07, 0.03, 1)), (0.22, (0.05, 0.10, 0.04, 1)), (0.40, (0.09, 0.10, 0.06, 1)), (0.52, (0.20, 0.19, 0.17, 1)), (0.60, (0.35, 0.33, 0.31, 1)), (0.66, (0.78, 0.8, 0.82, 1)), (0.75, (0.93, 0.95, 0.97, 1))])
    L.new(hn2.outputs[0], col.inputs[0])
    slope = N.new("ShaderNodeMath"); slope.operation = "SUBTRACT"; slope.inputs[0].default_value = 1.0; L.new(nrm.outputs["Z"], slope.inputs[1])
    rockmix = N.new("ShaderNodeMath"); rockmix.operation = "MULTIPLY"; L.new(slope.outputs[0], rockmix.inputs[0]); rockmix.inputs[1].default_value = 3.0
    rc = N.new("ShaderNodeMix"); rc.data_type = "RGBA"; L.new(rockmix.outputs[0], rc.inputs[0]); L.new(col.outputs["Color"], rc.inputs[6]); rc.inputs[7].default_value = (0.19, 0.17, 0.15, 1)
    br = N.new("ShaderNodeMix"); br.data_type = "RGBA"; L.new(noise2.outputs["Fac"], br.inputs[0]); br.inputs[0].default_value = 0.25; L.new(rc.outputs[2], br.inputs[6]); br.inputs[7].default_value = (0.5, 0.5, 0.5, 1)
    br.blend_type = "MULTIPLY"; L.new(noise2.outputs["Color"], br.inputs[7])
    L.new(br.outputs[2], pb.inputs["Base Color"])
    # aerial perspective: distance haze toward the horizon sky colour (Beer-Lambert, ~25 km visibility scale)
    cd = N.new("ShaderNodeCameraData"); dv = N.new("ShaderNodeMath"); dv.operation = "MULTIPLY"; L.new(cd.outputs["View Distance"], dv.inputs[0]); dv.inputs[1].default_value = -1 / 26000.0
    ex = N.new("ShaderNodeMath"); ex.operation = "EXPONENT"; L.new(dv.outputs[0], ex.inputs[0]); fg = N.new("ShaderNodeMath"); fg.operation = "SUBTRACT"; fg.inputs[0].default_value = 1.0; L.new(ex.outputs[0], fg.inputs[1])
    em = N.new("ShaderNodeEmission"); em.inputs["Color"].default_value = HAZE_COL; em.inputs["Strength"].default_value = HAZE_STR
    mx = N.new("ShaderNodeMixShader"); L.new(fg.outputs[0], mx.inputs[0]); L.new(pb.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0])
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.5; L.new(noise2.outputs["Fac"], bump.inputs["Height"]); L.new(bump.outputs[0], pb.inputs["Normal"])
    ob.data.materials.append(m); return ob

def load_glb(name, length=None, fwd_axis=None):
    """Import a glTF model, put it nose toward +X, up +Z, centred, scaled so its LENGTH equals the real aircraft length."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, name))
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(name + "_root", None); bpy.context.scene.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    bpy.context.view_layer.update()
    meshes = [o for o in new if o.type == "MESH"]
    def bounds():
        mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
        for o in meshes:
            for c in o.bound_box:
                v = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, v)); mx = Vector(map(max, mx, v))
        return mn, mx
    mn, mx = bounds(); size = mx - mn
    L_axis = 0 if size.x > size.y else 1
    if L_axis == 1: root.rotation_euler.z = math.radians(90 if (fwd_axis or "-y") == "-y" else -90)
    elif (fwd_axis or "") == "-x": root.rotation_euler.z = math.pi
    bpy.context.view_layer.update(); mn, mx = bounds(); size = mx - mn
    s = (length / size.x) if length else 1.0; root.scale = (s, s, s); bpy.context.view_layer.update(); mn, mx = bounds()
    ctr = (mn + mx) / 2; root.location -= ctr; bpy.context.view_layer.update()
    return root, meshes

def print_bounds(meshes, label):
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in meshes:
        for c in o.bound_box:
            v = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, v)); mx = Vector(map(max, mx, v))
    print(label, "L x W x H (m):", [round(v, 2) for v in (mx - mn)], "min", [round(v, 2) for v in mn], "max", [round(v, 2) for v in mx])

def camera(sc, loc, target, lens=50, roll=0.0):
    cam = bpy.data.objects.get("cam") or bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    if cam.name not in sc.collection.objects: sc.collection.objects.link(cam)
    sc.camera = cam; cam.data.lens = lens; cam.data.sensor_width = 36; pass
    cam.location = loc
    d = Vector(target) - Vector(loc); cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); cam.rotation_euler.rotate_axis("Z", roll)
    return cam
