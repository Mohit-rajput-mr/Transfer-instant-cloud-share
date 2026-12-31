# film seconds → light seconds (one place for the picture and the sound).
# Slow enough until 6.5 s to watch the light turn corners, then up to the real speed of light at 12 s, then real time.
import math, numpy as np
C=299792458.; P=[(1.5,100.),(6.5,5000.),(12.,C)]; T1,T2=P[0][0],P[-1][0]
_K=[math.log(b[1]/a[1])/(b[0]-a[0]) for a,b in zip(P,P[1:])]; _S=[P[0][0]*P[0][1]]
for (a,v),(b,w),k in zip(P,P[1:],_K): _S.append(_S[-1]+(w-v)/k)
S2=_S[-1]
def speed(t):
    if t<=T1: return P[0][1]
    for (a,v),(b,w),k in zip(P,P[1:],_K):
        if t<b: return v*math.exp(k*(t-a))
    return C
def dist(t):
    if t<=T1: return max(t,0)*P[0][1]
    for (a,v),(b,w),k,s in zip(P,P[1:],_K,_S):
        if t<=b: return s+v*(math.exp(k*(t-a))-1)/k
    return S2+(t-T2)*C
def clk0(t): return dist(t)/C
_t=np.linspace(0,T2,60001); _d=np.array([dist(a) for a in _t])/C
def film0(T): return float(T2+T-S2/C) if T>S2/C else float(np.interp(T,_d,_t))
