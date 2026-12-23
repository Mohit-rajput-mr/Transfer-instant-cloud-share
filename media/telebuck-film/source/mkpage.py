# The delivery page: media/artifact/telebuck-film.src.html + page.json (asset urls and sizes) + YOUTUBE.md -> media/artifact/telebuck-film.html
#   python3 mkpage.py [page.json] [out.html]
import json, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../.."); d = json.load(open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, "telebuck-film/source/page.json"))); d["yt"] = open(os.path.join(R, "telebuck-film/YOUTUBE.md")).read().strip()
h = open(os.path.join(R, "artifact/telebuck-film.src.html")).read(); open(sys.argv[2] if len(sys.argv) > 2 else os.path.join(R, "artifact/telebuck-film.html"), "w").write(h.replace("/*DATA*/null", json.dumps(d, ensure_ascii=False).replace("<", "\\u003c")))
