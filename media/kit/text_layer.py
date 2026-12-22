# The text layer, laid on a finished film the way a video editor does it (owner 2026-12-22): the 3D render has no words in it;
# names, titles and captions live in <film>/source/text.json (+ vo/words.json for captions) and go on top here. To change a
# word: edit text.json, run this again (about a minute), done. Nothing is rendered again.
#   python3 media/kit/text_layer.py <clean.mp4> <film source dir> <out.mp4> [--audio score.wav] [--ov dir] [--crf 21]
#                                   [--from N] [--still T out.png] [--volume -1.2dB]
#   --ov: folder with the farm's ov_*.json (labels and counters that follow something in the picture)
#   --from N: leave frames before N alone (an older film whose first part already has its text in the picture)
import argparse, glob, json, multiprocessing as mp, os, subprocess, sys
import numpy as np
A = argparse.ArgumentParser(); A.add_argument("clean"); A.add_argument("src"); A.add_argument("out"); A.add_argument("--audio"); A.add_argument("--ov"); A.add_argument("--crf", default="21"); A.add_argument("--from", dest="first", type=int, default=0); A.add_argument("--still", nargs=2); A.add_argument("--volume", default="0dB"); A.add_argument("--preset", default="medium"); a = A.parse_args()
sys.path.insert(0, os.path.abspath(a.src)); import comp   # the film's own fonts, caption style and title style
CFG = json.load(open(os.path.join(a.src, "text.json"))); OV = {}
for f in glob.glob(os.path.join(a.ov, "**", "ov_*.json"), recursive=True) if a.ov else []: OV.update({int(k): v for k, v in json.load(open(f)).items()})
W, H, r = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height,r_frame_rate", "-of", "csv=p=0", a.clean], text=True).strip().split(",")[:3]
W, H = int(W), int(H); FPS = int(r.split("/")[0]) / int(r.split("/")[1])
def layer(f):
    """The text of frame f as (y0, y1, x0, x1, premultiplied colour, 1 - alpha), or None when nothing is written on it."""
    if f < a.first: return None
    t = f / FPS; it = [dict(k="title", **x) for x in CFG["titles"] if x["t0"] <= t < x["t1"]] + OV.get(f, []); cap = CFG.get("captions", True)
    if not it and not (cap and any(c[0] <= t < c[1] for c in comp.CH)): return None
    im = comp.draw(t, it, W, H, captions=cap); bb = im.getchannel("A").getbbox()
    if not bb: return None
    x0, y0, x1, y1 = bb; q = np.asarray(im.crop(bb), np.float32); al = q[..., 3:] / 255; return y0, y1, x0, x1, q[..., :3] * al, 1 - al
def put(fr, l):
    if l is not None: y0, y1, x0, x1, c, k = l; fr[y0:y1, x0:x1] = (fr[y0:y1, x0:x1] * k + c + 0.5).astype(np.uint8)
    return fr
if __name__ == "__main__":
    if a.still:
        f = round(float(a.still[0]) * FPS); raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-ss", f"{f / FPS + 0.002:.3f}", "-i", a.clean, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])
        from PIL import Image; Image.fromarray(put(np.frombuffer(raw, np.uint8).reshape(H, W, 3).copy(), layer(f))).save(a.still[1]); sys.exit()
    n = int(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", a.clean], text=True).strip().strip(","))
    rd = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-i", a.clean, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    au = ["-i", a.audio, "-af", f"volume={a.volume}", "-c:a", "aac", "-b:a", "192k", "-shortest"] if a.audio else []
    wr = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", r, "-i", "-", *au, "-c:v", "libx264", "-preset", a.preset, "-crf", a.crf, "-pix_fmt", "yuv420p", "-movflags", "+faststart", a.out], stdin=subprocess.PIPE)
    done = text = 0
    with mp.Pool(max(1, (os.cpu_count() or 2) - 1)) as pool:
        for l in pool.imap(layer, range(n), chunksize=2):
            raw = rd.stdout.read(W * H * 3)
            if len(raw) < W * H * 3: break
            wr.stdin.write(put(np.frombuffer(raw, np.uint8).reshape(H, W, 3).copy(), l).tobytes()); done += 1; text += l is not None
    wr.stdin.close(); rc = wr.wait(); print(f"{done} of {n} frames, text on {text}, {a.out}"); sys.exit(rc or (done != n))
