# camera moves frame by frame, without rendering: speed of the picture, jerks, distance to solid things
import sys; sys.argv=['x','none']
from gold import *
F=30; rows=[]; H['rc']=rc(V((.28,1.92,.02)))
for f in range(int(DUR*F)):
    t=f/F; i=seg(t); s=CUT[i][0]; k=herm(H['rc'] if s=='river' else CAM[i],t)
    if s=='globe': p=globe.ll(k[2],k[3],k[4]); g=globe.ll(k[0],k[1],.6); fv=k[5]
    else: p=V(k[:3]); g=V(k[3:6]); fv=k[6]
    rows.append((t,i,s,np.array(p),np.array((g-p).normalized()),fv,(g-p).length))
import collections; W_=collections.defaultdict(list); J_=collections.defaultdict(list)
for a,b,c in zip(rows,rows[1:],rows[2:]):
    if a[1]!=c[1]: continue
    w=math.degrees(math.acos(min(1,a[4]@b[4])))/b[5]*100; w2=math.degrees(math.acos(min(1,b[4]@c[4])))/c[5]*100; m=np.linalg.norm(b[3]-a[3])/b[6]*100; W_[b[1]].append((w,m,b[0])); J_[b[1]].append((abs(w2-w),b[0]))
for i in W_: print(i,CUT[i][0],'turn %%/frame max %.1f at %.1f'%max((x[0],x[2]) for x in W_[i]),'| move %% of distance max %.1f at %.1f'%max((x[1],x[2]) for x in W_[i]),'| jerk max %.2f at %.1f'%max(J_[i]))
for t,i,s,p,*_ in rows:
    if s=='paris' and i==6:
        q=p; r=max(abs(q[0]),abs(q[1])); o,w=paris.profile(max(0,q[2])); 
        if abs(abs(q[0])-o+w/2)<w/2+1.5 and abs(abs(q[1])-o+w/2)<w/2+1.5: print('IN LEG',round(t,2),q.round(1))
        if r<12.5 and q[2]<23: print('IN CUBE',t)
