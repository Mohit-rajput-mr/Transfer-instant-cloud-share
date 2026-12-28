import sys; which=sys.argv[1]
from core import *; from rooms import *; from robot import *
reset_core(); make_camera(); rb=coll("ROB"); robot.R["root"]=build_robot(rb); OUTD="/tmp/claude-0/s/755306860853/scratchpad/pyr/"; bpy.context.scene.view_settings.exposure=0.2; import time
def shot(n,p,g,f): t=time.time(); look(p,g,f); render_to(OUTD+n,0.5,16); print(n,round(time.time()-t,1))
if which=="q":
    cl=coll("Q"); build_queen(cl); build_team(cl); world(0,0,1,0.0); a=avatar("eng1","eng1",cl,(-0.62,-1.75,0),-60); b=avatar("eng2","eng2",cl,(1.6,-0.1,0),0); c=avatar("eng3","eng3",cl,(0.75,-1.75,0),60)
    act(a,"m_idle_breathe_01",3,loc=(-0.62,-1.55,0),rz=70); hold(a,"R",(-0.16,-1.45,1.62)); turn_head(a,(0,-2.3,1.5)); act(b,"f_sit_table_idle_neutral_01",3,loc=H["qt"]+V((0.05,0.60,0)),rz=0,sit=0.60); act(c,"m_idle_look_around_01",2,loc=(0.72,-1.95,0),rz=-60); turn_head(c,(0,-2.3,1.5))
    robot_at(Matrix.Translation((0,-1.55,HOLE.z)) @ Matrix.Rotation(math.pi,4,"Z")); pose_robot(0,0.3,1.0)
    shot("qc0.png",(-2.35,2.2,1.65),(0.55,-1.7,1.55),46); shot("qc1.png",(-0.75,-0.55,1.72),(0.02,-2.4,1.52),30); shot("qc2.png",(1.0,0.5,1.45),(0.0,-2.6,1.6),24)
else:
    cl=coll("L"); build_lab(cl); world(0,1,0,0.25); a=avatar("eng1","eng1",cl,(1.35,0.1,0),60); b=avatar("eng2","eng2",cl,(-1.4,1.0,0),0); act(a,"m_idle_look_around_01",2,loc=(1.45,0.35,0),rz=-80); act(b,"f_idle_look_around_01",1,loc=(-1.0,1.0,0),rz=10); turn_head(a,(0.55,0.4,1.4))
    robot_at(rig_matrix()); pose_robot(0.55,0.4,1.0)
    shot("lb0.png",(-1.0,-2.7,1.55),(0.35,0.2,1.15),40); shot("lb1.png",(1.15,-0.65,1.25),(0.55,0.33,1.22),34)
    robot_at(Matrix.Translation(H["bench"]+V((-0.12,-0.15,H["bz"]))) @ Matrix.Rotation(math.radians(-62),4,"Z")); pose_robot(0,0.4,0.0,led=0); shot("lb2.png",(-1.55,-0.75,1.18),(-1.42,0.12,0.95),36)
