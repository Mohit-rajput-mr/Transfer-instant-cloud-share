"""Replace frame ranges of a full render with a re-render of just those ranges.
usage: python3 splice.py raw.mp4 ranges_video.mp4 ranges.json total_frames out.mp4
ranges.json: [[a,b],...] in film frames, in the order they appear in ranges_video.mp4 (contiguous).
Each piece is cut by its own ffmpeg (low memory), encoded the same way, then joined with the concat demuxer (copy)."""
import json, os, subprocess, sys
raw, new, rj, n, out = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), sys.argv[5]
rg = json.load(open(rj)); m = []
for a, b in rg:
    if m and m[-1][1] == a: m[-1][1] = b
    else: m.append([a, b])
pieces, pos, k = [], 0, 0
for a, b in m:
    if a > pos: pieces.append((raw, pos, a))
    pieces.append((new, k, k + b - a)); k += b - a; pos = b
if pos < n: pieces.append((raw, pos, n))
tmp = out + ".parts"; os.makedirs(tmp, exist_ok=True); lst = []
for i, (src, a, b) in enumerate(pieces):
    p = os.path.join(tmp, f"p{i:02d}.mp4"); lst.append(p)
    ss = max(0.0, a / 25.0 - 2.0)   # seek near (input seek), then cut exactly by frame number
    off = round(ss * 25)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{ss:.3f}", "-i", src, "-vf",
                    f"trim=start_frame={a - off}:end_frame={b - off},setpts=PTS-STARTPTS", "-c:v", "libx264", "-preset", "medium",
                    "-crf", "15", "-pix_fmt", "yuv420p", "-r", "25", "-threads", "2", p], check=True)
    c = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames",
                        "-of", "csv=p=0", p], capture_output=True, text=True).stdout.strip().strip(",")
    print(i, src.split("/")[-1], a, b, "frames", c, "expected", b - a, flush=True)
open(os.path.join(tmp, "list.txt"), "w").write("".join(f"file '{os.path.abspath(p)}'\n" for p in lst))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", os.path.join(tmp, "list.txt"), "-c", "copy", out], check=True)
