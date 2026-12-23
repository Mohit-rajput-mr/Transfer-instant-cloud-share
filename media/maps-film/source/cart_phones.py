# Drops 99 phones (71.5 x 147 x 7.8 mm, 170 g) into the handcart with Blender's rigid-body physics and saves where they come
# to rest -> cart_phones.json [[x, y, z, qw, qx, qy, qz], …] in the cart's own metres (maps.py build_cart). Run once.
import bpy, json, math, random
from mathutils import Euler, Vector as V
S = 0.0065; g = random.Random(99); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; bpy.ops.rigidbody.world_add(); sc.rigidbody_world.substeps_per_frame = 40; sc.rigidbody_world.solver_iterations = 60; sc.frame_end = 420; sc.rigidbody_world.point_cache.frame_end = 420
def bx(c, s, typ, rx=0.0, ry=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=(rx, ry, 0)); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); bpy.ops.rigidbody.object_add(type=typ); r = o.rigid_body; r.collision_shape = "BOX"; r.friction = 0.55; r.restitution = 0.05; r.use_margin = True; r.collision_margin = 0.0004; return o
x0, x1, y0, y1, z = [v * S for v in (-37.0, 68.0, -76.0, 101.0, 65.0)]; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
bx((cx, cy, z - 0.05), (x1 - x0 + 0.5, y1 - y0 + 0.5, 0.1), "PASSIVE")
for sx in (-1, 1): bx((cx + sx * ((x1 - x0) / 2 + 0.05 + 0.055), cy, z + 0.4), (0.1, y1 - y0 + 0.4, 1.0), "PASSIVE", 0, math.radians(14) * sx)   # the slatted sides lean outward
for sy in (-1, 1): bx((cx, cy + sy * ((y1 - y0) / 2 + 0.05 + (0.09 if sy < 0 else 0.02)), z + 0.4), (x1 - x0 + 0.6, 0.1, 1.0), "PASSIVE", -math.radians(12 if sy < 0 else 6) * sy, 0)
P = []
for i in range(99):   # let go screen up, a dozen at a time, each turned a little
    o = bx((g.uniform(x0 + 0.07, x1 - 0.07), g.uniform(y0 + 0.1, y1 - 0.1), z + 0.10 + 0.035 * i), (0.0715, 0.147, 0.0082), "ACTIVE"); o.rotation_euler = Euler((g.uniform(-0.25, 0.25), g.uniform(-0.25, 0.25), g.choice((0, math.pi / 2, math.pi)) + g.uniform(-0.5, 0.5))); o.rigid_body.mass = 0.17; o.rigid_body.angular_damping = 0.35; o.rigid_body.linear_damping = 0.1; P.append(o)
for f in range(1, 421): sc.frame_set(f)
out = []
for o in P:
    m = o.matrix_world; q = m.to_quaternion(); out.append([round(v, 5) for v in (*m.translation, *q)])
up = sum(V((0, 0, 1)).dot(o.matrix_world.to_3x3() @ V((0, 0, 1))) > 0.5 for o in P); zz = [p[2] for p in out]; print("face up", up, "z", min(zz) - z, max(zz) - z, "xy", min(p[0] for p in out), max(p[0] for p in out), min(p[1] for p in out), max(p[1] for p in out), "limits", x0, x1, y0, y1)
json.dump(out, open("cart_phones.json", "w"))
