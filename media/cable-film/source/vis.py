from earth import *
tt=np.arange(6.5,TE,.05); v=NP([(lambda q:q[2]>.03 and 0<q[0]<1080 and 0<q[1]<1920)(proj(head(t),cam(t))) for t in tt]); print('on screen',v.mean().round(3),[(a,v[(tt>=a)&(tt<a+3)].mean().round(2)) for a in range(6,35,3)])
