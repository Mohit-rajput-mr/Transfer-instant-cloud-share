# Search Freesound for CC0 / CC BY sounds (commercial use OK).  Needs a free API key: https://freesound.org/apiv2/apply
#   FREESOUND_API_KEY=… python3 tools/freesound_search.py out.json "jawa 250" "two stroke motorcycle"
# (In a Claude cloud session the key can instead be a network secret injected by the proxy: then leave the variable unset.)
import json, os, sys, time, urllib.request, urllib.parse
F = 'license:("Creative Commons 0" OR "Attribution")'; KEY = os.environ.get("FREESOUND_API_KEY", "")
H = {"User-Agent": "GenericResearchClient/1.0", **({"Authorization": "Token " + KEY} if KEY else {})}
out = {}
for q in sys.argv[2:]:
    u = "https://freesound.org/apiv2/search/text/?" + urllib.parse.urlencode({"query": q, "filter": F, "page_size": 12, "sort": "downloads_desc",
         "fields": "id,name,license,duration,username,num_downloads,description"})
    while True:
        try: r = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=60).read()); break
        except Exception as e: print("wait", e, flush=True); time.sleep(60)
    out[q] = r["results"]; print("##", q, r["count"])
    for s in r["results"]: print("  ", s["id"], "|", s["name"][:50], "|", "CC0" if "zero" in s["license"] else "BY", "|", round(s["duration"]), "s |", s["username"][:12], "|", s["description"][:80].replace("\n", " "))
    time.sleep(7)
json.dump(out, open(sys.argv[1], "w"), indent=1)
