# narrator: Chatterbox with the owner's fixed voice; 3 takes a line, the one Whisper hears best (then the calmest pace) is kept.  vo.py <part> <parts>
import os,sys,json,re,torch,soundfile as sf,numpy as np,librosa
torch.set_num_threads(2)
from chatterbox.tts import ChatterboxTTS
from faster_whisper import WhisperModel
import jiwer
i,n=int(sys.argv[1]),int(sys.argv[2]); S=[l for l in json.load(open('script.json')) if not os.path.exists(f"vo/{l['key']}.wav") and l["key"] not in os.environ.get("SKIP","").split(",")][i::n]
m=ChatterboxTTS.from_pretrained('cpu'); w=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2)
norm=lambda s:re.sub(r'[^a-z0-9 ]','',s.lower().replace('1/3','one third').replace('5 ','five ').replace('4 ','four ').replace('6000','six thousand').replace('6,000','six thousand').replace('number 1','number one').replace('#1','number one').replace('-',' ')).split()
for l in S:
    best=None
    for k in range(3):
        torch.manual_seed(100*k+7); ex=l['ex']; x=m.generate(l['text'],audio_prompt_path='../../kit/orbi-narrator-voice.wav',exaggeration=ex,cfg_weight=max(.25,.5-.2*ex),temperature=.8).squeeze().numpy()
        x,_=librosa.effects.trim(x,top_db=38); seg,_=w.transcribe(librosa.resample(x,orig_sr=m.sr,target_sr=16000),language='en',word_timestamps=True); W=[(q.word.strip(),round(float(q.start),3),round(float(q.end),3)) for s in seg for q in s.words]
        e=jiwer.wer(' '.join(norm(l['text'])),' '.join(norm(' '.join(a[0] for a in W))) or '-'); print(l['key'],k,round(e,2),round(len(x)/m.sr,2),' '.join(a[0] for a in W),flush=True)
        if best is None or e<best[0]-.01: best=(e,x,W)
        if e==0 and k>=1: break
    sf.write(f"vo/{l['key']}.wav",best[1],m.sr); json.dump(best[2],open(f"vo/{l['key']}.json",'w'))
