from kit import *
start()
cl=mat('cloth','#202022',.88,sheen=.35,bump=(160,.35,'weave')); br=mat('brim','#222224',.86,sheen=.35,bump=(160,.35,'weave')); th=mat('th','#3a3a3d',.8); dk=mat('dk','#0b0b0c',.9)
# crown: y up, x front
def crown(t,p,g=0):
    # p 0 at the band, 1 at the button; the front stands up straighter
    f=max(0,math.cos(t)); a=p*math.pi/2; rx=1.02+g; rz=.88+g; h=1.12+.1*f
    r=math.cos(a)**(.72-.2*f); seam=1-.009*math.exp(-(((t/(math.pi/3)+.5)%1-.5)/.03)**2)*math.sin(min(p*3,1)*math.pi/2)
    return (rx*r*math.cos(t)*seam,h*math.sin(a)**(.96)*1.0+g*math.sin(a)-.0,rz*r*math.sin(t)*seam)
n=144;k=36
v=[crown(2*math.pi*i/n,min(j/k,.9995)) for i in range(n) for j in range(k+1)]
f=[(i*(k+1)+j,((i+1)%n)*(k+1)+j,((i+1)%n)*(k+1)+j+1,i*(k+1)+j+1) for i in range(n) for j in range(k)]
o=mesh('crown',v,f,cl); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.03; displace(o,.5,.035)
for q in range(6):
    t=q*math.pi/3
    for d in(-.045,.045):
        pts=[crown(t+d/(max(math.cos(p*1.5),.12)),p,.012) for p in [i/24*.93 for i in range(25)]]
        for i in range(0,120):
            u=i/120*(len(pts)-1.01); a=int(u); w=u-a; A=pts[a];B=pts[a+1]; 
            if i%2==0: slab('st',.02,.008,.008,.003,th,tuple(x+(y-x)*w for x,y in zip(A,B)),.001,1,(0,math.atan2(-(B[2]-A[2]),B[0]-A[0]) ,math.atan2(B[1]-A[1],math.hypot(B[0]-A[0],B[2]-A[2]))),2)
    e=crown(t+math.pi/6,.63,.012); lathe('eye',[(.02,0),(.045,.0),(.045,.014),(.02,.016)],th,20,e,Vector(e).to_track_quat('Z','Y').to_euler())
lathe('btn',[(0,.055),(.05,.05),(.085,.02),(.09,0),(0,0)],cl,32,(0,1.12,0),(-math.pi/2,0,0))
# brim: grows out of the front of the band, curved down at its sides
def bp(u,w,z): # u -1..1 across, w 0..1 outwards
    t=u*math.radians(66); x0,_,z0=crown(t,0); far=1.02*math.sqrt(max(0,1-abs(u)**2.1)); x=x0+far*w*1.0; zz=z0*(1+.1*w*(1-abs(u)**3)); return (x,-.02+z-.36*(zz/.95)**2*min(1,(far*w/.75)**1.5)-.05*w,zz)
nu,nw=60,16;vv=[];ff=[]
for i in range(nu+1):
    for j in range(nw+1): vv.append(bp(-1+2*i/nu,j/nw,.0))
for i in range(nu):
    for j in range(nw): a=i*(nw+1)+j; ff.append((a,a+1,a+nw+2,a+nw+1))
b=mesh('brim',vv,ff,br); s=b.modifiers.new('s','SOLIDIFY'); s.thickness=.05; s.offset=0
for w in(.2,.36,.52,.68,.84,.95):
    tube('bs',[bp(-.97+1.94*i/50,w,.032) for i in range(51)],.007,th,res=2)
tube('band',[crown(2*math.pi*i/72,0,.004) for i in range(72)],.018,cl,True)
o=group((0,0,0)); o.rotation_euler=(math.radians(20),math.radians(-38),0); shoot('cap',1.15,rim=2.6)
