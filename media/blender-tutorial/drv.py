# drives the real Blender GUI like a person (xdotool) and logs every move/click/key with wall-clock times
import subprocess, time, math, random, json, os
os.environ["DISPLAY"] = ":99"
random.seed(7)
LOG = []; POS = [960, 540]
def X(*a): subprocess.run(["xdotool", *map(str, a)], check=True)
def now(): return time.time()
def log(kind, **k): LOG.append(dict(t=now(), kind=kind, x=POS[0], y=POS[1], **k))
def wait(s): time.sleep(s)
def move(x, y, dur=None, arc=0.12):
    x0, y0 = POS; d = math.hypot(x - x0, y - y0)
    if d < 1: return
    dur = dur or (0.22 + 0.13 * math.log2(d / 12 + 1)) * random.uniform(0.9, 1.1)
    nx, ny = -(y - y0) / d, (x - x0) / d; bend = random.uniform(-arc, arc) * d
    cx, cy = (x0 + x) / 2 + nx * bend, (y0 + y) / 2 + ny * bend
    ov = random.uniform(0.0, 0.03)    # a small overshoot, then settle
    n = max(6, int(dur * 90)); t0 = now()
    for i in range(1, n + 1):
        u = i / n; s = 10 * u**3 - 15 * u**4 + 6 * u**5; s = s * (1 + ov * math.sin(math.pi * s))
        px = (1 - s)**2 * x0 + 2 * (1 - s) * s * cx + s * s * x; py = (1 - s)**2 * y0 + 2 * (1 - s) * s * cy + s * s * y
        POS[:] = [round(px), round(py)]; X("mousemove", POS[0], POS[1]); log("m")
        dt = t0 + dur * u - now()
        if dt > 0: time.sleep(dt)
    POS[:] = [x, y]; X("mousemove", x, y); log("m")
def click(btn=1, n=1):
    for _ in range(n): X("click", btn); log("click", b=btn); time.sleep(0.09)
def press(label, *keys, gap=0.13):
    log("key", label=label)
    for k in keys: X("key", k); time.sleep(gap * random.uniform(0.8, 1.25))
def typ(text, label=None):
    if label: log("key", label=label)
    for ch in text:
        X("key", {".": "period", "-": "minus", " ": "space"}.get(ch, ch)); time.sleep(random.uniform(0.07, 0.16))
def drag(btn, pts, dur):
    X("mousedown", btn); log("down", b=btn)
    for (x, y) in pts: move(x, y, dur / len(pts), arc=0.05)
    X("mouseup", btn); log("up", b=btn)
def mark(name, **k): log("mark", name=name, **k)
REC = None
def rec_start(out):
    global REC
    REC = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "x11grab", "-framerate", "30", "-draw_mouse", "0", "-use_wallclock_as_timestamps", "1", "-video_size", "1920x1080", "-i", ":99",
                            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "14", "-copyts", out], stdin=subprocess.PIPE)
    time.sleep(1.0); log("rec")
def rec_stop(logfile):
    log("end"); time.sleep(0.6); REC.stdin.write(b"q"); REC.stdin.flush(); REC.wait(); json.dump(LOG, open(logfile, "w"))
