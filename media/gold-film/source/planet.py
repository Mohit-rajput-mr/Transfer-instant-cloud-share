# set 6: the Earth cut open like a watermelon. Crust, mantle, molten outer core, inner core; gold in all of it, most in the core.
from core import *
import land,river
ll=lambda la,lo,r=1.:V((math.cos(math.radians(la))*math.cos(math.radians(lo)),math.cos(math.radians(la))*math.sin(math.radians(lo)),math.sin(math.radians(la))))*r
OC,IC=.546,.192
def skin():
    q=NT('earthC'); t=q.n('TexImage',image=img(A('earth.jpg'))); t.interpolation='Cubic'; c=t.outputs[0]; s=q.n('SeparateColor'); q.l(c,s.inputs[0]); sea=q.math('GREATER_THAN',q.math('SUBTRACT',s.outputs[2],s.outputs[0]),.035); g=q.n('RGBToBW'); q.l(c,g.inputs[0]); lw=q.n('LayerWeight'); lw.inputs[0].default_value=.5; f=q.math('POWER',lw.outputs['Facing'],3.)
    q.set(Base_Color=q.mix(1.,c,(1.55,1.5,1.45),'MULTIPLY'),Roughness=q.math('SUBTRACT',.85,q.math('MULTIPLY',sea,.5)),Specular_IOR_Level=.3,Normal=q.bump(g.outputs[0],.55,.006),Emission_Color=(.16,.42,1.),Emission_Strength=q.math('MULTIPLY',f,.9)); return q.m
def facemat():
    q=NT('cutE'); pos=q.n('TexCoord').outputs['Object']; L=q.n('VectorMath',operation='LENGTH'); q.l(pos,L.inputs[0]); wob=q.math('MULTIPLY',q.math('SUBTRACT',q.noise(5.,5,.6,pos),.5),.030); r=q.math('ADD',L.outputs['Value'],wob); n1=q.noise(7.,8,.65,pos); n2=q.noise(26.,6,.65,pos)
    crust=q.math('GREATER_THAN',L.outputs['Value'],.982); hot=q.math('SUBTRACT',1.,q.math('DIVIDE',q.math('SUBTRACT',r,OC),.40,cl=True),cl=True); man=q.mix(n1,(.050,.018,.012),(.26,.085,.040)); man=q.mix(q.math('MULTIPLY',hot,.6),man,(.55,.13,.03)); core=q.math('LESS_THAN',r,OC); c=q.mix(core,man,q.mix(n2,(.42,.12,.012),(1.,.50,.09))); c=q.mix(crust,c,(.30,.20,.13))
    cr=q.math('SUBTRACT',1.,q.math('MULTIPLY',q.math('ABSOLUTE',q.math('SUBTRACT',q.noise(4.5,7,.62,pos),.5)),34.),cl=True); vein=q.math('MULTIPLY',cr,q.math('GREATER_THAN',q.noise(2.3,2,.5,pos),.46)); bits=land.gold_bits(q,q.math('GREATER_THAN',q.noise(3.,3,.5,pos),.40),70.,.20,pos); gd=q.math('MULTIPLY',q.math('MAXIMUM',q.math('GREATER_THAN',vein,.45),bits),q.math('SUBTRACT',1.,crust))
    em=q.math('ADD',q.math('MULTIPLY',core,q.math('ADD',.05,q.math('MULTIPLY',q.math('POWER',n2,4.),2.6))),q.math('MULTIPLY',q.math('MULTIPLY',hot,hot),q.math('MULTIPLY',q.math('POWER',n1,4.),2.)))
    q.set(Base_Color=q.mix(gd,c,GOLD),Metallic=q.math('MAXIMUM',gd,q.math('MULTIPLY',core,.55)),Roughness=q.mix(gd,(.75,.75,.75),(.24,.24,.24)),Emission_Color=(1.,.36,.05),Emission_Strength=q.math('MULTIPLY',em,q.val('hot',1.)),Normal=q.bump(q.math('ADD',n1,q.math('MULTIPLY',n2,.5)),.7,.012)); return q.m
