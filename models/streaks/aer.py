# Aer Travel Pack 3, black: slim and soft, with rounded shoulders, a zip across the front and straps at the sides.
from kit import *
import random; random.seed(2)
start()
cl=mat('cloth','#1f2023',.82,sheen=.25,bump=(240,.35),noise=(3,'#2a2b2f')); sd=mat('side','#161719',.75,sheen=.2,bump=(240,.35),noise=(3,'#202124')); zp=mat('zip','#0e0f10',.6); hw=mat('hw','#2b2c2f',.4); pull=mat('pull','#3f4044',.6); web=mat('web','#131416',.85,bump=(160,.4)); line=mat('line','#0b0b0c',.9)
W,H=2.95,4.9
def shape(w,h,z=0,grow=0):
    """the outline: round above, narrower and cut off at its feet"""
    p=spline([(0,h/2),(w*.3,h/2-.015),(w*.43,h/2-.13),(w*.492,h/2-.45),(w*.5,h*.3),(w*.5,0),(w*.495,-h*.25),(w*.465,-h*.37),(w*.36,-h*.468),(w*.25,-h/2),(0,-h/2)],8)
    p=p+[(-x,y) for x,y in p[::-1][1:-1]]; return [(x*(1+grow/w),y*(1+grow/h),z) for x,y in p]
def body(name,rows,m,puff=0,wr=.05,seed=0):
    rings=[shape(W*w,H*h,z) for z,w,h in rows]
    if puff:
        z,w,h=rows[-1]
        for q in(.93,.84,.72,.56,.38,.2,.04): rings.append([(x*q,y*q,z+puff*(1-q**2.6)) for x,y,_ in shape(W*w,H*h)])
    o=loft(name,rings,m); subsurf(o,1); displace(o,.3,wr*.3); return displace(o,.9,wr)
body('back',[(-1.25,.9,.95),(-1.22,.95,.98),(-1.1,.985,.995),(-.6,1,1),(-.1,1,1),(.12,.985,.992),(.16,.97,.985)],sd,0,.1)
body('front',[(.1,.98,.985),(.16,.995,.998),(.42,.99,.992),(.64,.965,.978),(.78,.92,.95)],cl,.24,.17)
def around(z,r,m,g=0): tube('around',shape(W,H,z,g),r,m,True,False,4)
around(.13,.03,zp,.0); around(.2,.012,line,.02); around(-.42,.03,zp,.03); around(.7,.012,line,-.06)
top=lambda x,y:1.02-.17*abs(x/(W/2))**3.2-.08*max(0,abs(y)/(H/2)-.6)
# the zip across the front lies in a fold
zy=.2; pts=[(-1.24+2.48*i/30,zy+.004*math.sin(i*.5)) for i in range(31)]
tube('fold',[(x,y+.055,top(x,y)+.03) for x,y in pts],.03,cl); tube('zipf',[(x,y-.008,top(x,y)+.032) for x,y in pts],.022,zp); tube('under',[(x,y-.04,top(x,y)+.02) for x,y in pts],.016,line)
def zpull(x,y,z,l=.4,r=0,m=pull): slab('sl',.075,.1,.05,.02,hw,(x,y,z),.012); tube('pl',[(x,y-.04,z+.02),(x+math.sin(r)*l*.5,y-.04-l*.5,z+.045),(x+math.sin(r)*l,y-.04-l,z+.03)],.026,m)
zpull(-1.05,.17,1.0,.42,.05)
# soft pleats that run in from the corners
for s in(1,-1):
    for a,b in(((1.15,1.98),(.78,1.52)),((1.0,-1.92),(.66,-1.52))): tube('pleat',[(s*(a[0]+(b[0]-a[0])*t),a[1]+(b[1]-a[1])*t,top(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)+.012-.03*abs(t-.5)) for t in(0,.25,.5,.75,1)],.02,cl,radii=[.05,.6,1,.6,.05])
# straps and buckles at the sides, two handles, the pulls of the long zips
for s in(1,-1):
    for y in(1.5,-1.5):
        x=s*(W/2+.02)*(.985 if y<0 else .99); slab('strap',.035,.17,1.25,.012,web,(x,y,-.42),.01); slab('buckle',.09,.25,.32,.03,hw,(x+s*.03,y,-.45),.025); slab('slot',.03,.13,.1,.012,line,(x+s*.07,y,-.45),.005)
        ribbon('tail',[(x+s*.05,y,-.1),(x+s*.09,y-.12,.0),(x+s*.06,y-.32,.03)],.13,.02,web,up=True)
    tube('sideh',[(s*W/2,.62,-.6),(s*(W/2+.16),.5,-.6),(s*(W/2+.19),0,-.6),(s*(W/2+.16),-.5,-.6),(s*W/2,-.62,-.6)],.062,web)
ribbon('loop',[(W/2-.02,zy,.4),(W/2+.13,zy,.42),(W/2+.13,zy,.36),(W/2-.02,zy,.33)],.17,.025,web,up=True)
for i,(y,z,l) in enumerate(((-.55,.2,.5),(-.75,.17,.46),(-.95,.2,.4),(-.62,-.4,.42),(-.86,-.4,.38))): zpull(-W/2-.045,y,z,l,-.05+.04*i)
tube('top',[(-.5,H/2-.03,-.25),(-.4,H/2+.13,-.25),(0,H/2+.17,-.25),(.4,H/2+.13,-.25),(.5,H/2-.03,-.25)],.07,web)
for s in(1,-1): ribbon('shoulder',[(s*.5,H/2-.4,-1.2),(s*.75,H/2-.8,-1.5),(s*.95,.9,-1.62),(s*1.0,-.5,-1.5),(s*1.0,-1.6,-1.25)],.5,.12,sd,up=True)
group((11,33,0)); shoot('aer',1.35,rim=2.4)
