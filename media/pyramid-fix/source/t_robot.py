from core import *; from robot import *
reset_core(); make_camera(); cl = coll("ROB"); build_robot(cl)
box("tbl", (0, 0.1, -0.02), (3, 3, 0.04), pbr("t", "wood_table_001", 0.9), cl); world(0.6, 1.0, 0, 0.45)
area_light("k", (0.8, 0.9, 0.9), (0, 0.15, 0), 0.5, 14, (1, 0.93, 0.85))
pose_robot(0, 0.5, 0.25); pose_snake(0.10, 0.7, -0.5, light=0.5)
for i, (p, g, f) in enumerate([((0.52, 0.78, 0.36), (0, 0.17, 0.06), 30), ((0.02, 0.86, 0.17), (0, 0.38, 0.09), 24), ((0.22, 0.10, 0.13), (0.05, 0.36, 0.08), 40)]): look(p, g, f); render_to(f"/tmp/claude-0/s/755306860853/scratchpad/pyr/rb{i}.png", 0.5, 24)
