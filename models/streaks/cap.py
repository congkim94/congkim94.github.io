# A soft black cap in washed twill, worn through in places. No logo.
from kit import *
import random; random.seed(4)
start()
cl=mat('cloth','#141416',.92,sheen=.1,bump=(120,.45),noise=(2.4,'#313134')); worn=mat('worn','#3c3c40',.95); th=mat('th','#0a0a0b',.8); dk=mat('dk','#050506',.95); fray=mat('fray','#59595e',.95)
S3=math.pi/3
# crown: y up, x front. It is soft, so it dents and leans a little
def crown(t,p,g=0):
    f=max(0,math.cos(t)); a=p*math.pi/2; rx=1.02+g; rz=.9+g; h=1.13+.05*f
    r=math.cos(a)**(.74-.12*f); q=((t/S3+.5)%1-.5)*S3; seam=1+.012*math.exp(-(q/.05)**2)*min(1,(1-p)*4)
    s=.028*math.sin(t*2.3+p*4)*math.sin(p*math.pi)+.02*math.sin(t*5+p*7+1)*math.sin(p*math.pi)+.012*math.sin(t*9-p*11)*math.sin(p*math.pi)
    return (rx*r*math.cos(t)*seam*(1+s),h*math.sin(a)**.97+g*math.sin(a),rz*r*math.sin(t)*seam*(1+s))
n=240;k=60
mesh_=mesh('crown',[crown(2*math.pi*i/n,min(j/k,.9995)) for i in range(n) for j in range(k+1)],[(i*(k+1)+j,((i+1)%n)*(k+1)+j,((i+1)%n)*(k+1)+j+1,i*(k+1)+j+1) for i in range(n) for j in range(k)],cl)
mesh_.modifiers.new('s','SOLIDIFY').thickness=.03
def run(f,n,m,l=.03,w=.007,skip=2):
    P=[Vector(f(i/n)) for i in range(n+1)]
    for i in range(0,n,skip): tube('s',[tuple(P[i]),tuple(P[min(i+1,n)])],w,m,smooth=False,res=1)
for q in range(6):
    t=q*S3
    for d in(-.06,.06): run(lambda u:crown(t+d/max(math.cos(u*1.42),.14),u*.94,.012),96,th)
    tube('ridge',[crown(t+.0,u/30*.95,.004) for u in range(31)],.012,cl,smooth=False,res=3)
    e=Vector(crown(t+S3/2,.62,.012)); o=(e-Vector((0,.45,0))).normalized(); R=o.to_track_quat('Z','Y')
    lathe('hole',[(0,.004),(.022,.004)],dk,16,e,R.to_euler())
    for i in range(26): a=2*math.pi*i/26; tube('eye',[tuple(e+R@Vector((r*math.cos(a),r*math.sin(a),z))) for r,z in((.02,.004),(.036,.016),(.056,.002))],.0055,th,res=1)
lathe('btn',[(0,.085),(.05,.08),(.088,.05),(.09,.015),(.075,0),(0,0)],cl,36,(0,1.15,0),(-math.pi/2,0,0))
tube('band',[crown(2*math.pi*i/90,0,.006) for i in range(90)],.02,cl,True)
# the brim, whose edge is eaten away in two places
def bite(u):
    b=0
    for c,w,d in((.4,.17,.11),(.0,.13,.07),(-.62,.06,.04)):
        x=abs(u-c)/w
        if x<1: b=max(b,d*(1-x**4)*(.75+.35*math.sin(u*140)+.2*math.sin(u*310)))
    return b
def bp(u,w,z,eaten=True):
    t=u*math.radians(66); x0,_,z0=crown(t,0); far=1.05*math.sqrt(max(0,1-abs(u)**2.15)); out=min(far*w,far-bite(u)) if eaten else far*w
    zz=z0*(1+.1*w*(1-abs(u)**3)); return (x0+out,-.02+z-.4*(zz/.95)**2*min(1,(out/.75)**1.5)-.05*w,zz)
def brim(name,nu,nw,z,t,m,eaten,shrink=1):
    v=[bp(-1+2*i/nu,j/nw*shrink,z,eaten) for i in range(nu+1) for j in range(nw+1)]
    o=mesh(name,v,[(i*(nw+1)+j,i*(nw+1)+j+1,(i+1)*(nw+1)+j+1,(i+1)*(nw+1)+j) for i in range(nu) for j in range(nw)],m); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=t; s.offset=0; return o
brim('brim',420,24,.012,.034,cl,True); brim('core',120,16,-.012,.02,dk,False,.985)
for w in(.5,.62,.74,.86): run(lambda u:bp(-.9+1.8*u,w,.032),110,th,w=.006)
def tuft(p,d,l,m=fray):
    q=Vector(p); d=Vector(d).normalized(); a=[q]
    for i in range(3): d=(d+Vector([random.uniform(-.5,.5) for _ in range(3)])).normalized(); q=q+d*l/3; a.append(q)
    tube('f',[tuple(x) for x in a],random.uniform(.0017,.0032),m,res=1)
for i in range(900):
    u=random.uniform(-.7,.6); b=bite(u)
    if b>.012: p=bp(u,1,random.uniform(.0,.03)); tuft(p,(1,random.uniform(-.3,.5),random.uniform(-.8,.8)),random.uniform(.02,.06),random.choice((fray,worn,worn)))
# worn all along its edge
tube('rub',[bp(-.97+1.94*i/160,1,.014) for i in range(161)],.011,worn,smooth=False,res=2)
# holes in the crown: the weave has gone, and threads go across
def hole(t0,p0,w,h,g=.018):
    at=lambda a,b,g_=g:crown(t0+a*w,p0+b*h,g_)
    ed=[(math.cos(2*math.pi*i/44)*(1+.16*math.sin(i*2.1)),math.sin(2*math.pi*i/44)*(1+.2*math.sin(i*1.7+1))) for i in range(44)]
    v=[at(0,0,.014)]+[at(a*r,b*r,.014) for r in(.35,.7,1) for a,b in ed]
    f=[(0,1+i,1+(i+1)%44) for i in range(44)]+[(1+k_*44+i,1+k_*44+(i+1)%44,45+k_*44+(i+1)%44,45+k_*44+i) for k_ in range(2) for i in range(44)]
    mesh('gone',v,f,dk)
    for i in range(17):
        b=-.9+1.8*i/16; c=math.sqrt(1-b*b); tube('th',[at(-c+2*c*j/8,b+random.uniform(-.03,.03),.02+random.uniform(0,.008)) for j in range(9)],.0032,random.choice((worn,fray)),res=1)
    for i in range(420):
        a,b=ed[random.randrange(44)]; p=Vector(at(a*random.uniform(.92,1.12),b*random.uniform(.9,1.15),.012)); q=Vector(at(a*.4,b*.4,.05)); tuft(p,(q-p)*random.choice((1,1,-.6))+Vector((0,0,.03)),random.uniform(.02,.05),random.choice((worn,worn,fray)))
hole(.8,.115,.2,.07); hole(2.0,.2,.1,.075)
e=group((0,0,0)); e.rotation_euler=(math.radians(21),math.radians(-44),0); shoot('cap',1.25,rim=2.4)
