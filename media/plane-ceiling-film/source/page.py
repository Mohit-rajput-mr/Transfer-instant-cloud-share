"""Fill the download page. python3 page.py page.json -> media/artifact/pyramid-film.html"""
import json, sys, pathlib
h = pathlib.Path(__file__).resolve().parent; a = h.parent.parent / 'artifact'
d = json.load(open(sys.argv[1])); d['yt'] = (h.parent / 'YOUTUBE.md').read_text().split('\n', 2)[2]
s = (a / 'pyramid-film.src.html').read_text()
assert '/*DATA*/null' in s
(a / 'pyramid-film.html').write_text(s.replace('/*DATA*/null', json.dumps(d, ensure_ascii=False).replace('<', '\\u003c')))
