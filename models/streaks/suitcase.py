from kit import *
start()
sh=mat('shell','#b9b3a6',.33,.55,coat=.25); dk=mat('dark','#1d1d1e',.5); al=mat('al','#cfd0d2',.25,.95); wh=mat('wheel','#161617',.55); lea=mat('grip','#2a2623',.5)
W,H,D=3.7,5.2,2.1
slab('shellF',W,H,D*.485,.42,sh,(0,0,D*.255),.24,8,n=16); slab('shellB',W,H,D*.485,.42,sh,(0,0,-D*.255),.24,8,n=16)
slab('frame',W+.035,H+.035,.075,.43,al,(0,0,0),.02,3,n=16)
def rib(x):  # up the front and over both ends
    z=D*.5+.0; h=H/2; e=.27
    p=[(x,-h-.02,.25),(x,-h-.02,z-e)]+[(x,-h+e-e*math.cos(a)-.02,z-e+e*math.sin(a)) for a in [math.pi/2*i/6 for i in range(1,7)]]
    p+=[(x,-y,zz) for _,y,zz in p[::-1]]
    tube('rib',p,.048,sh,smooth=False,res=4)
for i in range(13): rib((i-6)*.243)
def srib(y,s):
    z=D*.5;h=W/2;e=.27
    tube('srib',[(s*(h+.0),y,.25),(s*(h+.0),y,z-.3)],.04,sh,smooth=False,res=3)
for i in range(17):
    for s in(1,-1): srib((i-8)*.262,s)
for sx in(1,-1):
    for sy in(1,-1): pass
for y in(1.15,-1.15): slab('latch',.16,.5,.3,.05,al,(W/2+.06,y,0),.03); slab('l2',.05,.3,.18,.03,dk,(W/2+.15,y,0),.01)
slab('sideh',.09,1.15,.2,.08,lea,(W/2+.16,0,0),.04,4)
for x in(-.95,.95):
    tube('pole',[(x,H/2-.1,-.5),(x,H/2+1.25,-.5)],.05,al,smooth=False); slab('sock',.3,.12,.3,.05,dk,(x,H/2+.05,-.5),.03)
slab('bar',2.25,.2,.26,.1,dk,(0,H/2+1.3,-.5),.07,5)
tube('toph',[(-.5,H/2+.02,.1),(-.42,H/2+.2,.1),(0,H/2+.23,.1),(.42,H/2+.2,.1),(.5,H/2+.02,.1)],.07,lea)
for x in(-1.4,1.4):
    for z in(.68,-.68):
        slab('fork',.34,.2,.36,.08,dk,(x,-H/2-.08,z),.04)
        for q in(-.09,.09): lathe('w',[(0,-.06),(.2,-.06),(.24,-.03),(.24,.03),(.2,.06),(0,.06)],wh,40,(x+q,-H/2-.29,z),(0,math.pi/2,0))
        lathe('hub',[(0,-.17),(.08,-.17),(.08,.17),(0,.17)],al,24,(x,-H/2-.29,z),(0,math.pi/2,0))
slab('plate',.5,.2,.03,.05,al,(0,1.75,D/2+.06),.012)
group((-13+27,-30,0)); shoot('suitcase',.9)
