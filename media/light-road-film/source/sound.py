# music.wav + extra.wav, all synthesised. Every county the light finishes is one tick, every state one rising note (times from clock.json).
import json, wave, math, numpy as np
from scipy.signal import butter, sosfilt
SR=48000; J=json.load(open('lines.json')); N=int(SR*J['duration']); T=np.arange(N)/SR; TAU=2*np.pi; rng=np.random.default_rng(3); C=json.load(open('clock.json')); from ramp import film0 as film, speed
TE=film(C[-1][2])
bp=lambda x,a,b:sosfilt(butter(2,[a,b],'band',fs=SR,output='sos'),x); lp=lambda x,a:sosfilt(butter(2,a,'low',fs=SR,output='sos'),x); hz=lambda m:440*2**((m-69)/12)
mus=np.zeros((2,N)); fx=np.zeros((2,N))
def put(b,s,t,g=1.,pan=0.):
    i=int(t*SR); 
    if i<0 or i>=N: return
    s=s[:N-i]; b[0,i:i+len(s)]+=s*g*math.sqrt((1-pan)/2)*1.414; b[1,i:i+len(s)]+=s*g*math.sqrt((1+pan)/2)*1.414
def bell(f,d,dec): t=np.arange(int(d*SR))/SR; return (np.sin(TAU*f*t)+.4*np.sin(TAU*2.01*f*t)*np.exp(-t*3)+.15*np.sin(TAU*3.02*f*t)*np.exp(-t*7))*np.exp(-t*dec)*np.minimum(1,t/.004)
def pad(ms,a,b,g,cut,fi=.6,fo=.8):
    n=int((b-a)*SR); t=np.arange(n)/SR; x=np.zeros((2,n))
    for m in ms:
        for k,d in enumerate((-.06,.05)): f=hz(m+d); x[k]+=sum(np.sin(TAU*f*h*t+h*m)/h for h in range(1,7))
    e=np.minimum(1,t/fi)*np.minimum(1,(b-a-t)/fo); i=int(a*SR); n2=min(n,N-i)
    for k in (0,1): mus[k,i:i+n2]+=(lp(x[k],cut)*e*g/len(ms))[:n2]
# ---- music. slow part: one held chord that opens; full speed: D minor pulse, 120 bpm, ending in D major
pad([38,45,50],0,12.1,.30,420,1.5,.1); pad([57,62,65],4,12.1,.16,900,5,.1)
n=int(12*SR); t=T[:n]
for i in range(60):
    a=12-12*math.exp(-i*.075)
    if a<11.7: put(mus,bell(hz([62,65,69,72][i%4]),.5,9),a,.05+.05*a/12,.5*(-1)**i)
