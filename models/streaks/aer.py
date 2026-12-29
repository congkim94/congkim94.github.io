from kit import *
start()
cl=mat('cloth','#26272a',.72,sheen=.25,bump=(110,.4,'weave')); sd=mat('side','#1a1b1d',.6,sheen=.2,bump=(110,.4,'weave')); zp=mat('zip','#121315',.35,coat=.4); hw=mat('hw','#2d2e31',.35); pull=mat('pull','#4a4b4f',.5); pip=mat('piping','#111213',.6)
W,H=3.1,5.0
def body(name,w,h,z0,z1,m,sag,seed):
    rings=[];N=26
    for i in range(N+1):
        t=i/N; z=z0+(z1-z0)*t; e=math.sqrt(max(0,1-max(0,(t-.72)/.28)**2.4)) if sag>0 else 1
        ww=w*(.86+.14*e) if t>.72 else w; hh=h*(.93+.07*e) if t>.72 else h; r=[]
        for x,y in outline(ww,hh,.55,14):
            low=max(0,(-y/hh*2-.62)/.38); x*=1-.16*low**1.6 # narrower at its feet
            r.append((x,y,z))
        rings.append(r)
    # close the front as a soft cushion
    last=rings[-1]
    if sag>0:
        for q in(.9,.75,.55,.3,.05): rings.append([(x*q,y*q,z1+sag*(1-q*q)) for x,y,z in last])
    o=loft(name,rings,m); return displace(o,.8,.17)
body('back',W*.97,H*.98,-1.0,.12,sd,0,1); f=body('front',W,H,.2,.78,cl,.2,2)
def around(w,h,z,r,m,g=0,rad=.55):
    p=[]
    for x,y in outline(w+g,h+g,rad,14):
        low=max(0,(-y/h*2-.62)/.38); p.append((x*(1-.16*low**1.6),y,z))
    return tube('pipe',p,r,m,True,False,4)
around(W,H,.16,.075,zp,.01); around(W,H,.27,.035,pip,.05); around(W*.97,H*.98,-.35,.05,zp,.02); around(W,H,.68,.022,pip,-.02)
zf=.98
# the pocket across the front, with its flap
pk=[(-1.5+3.0*i/30,.12+.02*math.sin(i/4),zf-.2*(abs(i/15-1))**3.2-.0) for i in range(31)]
ribbon('zipf',[(x,y,z+.0) for x,y,z in pk],.13,.05,zp,smooth=False,up=True)
tube('flap',[(x,y+.09,z+.02) for x,y,z in pk],.05,cl)
def zpull(x,y,z,l=.42,r=0): slab('sl',.1,.12,.06,.02,hw,(x,y,z),.015); slab('pl',.085,l,.035,.03,pull,(x+math.sin(r)*l*.5,y-.08-l*.5,z+.03),.012,rot=(0,0,r))
zpull(-1.28,.06,zf+.0,.45,.05)
# darts at the corners
for s in(1,-1):
    for a,b in(((s*1.2,1.9),(s*.72,1.35)),((s*1.05,-2.0),(s*.5,-1.5))): tube('dart',[(a[0],a[1],.88),((a[0]+b[0])/2,(a[1]+b[1])/2,.95),(b[0],b[1],.965)],.005,pip)
# straps that hold it together at the sides
for s in(1,-1):
    for y in(1.55,-1.55):
        x=s*(W/2+.03)*(.93 if y<0 else 1); slab('strap',.06,.2,1.15,.02,pip,(x,y,-.38),.015); slab('buckle',.12,.29,.34,.04,hw,(x+s*.04,y,-.42),.03); slab('b2',.05,.16,.12,.02,pip,(x+s*.09,y,-.42),.01)
    tube('sideh',[(s*(W/2),.75,-.55),(s*(W/2+.28),.55,-.55),(s*(W/2+.3),0,-.55),(s*(W/2+.28),-.55,-.55),(s*(W/2),-.75,-.55)],.085,sd)
slab('loop',.3,.2,.05,.03,pip,(W/2+.1,.12,.35),.015)
for i,(y,z) in enumerate(((-.45,.2),(-.6,.18),(-.5,-.32),(-.72,-.32))): zpull(-W/2-.07,y,z,.42,-.06+.05*i)
tube('top',[(-.62,H/2-.05,-.2),(-.5,H/2+.22,-.2),(0,H/2+.3,-.2),(.5,H/2+.22,-.2),(.62,H/2-.05,-.2)],.09,sd)
for s in(1,-1): ribbon('shoulder',[(s*.6,H/2-.2,-1.0),(s*1.15,H/2-.7,-1.5),(s*1.45,.4,-1.75),(s*1.45,-1.2,-1.5),(s*1.1,-2.0,-1.0)],.55,.16,sd,up=True)
group((14,31,0)); shoot('aer',1.45,rim=2.6)
