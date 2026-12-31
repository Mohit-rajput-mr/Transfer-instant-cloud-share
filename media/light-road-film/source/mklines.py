# line starts are pinned to the light clock (film second = light second - 0.70 + 12 at full speed)
import json, soundfile as sf
at=dict(l1=.4,l2=6.0,l3=12.0,l9=67.0,end=72.2)      # the narrator is silent for the whole real-time drive (owner: like the reference)
L=json.load(open('script.json')); o=[]
for l in L: d=sf.info(f"vo/{l['key']}.wav").duration; o.append(dict(key=l['key'],text=l['text'],at=at[l['key']],dur=round(d,3)))
for a,b in zip(o,o[1:]): 
    if a['at']+a['dur']+.15>b['at']: b['at']=round(a['at']+a['dur']+.3,2); print('moved',b['key'],b['at'])
json.dump(dict(sr=24000,lines=o,duration=round(o[-1]['at']+o[-1]['dur']+1.0,2)),open('lines.json','w'),indent=1); json.dump(dict(sr=24000,lines=o,duration=round(o[-1]['at']+o[-1]['dur']+1.0,2)),open('vo/lines.json','w'),indent=1); print([(q['key'],q['at'],round(q['at']+q['dur'],2)) for q in o])
