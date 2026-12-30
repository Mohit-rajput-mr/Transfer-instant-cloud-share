# Watch a public YouTube video from just its link, through Google's Gemini API (words only, no frames).
#   python3 media/kit/yt_gemini.py <url> <length_seconds> <out_dir> [part_seconds=90] [fps=2]
#   python3 media/kit/yt_gemini.py <url> ask <out_dir> <start_s> <end_s> <fps> "question"     (closer look at one scene)
# The key is a network secret of the cloud environment (host generativelanguage.googleapis.com, header x-goog-api-key);
# the proxy adds it, nothing is stored here. Finished parts are kept, so run it again to fill gaps.
# Keep <out_dir> in the scratchpad: the transcript is someone else's work, for understanding only, never committed or reused.
import json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor

API = "https://generativelanguage.googleapis.com/v1beta/interactions"
MODELS = ["gemini-helium", "gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.6-flash"]  # busy (503) -> try the next
ASK = """This is the part from {a} to {b} of a longer YouTube video. Do not summarize and do not skip anything.
Write all times as m:ss of the FULL video (this part begins at {a}).
A) NARRATION: every spoken word in this part, word for word, one sentence per line, each with its start time.
B) SHOTS: every shot in order, a new entry at each cut or big camera change. For each: start-end time; type (3D animation,
real footage, photo, map, diagram, AI-looking image); what is on screen and what moves; camera angle and move; colours and
light; exact on-screen text, labels and arrows; sound effects and music; how it changes to the next shot."""

def ms(s): return f"{int(s)//60}:{int(s)%60:02d}"

def call(url, prompt, a, b, fps, tries=10):
    err = ""
    for t in range(tries):
        body = {"model": MODELS[t % len(MODELS)], "input": [{"type": "text", "text": prompt}, {"type": "video", "uri": url,
                "processing": {"type": "static", "start_offset": f"{a}s", "end_offset": f"{b}s", "fps": fps}}]}
        r = subprocess.run(["curl", "-s", "-m", "240", "-H", "content-type: application/json", "-d", json.dumps(body), API],
                           capture_output=True, text=True).stdout
        try: d = json.loads(r)
        except ValueError: d = {"error": {"message": "no answer"}}
        txt = "\n".join(c["text"] for s in d.get("steps", []) if s.get("type") == "model_output" for c in s["content"] if c.get("text"))
        if txt and d.get("status") == "completed": return txt, body["model"]
        err = str(d.get("error", {}).get("message") or d.get("status"))[:300]
        print(f"  {ms(a)} {body['model']}: {err}", flush=True)
        time.sleep(4 + 4 * t)
    raise SystemExit(f"{ms(a)} failed: {err}")

if __name__ == "__main__":
    url, L, out = sys.argv[1:4]
    os.makedirs(out, exist_ok=True)
    if L == "ask":
        print(call(url, sys.argv[7], int(sys.argv[4]), int(sys.argv[5]), float(sys.argv[6]))[0]); sys.exit()
    L = int(L); P = int(sys.argv[4]) if len(sys.argv) > 4 else 90; fps = float(sys.argv[5]) if len(sys.argv) > 5 else 2
    def part(a):
        b, f = min(a + P, L), f"{out}/part-{a:04d}.txt"
        if not os.path.exists(f):
            txt, m = call(url, ASK.format(a=ms(a), b=ms(b)), a, b, fps)
            open(f, "w").write(f"##### {ms(a)} to {ms(b)} ({m})\n{txt}\n"); print("ok", ms(a), m, len(txt), flush=True)
    todo = list(range(0, L, P))
    with ThreadPoolExecutor(3) as x: res = [x.submit(part, a) for a in todo]
    bad = [ms(a) for a, r in zip(todo, res) if r.exception()]
    done = sorted(f for f in os.listdir(out) if f.startswith("part-"))
    open(f"{out}/all.txt", "w").write("\n".join(open(f"{out}/{f}").read() for f in done))
    print("parts", len(done), "of", len(todo), "missing:", bad or "none")
