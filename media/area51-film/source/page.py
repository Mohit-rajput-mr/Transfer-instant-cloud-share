"""Fill the download page. python3 page.py page.json -> media/artifact/chernobyl-film.html"""
import json, sys, pathlib
h = pathlib.Path(__file__).resolve().parent; a = h.parent.parent / 'artifact'
d = json.load(open(sys.argv[1])); y = (h.parent / 'YOUTUBE.md').read_text(); g = lambda a, b: y.split(a, 1)[1].split(b, 1)[0].strip()   # only what is pasted, no notes to ourselves
d['yt'] = '\n\n'.join(['TITLE\n' + g('**Title:**', '\n'), 'DESCRIPTION\n' + g('**Description**', '**Tags:**'), 'TAGS\n' + g('**Tags:**', '\n'), 'PINNED COMMENT\n' + g('**Pinned comment:**', '\n'), 'SETTINGS\n' + g('**Settings:**', '\n')])
s = (a / 'chernobyl-film.src.html').read_text()
assert '/*DATA*/null' in s
(a / 'chernobyl-film.html').write_text(s.replace('/*DATA*/null', json.dumps(d, ensure_ascii=False).replace('<', '\\u003c')))