def build(cl,gold):
    H={'half':[]}; sk=skin(); fm=facemat(); g_=NT('goldP'); g_.set(Base_Color=GOLD,Metallic=1.,Roughness=g_.math('ADD',.16,g_.math('MULTIPLY',g_.noise(30.,4,.6),.2)),Emission_Color=(1.,.50,.08),Emission_Strength=.22); gold=g_.m; R=random.Random(5); ng=[river.nugget(f'np{i}',1.,i+20,gold,.8) for i in range(7)]; off=-100.      # Africa and Europe look at the camera
    for top in (0,1):
        e=bpy.data.objects.new('half',None); cl.objects.link(e); sg=1 if top else -1; n,m=360,90; la=np.linspace(0,90,m+1)*sg; lo=np.linspace(-180,180,n+1); LA,LO=np.meshgrid(la,lo,indexing='ij'); a,b=np.radians(LA),np.radians(LO+off); P=np.stack([np.cos(a)*np.cos(b),np.cos(a)*np.sin(b),np.sin(a)],-1)
        if not top: P=P[::-1]; LA=LA[::-1]
        o=land.grid('hemi',P,sk,cl); uv=o.data.uv_layers.new(name='uv'); vi=np.zeros(len(o.data.loops),int); o.data.loops.foreach_get('vertex_index',vi); uv.data.foreach_set('uv',np.stack([LO/360+.5,LA/180+.5],-1).reshape(-1,2)[vi].astype(np.float32).ravel()); o.parent=e
        nr,na=420,720; r=np.linspace(.001,.9995,nr); th=np.linspace(0,2*np.pi,na+1); RR,TT=np.meshgrid(r,th,indexing='ij'); X,Y=RR*np.cos(TT),RR*np.sin(TT); rough=.016*land.nz(X,Y,1.+top,7.)+.007*land.nz(X,Y,3.+top,24.); rim=np.clip((1-RR)/.03,0,1); step=np.clip((RR-OC-.02*land.nz(X,Y,8.,4.))/.02,0,1); D=(rough*(.35+.65*step)+.030*(step-1))*rim      # the core lies a little lower than the mantle
        D=np.where(RR<IC,D-np.sqrt(np.clip(IC**2-RR**2,0,None)) if top else D,D); f=land.grid('face',np.stack([X,Y,-sg*D],-1)[::(-1 if not top else 1)],fm,cl); f.parent=e
        for k in range(1000):
            z=R.random(); rr=abs(R.gauss(0,.30)) if z<.72 else R.uniform(.5,.96)
            if rr>.96 or rr<IC+.02: continue
            an=R.uniform(0,6.283); s=R.choice((.004,.005,.007,.009,.012,.017,.025)) *(1.25 if rr<OC else .8); i=min(nr-1,int(rr*nr)); j=int(an/6.2832*na); o=inst('g',R.choice(ng),cl,(rr*math.cos(an),rr*math.sin(an),-sg*(D[i,j]+s*.25)),(R.random()*6,R.random()*6,R.random()*6),s); o.parent=e
        if not top: o=inst('inner',river.nugget('innerN',IC,31,gold,1.),cl,(0,0,-.03)); o.scale=(.92,)*3; o.parent=e; H['inner']=o
        H['half'].append(e)
    H['fly']=[]
    for k in range(260):
        an=R.uniform(0,6.283); rr=abs(R.gauss(0,.28)); o=inst('f',R.choice(ng),cl,(0,0,0),(R.random()*6,R.random()*6,R.random()*6),R.choice((.004,.006,.008,.011))); H['fly'].append((o,V((rr*math.cos(an),rr*math.sin(an),0)),V((R.gauss(0,.42),-R.uniform(.25,1.0),R.gauss(0,.55))),R.uniform(0,.5),R.uniform(-1.5,1.5)))
    kn=NT('knife'); kn.set(Base_Color=(0,0,0),Emission_Color=(1.,.62,.14),Emission_Strength=7.); H['knife']=[]
    for i in range(180): a,b=math.radians(i-180),math.radians(i-179); H['knife'].append(beams('kn',[((math.cos(a)*1.003,math.sin(a)*1.003,0),(math.cos(b)*1.003,math.sin(b)*1.003,0),.010)],kn.m,cl))
    st=NT('starP'); st.set(Base_Color=(0,0,0),Emission_Color=(.9,.94,1),Emission_Strength=1.4); G=[]
    for _ in range(1500): v=V((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized()*60; w=R.choice([.03,.04,.05,.09]); G.append((v,v+V((w,0,0)),w))
    beams('starsP',G,st.m,cl); sun('sunP',-128,40,3.0,(1.,.95,.88),cl,1.); sun('fillP',-60,-25,1.1,(.65,.78,1.),cl,40.); return H
def state(H,t,T):
    c0=T['cut']; u=(t-c0)/.75; op=S(c0+.7,c0+2.5,t); th=math.radians(45)*op
    for top,e in enumerate(H['half']):      # hinge at the back of the planet
        M=Matrix.Translation((0,1,0))@Matrix.Rotation(-th if top else th,4,'X')@Matrix.Translation((0,-1,0)); e.matrix_world=Matrix.Translation((0,0,(.012 if top else -.012)*op))@M
    for i,o in enumerate(H['knife']): o.hide_render=not(0<=u and i/180<u) or op>.12
    for o,p,v,d,sp in H['fly']:
        w=clamp((t-c0-1.0-d)/3.2); o.hide_render=w<=0; k=1-(1-w)**2.2; o.location=p*(1+.35*k)+v*k; o.rotation_euler.z=sp*t; o.rotation_euler.x=sp*t*.7
