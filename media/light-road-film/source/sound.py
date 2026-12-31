# music.wav + extra.wav, all synthesised. Every county the light finishes is one tick, every state one rising note (times from clock.json).
import json, wave, math, numpy as np
from scipy.signal import butter, sosfilt
SR=48000; J=json.load(open('lines.json')); N=int(SR*J['duration']); T=np.arange(N)/SR; TAU=2*np.pi; rng=np.random.default_rng(3); C=json.load(open('clock.json')); K=math.log(299792458/100)/10.5; S2=(150+100*(math.exp(K*10.5)-1)/K)/299792458
film=lambda L: 12+L-S2 if L>S2 else (1.5+math.log(1+K*(L*299792458-150)/100)/K if L*299792458>150 else L*2997924.58); TE=film(C[-1][2])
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
CH=[[38,57,62,65],[34,58,62,65],[41,57,60,65],[36,55,60,64]]; B=.5
for k in range(int((TE-12)/B)+1):
    a=12+k*B; c=CH[(k//8)%4]; e=.75+.25*min(1,(a-12)/30)
    if a>=TE-.02: break
    if k%8==0: pad(c[1:],a,min(TE,a+8*B)+.05,.17,1100+500*(k//8%3),.15,.2)
    tt=np.arange(int(.42*SR))/SR; put(mus,np.sin(TAU*np.cumsum(44+95*np.exp(-tt*34))/SR)*np.exp(-tt*8),a,.40*e)
    for j in range(4):
        q=a+j*B/4; nt=np.arange(int(.16*SR))/SR; f=hz(c[0]+(12 if j%2 else 0)); put(mus,lp(np.sign(np.sin(TAU*f*nt)),700)*np.exp(-nt*18),q,.13*e); m=c[1+(k*4+j)%3]+12*(1+((k+j)%3==0)); put(mus,bell(hz(m),.35,13),q,.055*e,.6*math.sin(k+j))
    h=bp(rng.standard_normal(int(.05*SR)),7000,14000)*np.exp(-np.arange(int(.05*SR))/SR*80); put(mus,h,a+B/2,.16*e,.2)
    if k%2: h=bp(rng.standard_normal(int(.2*SR)),900,5200)*np.exp(-np.arange(int(.2*SR))/SR*24); put(mus,h,a,.13*e)
pad([38,45,50,57,62,66],TE,J['duration'],.42,1500,.02,1.6)
for i,m in enumerate([62,66,69,74,78,81]): put(mus,bell(hz(m),3.,1.3),TE+i*.09,.10,(-1)**i*.4)
e=next(l['at'] for l in J['lines'] if l['key']=='end')-.35
for i,m in enumerate([74,78,81,86]): put(mus,bell(hz(m),2.,2),e+i*.08,.08)
# ---- effects. the beam: a hum that climbs with its real speed, then a steady rush of air
u=np.clip((T-1.5)/10.5,0,1); f=70*2**(u*4.6); ph=TAU*np.cumsum(f)/SR; g=np.minimum(1,T/.3)*(.35+.65*u)*(T<12); fx+=(np.sin(ph)+.5*np.sin(2.005*ph)+.25*np.sin(3.01*ph))*g*.055
x=rng.standard_normal(N); fx+=bp(x,300,2600)*np.where(T<12,(u**3)*.28,0); fx+=bp(x,500,3800)*np.clip((T-12)*4,0,1)*np.clip((TE-T)*8,0,1)*(.035+.012*np.sin(TAU*.4*T))
d=int(.9*SR); w=bp(rng.standard_normal(d),300,3000)*np.sin(np.linspace(0,np.pi,d))**2; put(fx,w,.05,.5,-.3)
for a,g in ((12.,1.),(TE,1.15)):
    tt=np.arange(int(1.6*SR))/SR; put(fx,np.sin(TAU*np.cumsum(38+110*np.exp(-tt*16))/SR)*np.exp(-tt*2.6),a,.62*g); put(fx,lp(rng.standard_normal(len(tt)),2600)*np.exp(-tt*5),a,.30*g)
for f_,a,b,x0,y0,mi in C:          # 3,144 counties
    q=film(b)
    if q>10.5: n=int(.012*SR); tt=np.arange(n)/SR; put(fx,np.sin(TAU*(5200-min(mi,9000)*.38)*tt)*np.exp(-tt*420),q,.045,max(-.8,min(.8,x0/2.4e6)))
sc=[62,64,65,67,69,70,72]; st=[]; 
for i,c in enumerate(C):
    if i+1==len(C) or C[i+1][0][:2]!=c[0][:2]: st.append((film(c[2]),c[3]))
for i,(q,x0) in enumerate(st): m=sc[i%7]+12*(i//7)//2//6*12//12; m=62+[0,3,5,7,10,12,15,17,19,22,24][i*11//len(st)]; put(fx,bell(hz(m+12),.9,5),q,.10,max(-.7,min(.7,x0/2.4e6)))
def save(n,b): b=np.tanh(b); print(n,np.abs(b).max().round(2)); w=wave.open(n,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((b.T*32000).astype('<i2').tobytes()); w.close()
save('music.wav',mus*.9); save('extra.wav',fx)
json.dump({'events':[],'vo':{l['key']:l['at'] for l in J['lines']},'duration':J['duration']},open('events.json','w'))
