"""Fill the download page. python3 page.py page.json -> media/artifact/chernobyl-film.html"""
import json, sys, pathlib
h = pathlib.Path(__file__).resolve().parent; a = h.parent.parent / 'artifact'
d = json.load(open(sys.argv[1])); d['yt'] = (h.parent / 'YOUTUBE.md').read_text().split('\n', 2)[2]
s = (a / 'chernobyl-film.src.html').read_text()
assert '/*DATA*/null' in s
(a / 'chernobyl-film.html').write_text(s.replace('/*DATA*/null', json.dumps(d, ensure_ascii=False).replace('<', '\\u003c')))
