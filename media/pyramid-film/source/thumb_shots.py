# Job for "pyr.py serve": the layers of the thumbnails -> build/tl_*.png (see thumbs.py)
import bpy, math
from mathutils import Matrix, Vector as V
LL = {}
def lamp(n, loc, tgt, size, e, rgb):
    if n not in LL: LL[n] = area_light("th_" + n, loc, tgt, size, e, rgb, bpy.data.collections["ROB"])
    o = LL[n]; o.location = loc; o.rotation_euler = (V(tgt) - V(loc)).to_track_quat("-Z", "Y").to_euler(); o.data.energy = e; o.data.size = size; o.data.color = rgb
def begin(): reset_state(); [setattr(o.data, "energy", 0) for o in LL.values()]
def shoot(n, rs, smp, clear=False):
    sc = bpy.context.scene; sc.render.film_transparent = clear; sc.render.image_settings.color_mode = "RGBA" if clear else "RGB"; W_["cam"].data.dof.use_dof = False; render_to(os.path.join(OUT, f"tl_{n}.png"), rs, smp); sc.render.film_transparent = False; sc.render.image_settings.color_mode = "RGB"
def robot_hero(n, cam, tgt, f, rs, smp, u=0.3):
    begin(); show_only("ROB"); world(0.8, 1, 0, 0.25); EXP(0.2); robot_at(Matrix()); pose_robot(0, u, 1.6); y = ROB["y"][1]; print(ROB["y"], file=log)
    lamp("k", (0.9, y + 0.9, 0.9), (0, y, 0.08), 0.5, 14, (1, 0.90, 0.74)); lamp("r", (-0.9, y - 0.5, 0.7), (0, y, 0.08), 0.4, 26, (0.45, 0.70, 1.0)); lamp("w", (0.6, y - 0.9, 0.5), (0, y, 0.08), 0.3, 16, (1, 0.62, 0.25))
    look(V((cam[0], y + cam[1], cam[2])), V((tgt[0], y + tgt[1], tgt[2])), f); shoot(n, rs, smp, True)
robot_hero("robot1", (0.24, 0.40, 0.15), (0.0, -0.13, 0.088), 28, 0.9, 32)
robot_hero("robot3", (-0.13, 0.36, 0.11), (0.0, -0.05, 0.085), 30, 0.9, 32)
begin(); gz("dusk"); look(V((285, 201, 10)), V((8, -36, 112)), 42); shoot("pyramid", 1.0, 16)
begin(); tre(190, (0.5, 0.6, 1.9), 30); look(V((0.10, 1.9, 1.25)), V((0, 6.2, 1.0)), 46); shoot("gold", 1.0, 24)
