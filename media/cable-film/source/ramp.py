# film seconds -> light seconds. Light in glass fibre: 204,000 km/s. The clock only ever slows light down by one smooth factor, printed on screen.
import math,json,os,numpy as np
V=2.04e8; _J=json.load(open(os.path.dirname(os.path.abspath(__file__))+'/tour.json')); TOTM=_J['total']*1000; TOT=TOTM/V
P=[(3.3,.045),(9.2,1.3e6),(13.5,3.6e6),(31.5,V)]; T0,T2=P[0][0],P[-1][0]
_K=[math.log(b[1]/a[1])/(b[0]-a[0]) for a,b in zip(P,P[1:])]; _S=[T0*P[0][1]]
for (a,v),(b,w),k in zip(P,P[1:],_K): _S.append(_S[-1]+(w-v)/k)
def speed(t):
    if t<=T0: return P[0][1]
    for (a,v),(b,w),k in zip(P,P[1:],_K):
        if t<b: return v*math.exp(k*(t-a))
    return V
def dist(t):   # metres
    if t<=T0: return max(t,0)*P[0][1]
    for (a,v),(b,w),k,s in zip(P,P[1:],_K,_S):
        if t<=b: return s+v*(math.exp(k*(t-a))-1)/k
    return _S[-1]+(t-T2)*V
TE=T2+(TOTM-_S[-1])/V
def film(m):   # metres -> film seconds
    if m<=_S[0]: return m/P[0][1]
    for (a,v),k,s,s1 in zip(P,_K,_S,_S[1:]):
        if m<=s1: return a+math.log(1+(m-s)*k/v)/k
    return T2+(m-_S[-1])/V
if __name__=='__main__': print('total',TOT,'TE',TE,[(t,round(dist(t)/1e3)) for t in (4,5,6,7,8,9,10,12,14,16,20,24,28,31.5)])
