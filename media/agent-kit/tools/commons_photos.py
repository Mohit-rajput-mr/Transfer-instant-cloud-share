# Find free photos on Wikimedia Commons (CC0 / PD / CC BY / CC BY-SA only), politely (honours 429 Retry-After).
#   python3 tools/commons_photos.py outdir "Jawa 250 motorcycle" "Napier Deltic engine"
#   → outdir/candidates.json (title, licence, author, page) + outdir/<query#>_<n>.jpg thumbnails (480 px) to pick from.
# Photos are only for small credited cards/reference checks — never as film frames (films are all CGI).
import json, sys, time, urllib.request, urllib.parse, urllib.error, re, os
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); UA = {"User-Agent": "GenericResearchClient/1.0"}
def get(url):
    while True:
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code != 429: print("http", e.code, flush=True); return None
            w = int(e.headers.get("Retry-After") or 60) + 5; print("wait", w, flush=True); time.sleep(w)
        except Exception as e: print("err", e, flush=True); time.sleep(30)
FREE = re.compile(r"^(CC BY(-SA)? [0-9.]+|CC0|Public domain|PD.*)$", re.I)
res = {}
for qi, q in enumerate(sys.argv[2:]):
    r = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "generator": "search", "gsrsearch": q + " filetype:bitmap",
        "gsrnamespace": 6, "gsrlimit": 10, "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": 480, "format": "json"}))
    pages = sorted(json.loads(r or "{}").get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0)); res[q] = []
    for p in pages:
        ii = p["imageinfo"][0]; m = ii.get("extmetadata", {}); lic = m.get("LicenseShortName", {}).get("value", "").strip()
        if not FREE.match(lic): continue
        c = {"n": len(res[q]), "title": p["title"], "thumb": ii["thumburl"], "license": lic, "artist": re.sub("<[^>]+>", "", m.get("Artist", {}).get("value", "")).strip()[:90], "page": ii["descriptionurl"]}
        res[q].append(c); d = get(c["thumb"])
        if d: open(f"{OUT}/{qi}_{c['n']}.jpg", "wb").write(d)
        time.sleep(8)
    json.dump(res, open(f"{OUT}/candidates.json", "w"), indent=1); print(q, len(res[q]), flush=True); time.sleep(15)