CH=[[38,57,62,65],[34,58,62,65],[41,57,60,65],[36,55,60,64]]; B=60/150.      # racing pulse, 150 bpm, dark synths; it opens up in the silent part
def saw(f,n,cut): t=np.arange(n)/SR; return lp(2*((f*t)%1)-1+2*((f*1.007*t)%1)-1,cut)
for k in range(int((TE-12)/B)+1):
    a=12+k*B; c=CH[(k//16)%4]; pr=min(1,(a-12)/(TE-12)); e=.8+.3*pr; brk=(k%64)>=60
    if a>=TE-.02: break
    if k%16==0: pad(c[1:],a,min(TE,a+16*B)+.05,.13,900+1900*pr,.15,.2)
    if not brk: tt=np.arange(int(.30*SR))/SR; put(mus,np.tanh(1.6*np.sin(TAU*np.cumsum(46+150*np.exp(-tt*42))/SR))*np.exp(-tt*11),a,.42*e)
    for j in range(4):
        q=a+j*B/4; n=int(.10*SR); nt=np.arange(n)/SR; m=c[0]+(0,12,0,7,0,12,10,12)[(k%2)*4+j]
        if j or brk: put(mus,saw(hz(m),n,500+2600*pr+500*math.sin(k*.4))*np.exp(-nt*22),q,.15*e,.15*(-1)**j)
        put(mus,saw(hz(c[1+(k*3+j)%3]+24),int(.05*SR),6500)*np.exp(-np.arange(int(.05*SR))/SR*60),q,.045*e,.7*math.sin(k*1.3+j*2))
        h=bp(rng.standard_normal(int(.03*SR)),8000,15000)*np.exp(-np.arange(int(.03*SR))/SR*130); put(mus,h,q,(.17 if j==2 else .07)*e,.25*(-1)**j)
    if k%2: h=bp(rng.standard_normal(int(.16*SR)),1100,6500)*np.exp(-np.arange(int(.16*SR))/SR*30); put(mus,h,a,.17*e)
pad([38,45,50,57,62,66],TE,J['duration'],.27,1500,.02,1.6)
for i,m in enumerate([62,66,69,74,78,81]): put(mus,bell(hz(m),3.,1.3),TE+i*.09,.10,(-1)**i*.4)
e=next(l['at'] for l in J['lines'] if l['key']=='end')-.35
for i,m in enumerate([74,78,81,86]): put(mus,bell(hz(m),2.,2),e+i*.08,.08)
# ---- effects. the beam: a hum that climbs with its real speed, then a steady rush of air
u=np.interp(T,np.linspace(0,12,400),[math.log(speed(x)/100)/math.log(299792458/100) for x in np.linspace(0,12,400)]); f=70*2**(u*4.6); ph=TAU*np.cumsum(f)/SR; g=np.minimum(1,T/.3)*(.35+.65*u)*(T<12); fx+=(np.sin(ph)+.5*np.sin(2.005*ph)+.25*np.sin(3.01*ph))*g*.034
x=rng.standard_normal(N); fx+=bp(x,300,2600)*np.where(T<12,(u**3)*.28,0); fx+=bp(x,500,3800)*np.clip((T-12)*4,0,1)*np.clip((TE-T)*8,0,1)*(.035+.012*np.sin(TAU*.4*T))
d=int(.9*SR); w=bp(rng.standard_normal(d),300,3000)*np.sin(np.linspace(0,np.pi,d))**2; put(fx,w,.05,.5,-.3)
for a,g in ((12.,1.),(TE,1.15)):
    tt=np.arange(int(1.6*SR))/SR; put(fx,np.sin(TAU*np.cumsum(38+110*np.exp(-tt*16))/SR)*np.exp(-tt*2.6),a,.62*g); put(fx,lp(rng.standard_normal(len(tt)),2600)*np.exp(-tt*5),a,.30*g)
# data ticks: one square blip per county (2,200-7,000 Hz, random like a terminal)
VO=[(l['at']-.1,l['at']+l['dur']+.1) for l in J['lines']]; talk=lambda q:any(a<q<b for a,b in VO)
for f_,a,b,x0,y0,mi in C:
    q=film(b)
    if q>9.5: n=int(.016*SR); tt=np.arange(n)/SR; put(fx,np.sign(np.sin(TAU*rng.choice([2200,2800,3500,4400,5600,7000])*tt))*np.exp(-tt*260),q,.026,max(-.85,min(.85,x0/2.4e6)))
def typing(a,n,g):      # a burst of keys / code scrolling by
    for i in range(n):
        q=a+i*.028+rng.uniform(0,.012); m=int(.02*SR); tt=np.arange(m)/SR; put(fx,bp(rng.standard_normal(m),1800,9000)*np.exp(-tt*300)+.35*np.sin(TAU*rng.uniform(900,1900)*tt)*np.exp(-tt*200),q,g*rng.uniform(.6,1),rng.uniform(-.7,.7))
def bullet(a,g,way):    # a shot flying past: crack, then a doppler whistle and air from one ear to the other; passes the ear at a
    d=.62; n=int(d*SR); tt=np.arange(n)/SR; u=tt-.24; f=1500-1050*np.tanh(u*9); w=np.exp(-(u*9)**2*np.where(u<0,1.6,.45)); x=(np.sin(TAU*np.cumsum(f)/SR)*.22+bp(rng.standard_normal(n),700,7500)*.9)*w; p=np.clip(np.tanh(u*7)*way,-1,1)*.95; i=int((a-.24)*SR)
    if i<0 or i+n>N: return
    fx[0,i:i+n]+=x*g*np.sqrt((1-p)/2)*1.4; fx[1,i:i+n]+=x*g*np.sqrt((1+p)/2)*1.4; m=int(.05*SR); put(fx,bp(rng.standard_normal(m),1500,12000)*np.exp(-np.arange(m)/SR*140),a-.02,g*.9,0)
st=[]
for i,c in enumerate(C):
    if i+1==len(C) or C[i+1][0][:2]!=c[0][:2]: st.append((film(c[2]),c[3]))
last=-9
for i,(q,x0) in enumerate(st):      # every finished state = one shot past the ear + a short synth stab that climbs
    if q-last>.25: bullet(q,.50,(-1)**i); last=q
    m=74+[0,3,5,7,10,12,15][i%7]; n=int(.22*SR); put(fx,saw(hz(m),n,5200)*np.exp(-np.arange(n)/SR*16),q,.07,(-1)**i*.4)
    if i%2==0 and q<TE-1.5: typing(q+.35,12,.10)
for a,g in ((.25,.35),(1.9,.35),(3.6,.4),(5.2,.4),(7.,.45),(8.6,.5),(10.,.55),(10.9,.6),(11.5,.7)): bullet(a,g*(.6 if talk(a) else 1),1 if g*20%2<1 else -1)
L2=json.load(open('legs.json'))      # the way to Alaska and Hawaii: a shot over the sea and back
for l in L2: bullet(film(l['T'][0])+.05,.8,-1 if not l['back'] else 1)
typing(.1,10,.08); typing(9.2,20,.07); typing(11.35,20,.12); n=int(1.1*SR); tt=np.arange(n)/SR; put(fx,bp(rng.standard_normal(n),900,9000)*(tt/1.1)**3,11.95-1.1,.5); n=int(.9*SR); tt=np.arange(n)/SR; put(fx,bp(rng.standard_normal(n),900,9000)*(tt/.9)**3,TE-.92,.5)
lift=1+.45*np.clip((T-7.3)/.4,0,1)*np.clip((TE+.05-T)/.05,0,1); mus*=lift; fx*=lift      # nobody talks: the drive takes over
def save(n,b): b=np.tanh(b); print(n,np.abs(b).max().round(2)); w=wave.open(n,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((b.T*32000).astype('<i2').tobytes()); w.close()
save('music.wav',mus*.85); save('extra.wav',fx)
json.dump({'events':[],'vo':{l['key']:l['at'] for l in J['lines']},'duration':J['duration']},open('events.json','w'))
