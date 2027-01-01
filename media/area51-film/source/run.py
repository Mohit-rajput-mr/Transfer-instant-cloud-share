# The frame loop shared by every command: which shot is on, its state, the overlay dump, the render; plus the job server.
def state(t):
    OV.clear(); GROUPS.sort(key=lambda g: KT(g[0])); starts = [(0.0 if i == 0 else KT(k), fn) for i, (k, fn) in enumerate(GROUPS)]; first = min(KT(k) for k, _ in GROUPS); idx = max(i for i, (s, _) in enumerate(starts) if max(t, first) >= s)   # before the first word: the first shot this cut really has
    s0 = starts[idx][0]; s1 = min([s for s, _ in starts[idx + 1:] if s > s0] or [DUR]); W_["dof"] = None; NOW["t"] = t; NOW["s0"] = s0; reset_state(); starts[idx][1](t, s0, s1)
    cd = W_["cam"].data; cd.dof.use_dof = W_["dof"] is not None
    if cd.dof.use_dof: g, f_ = W_["dof"]; cd.dof.focus_distance = max(0.01, (W_["cam"].location - V(g)).length); cd.dof.aperture_fstop = f_
def line_t(spec):
    if "@" in spec: k, u = spec.split("@"); return FR(k, float(u))
    if "+" in spec and not spec[0].isdigit(): k, d = spec.split("+"); return KT(k) + float(d)
    return float(spec)
if __name__ == "__main__":
    argv = sys.argv[1:]; cmd = argv[0] if argv else "still"
    import time as _tm; _t0 = _tm.time(); build(); print("build", round(_tm.time() - _t0, 1), "s", flush=True)
    if cmd == "still":
        ts = [line_t(x) for x in argv[1].split(",")]; rs = float(argv[2]) if len(argv) > 2 else 0.5; smp = int(argv[3]) if len(argv) > 3 else 16
        for t in ts: _t1 = _tm.time(); state(t); dump_ov(t, os.path.join(OUT, f"still_{t:06.2f}.json")); render_to(os.path.join(OUT, f"still_{t:06.2f}.png"), rs, smp); print("frame", argv[1].split(",")[ts.index(t)], t, round(_tm.time() - _t1, 1), "s", flush=True)
    elif cmd == "frames":
        a, b = int(argv[1]), int(argv[2]); rs = float(argv[3]) if len(argv) > 3 else 1.0; smp = int(argv[4]) if len(argv) > 4 else 32
        os.makedirs(os.path.join(OUT, "frames"), exist_ok=True); os.makedirs(os.path.join(OUT, "ov"), exist_ok=True)
        _ej = json.load(open(os.path.join(ROOT, "edit.json"))) if os.path.exists(os.path.join(ROOT, "edit.json")) else {}; HID = [(p["t0"] + p.get("fade", 0.4) + 0.1, p["t1"] - p.get("fade", 0.4) - 0.1) for p in _ej.get("photos", [])]      # under a full photograph: one sample is enough
        for f in range(a, b): SMP = 1 if any(x < f / FPS < y for x, y in HID) else smp; state(f / FPS); dump_ov(f / FPS, os.path.join(OUT, "ov", f"{f:05d}.json")); render_to(os.path.join(OUT, "frames", f"{f:05d}.png"), rs, SMP)
    elif cmd == "serve":   # builds once, then runs every job file dropped in argv[1] (stills while the shots are being tuned)
        import glob as _g, traceback; d = argv[1]; open(os.path.join(d, "ready"), "w").close()
        while True:
            for p in sorted(_g.glob(os.path.join(d, "*.job"))):
                _q = p[:-4]; os.rename(p, _q + ".run"); log = open(_q + ".log", "w"); globals()["log"] = log
                try: exec(compile(open(_q + ".run").read(), _q, "exec"), dict(globals()))
                except Exception: log.write(traceback.format_exc())
                log.close(); os.rename(_q + ".run", _q + ".done")
            _tm.sleep(0.2)
