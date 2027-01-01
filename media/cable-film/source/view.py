# where the camera looks: one eastward turn after another, always in step with the light. shared by the route planner and the picture
import math,numpy as np
import os,json
K=[(0,37,-76),(9.5,38.5,-71),(13.6,45,-20),(16.5,44,-22),(19,44,2),(21.5,24,40),(24,8,100),(26.5,5,160),(29,8,232),(31.5,18,300),(35.25,22,372),(36.2,20,390)]
_f=os.path.join(os.path.dirname(os.path.abspath(__file__)),'view.json')
if os.path.exists(_f): K=json.load(open(_f))
def ll(la,lo): la,lo=math.radians(la),math.radians(lo); return np.array([math.cos(la)*math.cos(lo),math.cos(la)*math.sin(lo),math.sin(la)])
from scipy.interpolate import PchipInterpolator as Q
_a=Q([k[0] for k in K],[k[1] for k in K]); _o=Q([k[0] for k in K],[k[2] for k in K])
def target(t,TE=35.25): t=min(max(t,0),36.2); return ll(float(_a(t)),float(_o(t)))
