"""Render frame ranges of a Blender film on Modal's graphics cards (next to, or instead of, the GitHub farm).
  MODAL_EXTRA_CA_CERT_FILE=/root/.ccr/ca-bundle.crt modal run media/kit/modal_render.py --film chernobyl-film --ranges "[[7133,7141]]" --out <dir>
Writes seg_<first>.mp4 + ov_*.json into --out, exactly like the farm. Needs `pip install 'modal[api-proxy-support]'` and a token in ~/.modal.toml (never in the repo).
Money: MAXC machines at most, LIMIT_S per job, no retries. FILM_CARD=none = 16 processor cores (no payment method needed); any graphics card needs a payment method on the account.
First real run 2026-12-31: 9 of 10 pieces in 4-7 min each (the farm needs 12-20), then Modal disabled the account mid-run: always keep the same ranges on the farm as a backup."""
import json, os, pathlib, subprocess, sys, time
import modal
FILM = os.environ.get("FILM", "chernobyl-film"); GPU = os.environ.get("FILM_CARD", "A10"); CORES = 16.0 if GPU == "none" else 4.0      # FILM_CARD=none: 16 processor cores instead (no payment method needed)
MAXC = 10; LIMIT_S = 1500
HERE = pathlib.Path(__file__).resolve(); SRC = HERE.parents[1] / FILM / "source" if len(HERE.parents) > 1 else pathlib.Path("/film")
image = (modal.Image.debian_slim(python_version="3.13")
         .apt_install("git", "ffmpeg", "libxrender1", "libxxf86vm1", "libxfixes3", "libxi6", "libxkbcommon0", "libsm6", "libgl1", "libegl1", "libgomp1")
         .pip_install("bpy==5.3.1", "pillow", "numpy", "opencv-python-headless", "OpenEXR"))
if modal.is_local():
    for f in ("fetch_assets.py", "models.json"):
        if (SRC / f).exists(): image = image.add_local_file(SRC / f, f"/film/{f}", copy=True)
    image = (image.run_commands("cd /film && python fetch_assets.py > fetch.log 2>&1 || (tail -n 30 fetch.log; exit 1); tail -n 3 fetch.log; du -sh assets")      # downloaded once, kept in the image
             .add_local_dir(SRC, "/film", ignore=["assets/**", "build/**", "__pycache__/**", "*.wav", "vo/*.wav", "fetch_assets.py", "models.json"]))
app = modal.App("film-render", image=image)
@app.function(gpu=None if GPU == "none" else GPU, cpu=CORES, memory=16384, timeout=LIMIT_S, max_containers=MAXC, retries=0, scaledown_window=2)
def render(script, a, b, rs, samples, fps, card):
    t0 = time.time(); os.chdir("/film"); env = dict(os.environ, FILM_FPS=str(fps), **({} if card == "none" else {"FILM_GPU": "OPTIX"}))
    r = subprocess.run([sys.executable, script, "frames", str(a), str(b), str(rs), str(samples)], env=env, capture_output=True, text=True)
    n = len(os.listdir("build/frames")) if os.path.isdir("build/frames") else 0
    if r.returncode or n != b - a: return a, None, {}, f"FAILED rc {r.returncode}, {n} of {b - a} frames\n" + (r.stdout + r.stderr)[-3000:]
    t1 = time.time(); subprocess.run([sys.executable, "comp.py", "build/frames", "build/ov", "build/comp", str(a), str(b)], check=True, env=env)
    out = f"/tmp/seg_{a:05d}.mp4"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", str(fps), "-start_number", str(a), "-i", "build/comp/%05d.png", "-frames:v", str(b - a), "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
                    "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-pix_fmt", "yuv420p", "-g", str(fps), out], check=True)
    ov = {p.name: p.read_text() for p in pathlib.Path("build/comp").glob("ov_*.json")}; g = [l for l in r.stdout.splitlines() if l.startswith(("GPU", "build"))]
    res = a, open(out, "rb").read(), ov, f"{b - a} frames, blender {t1 - t0:.0f} s, all {time.time() - t0:.0f} s {g}"
    subprocess.run("rm -rf build", shell=True); return res      # the next job on this machine starts clean
@app.local_entrypoint()
def main(ranges: str, out: str, film: str = FILM):
    c = json.load(open(SRC / "render.json")); os.makedirs(out, exist_ok=True); R = json.loads(ranges); t0 = time.time(); bad = 0
    for a, mp4, ov, msg in render.starmap([(c["script"], a, b, c["rs"], c["samples"], c["fps"], GPU) for a, b in R], order_outputs=False):
        print(f"{time.time() - t0:5.0f} s  {a}: {msg}", flush=True)
        if mp4 is None: bad += 1; continue
        d = os.path.join(out, f"modal-{a:05d}"); os.makedirs(d, exist_ok=True); open(os.path.join(d, f"seg_{a:05d}.mp4"), "wb").write(mp4); [open(os.path.join(d, k), "w").write(v) for k, v in ov.items()]
    if bad: sys.exit(f"{bad} job(s) failed")
