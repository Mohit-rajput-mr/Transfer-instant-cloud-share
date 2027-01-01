import json,soundfile as sf
from ramp import TE
S=json.load(open('script.json')); d={l['key']:sf.info(f"vo/{l['key']}.wav").duration for l in S}; at={'l1':.35}; at['l2']=at['l1']+d['l1']+.5; at['l3']=TE+.55; at['l4']=at['l3']+d['l3']+.65
json.dump(dict(lines=[dict(key=l['key'],text=l['text'],at=round(at[l['key']],2),dur=round(d[l['key']],3)) for l in S],duration=round(at['l4']+d['l4']+2.0,2)),open('lines.json','w'),indent=1); print(at,d)
