# Download Freesound previews (HQ ogg) + their metadata (for credits).  FREESOUND_API_KEY=… python3 tools/freesound_get.py sounds/sources.json 255703 369482
# Files land in sounds/<id>.ogg next to the json. Credit every sound you use (author, licence, link) in sounds/CREDITS.md.
import json, os, sys, time, urllib.request
dst = sys.argv[1]; d = os.path.dirname(os.path.abspath(dst)); out = json.load(open(dst)) if os.path.exists(dst) else {}
KEY = os.environ.get("FREESOUND_API_KEY", ""); H = {"User-Agent": "GenericResearchClient/1.0", **({"Authorization": "Token " + KEY} if KEY else {})}
def get(u):
    while True:
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=90).read()
        except Exception as e: print("wait", e, flush=True); time.sleep(60)
for i in sys.argv[2:]:
    if i in out: continue
    s = json.loads(get(f"https://freesound.org/apiv2/sounds/{i}/?fields=id,name,username,license,url,duration,description,previews"))
    open(os.path.join(d, f"{i}.ogg"), "wb").write(get(s["previews"]["preview-hq-ogg"]))
    s["description"] = s["description"][:600]; s.pop("previews"); out[i] = s; json.dump(out, open(dst, "w"), indent=1)
    print(i, s["name"][:50], "|", s["username"], "|", s["license"], flush=True); time.sleep(6)
