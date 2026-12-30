from room import *
import time
start(); t0 = time.time(); c = coll("ROOM"); build_room(c); load_mask(c); print("build", time.time() - t0, flush=True)
P = avatar("m1", "a", c, (-2.3, -2.1, 0), 60); redress(P, (.80, .78, .70)); load_clip("m_idle_look_around_01"); act(P, "m_idle_look_around_01", 1.0); mask_on(P, c); mask_tick(P)
RM["flash"].data.energy = 260; look((2.6, -3.0, 1.35), (-.1, -.3, .85), 42); render_to(os.path.join(OUT, "room_a.png"), .5, 24); print(time.time() - t0, flush=True)
aimlight(RM["flash"], (2.4, -2.5, 1.7), (0, -.3, .7)); RM["pop"].data.energy = 0; look((-.7, -2.7, .95), (.05, 0, .78), 40); render_to(os.path.join(OUT, "room_b.png"), .5, 24); print(time.time() - t0, flush=True)
