# Guidi PL2, black: the zip runs down the front, the toe turns up, and there is a loop to pull it on.
from kit import *
start()
L=mat('leather','#1b1c1a',.4,coat=.25,bump=(9,.35),noise=(5,'#2d2d29')); sole=mat('sole','#11110f',.62,coat=.04,bump=(16,.35)); stack=[mat('stack%d'%i,a,b,coat=.22,bump=(26,.3),noise=(7,'#23221d')) for i,(a,b) in enumerate([('#0e0e0c',.42),('#161512',.5),('#0c0c0a',.38),('#181713',.52),('#100f0d',.44),('#0b0b0a',.7)])]; metal=mat('zip','#d2c39c',.28,.95); inn=mat('in','#0c0c0b',.9); th=mat('thread','#6b675a',.7)
K=240; c=lambda x,y:((x-480)/K,(450-y)/K)
# front (or upper) and back (or lower) point of each ring, as seen from the side, and its half width
T=[(380,38,48,98,78),(402,120,62,160,80),(410,220,88,250,80),(408,310,116,330,78),(406,370,122,390,78),(420,430,134,445,80),(455,475,118,490,86),(510,525,98,540,96),(560,572,82,600,103),(605,618,76,660,108),(640,640,92,712,110),(675,648,215,732,112),(710,648,340,764,120),(750,642,450,806,132),(790,630,550,842,142),(830,622,650,848,146),(872,628,740,832,140),(908,650,812,803,120),(934,676,870,770,90),(950,704,922,738,46)]
flat_=[(*c(a,b),*c(d,e),w/K) for a,b,d,e,w in spline(T,5)]
rings=[]
for k,(fx,fy,bx,by,w) in enumerate(flat_):
    r=[]; q=k/(len(flat_)-1); low=max(0,min(1,(q-.5)/.15))
    for i in range(44):
        t=2*math.pi*i/44; u=math.cos(t); s=math.sin(t); p=2+1.2*low if u<0 else 2.1
        uu=math.copysign(abs(u)**(2/p),u); ss=math.copysign(abs(s)**(2/p),s)
        # folds where the foot bends, and softer ones all the way up. None at the toe and the heel, which are stiff
        side=1-max(0,u)**6; bend=math.exp(-((q-.56)/.1)**2)*(.35+.65*max(0,u+.3)); up=max(0,min(1,(.5-q)/.12))
        fold=side*(.05*bend*math.sin(q*70+u*2.6+s*1.3)+.022*up*math.sin(q*27+u*3+s*2)+.02*up*math.sin(q*13-u*4))
        r.append(((fx+bx)/2+(fx-bx)/2*uu*(1+fold),(fy+by)/2+(fy-by)/2*uu*(1+fold*.6),w*ss*(1+fold*1.5)))
    rings.append(r)
o=loft('boot',rings,L,(False,True)); so=o.modifiers.new('so','SOLIDIFY'); so.thickness=.04; so.offset=-1; subsurf(o,1)
mid=[sum(p[i] for p in rings[4])/44 for i in range(3)]; loft('dark',[[tuple(m_+(a-m_)*.94 for a,m_ in zip(p,mid)) for p in rings[4]],[tuple(m_+(a-m_)*.9 for a,m_ in zip(p,mid)) for p in rings[7]]],inn)
tube('rim',rings[0],.02,L,True)
# the welt, the sole, and the heel of stacked leather
curve=spline([(80,703),(200,722),(300,745),(400,777),(500,822),(600,846),(700,842),(800,806),(900,751),(968,712)],8)
def wide(x):
    X=[(80,70),(95,92),(130,105),(220,110),(340,108),(450,122),(560,143),(660,154),(760,150),(850,128),(915,92),(950,55),(968,8)]
    for (a,wa),(b,wb) in zip(X,X[1:]):
        if x<=b: return max(4,wa+(wb-wa)*(x-a)/(b-a))
    return 8
def plate(name,t0,t1,grow,m):
    v=[];f=[];k=len(curve)
    for x,y in curve:
        w=(wide(x)+grow)/K
        for d,s in((t0,1),(t1,1),(t1,-1),(t0,-1)): v.append((*c(x,y+d),w*s))
    for i in range(k-1):
        for q in range(4): f.append((4*i+q,4*i+(q+1)%4,4*i+4+(q+1)%4,4*i+4+q))
    f+=[(0,1,2,3),tuple(4*k-4+i for i in range(4))]; o=mesh(name,v,f,m,False); b=o.modifiers.new('b','BEVEL'); b.width=.018; b.segments=2; b.limit_method='ANGLE'; b.angle_limit=.9
plate('welt',-4,10,5,sole); plate('sole',11,32,1,sole)
at=lambda x:next(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]) for a,b in zip(curve,curve[1:]) if a[0]<=x<=b[0])
# Six layers, each with soft edges, a little smaller than the one above it, and round at the back. The last one is rubber.
N=6; HALF=10
for i in range(N):
    def edge(t,x): return (at(max(x,81))+28)*(1-t)+(862+(x-75)*.03)*t
    t0,t1=i/N,(i+1)/N-.009; ring=[]
    for side in(1,-1):
        xs=[70+248*(1-math.cos(math.pi*j/HALF))/2 for j in range(HALF+1)]
        for x in (xs if side>0 else xs[::-1]):
            u=(x-70)/248; w=(wide(min(max(x,97),300))-1)*min(1,(u*5+.02)**.5)*min(1,((1-u)*12+.3)**.5)*(1+.03*math.sin(math.pi*u)); ring.append((x,w*side))
    k=len(ring); v=[(*c(x+8*t*(1-2*(x-70)/248),edge(t,x)),w*(1-.05*t)/K) for t in(t0,t1) for x,w in ring]
    o=mesh('heel',v,[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(j,(j+1)%k,k+(j+1)%k,k+j) for j in range(k)],stack[i],False); b=o.modifiers.new('b','BEVEL'); b.width=.008; b.segments=2; b.limit_method='ANGLE'; b.angle_limit=.9
x=300
while x<955:
    y=at(x); a=math.atan2(-(at(min(x+4,966))-y),4); slab('st',.028,.01,.012,.004,th,(*c(x,y-5),(wide(x)+3)/K),.002,1,(0,0,a),2); x+=11
# the zip, down the middle of the front
fr=[(a,b) for a,b,*_ in flat_[0:51]]; way=[]
for p,q in zip(fr,fr[1:]):
    d=math.hypot(q[0]-p[0],q[1]-p[1]); n=max(1,round(d/.034)); way+=[(p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n) for i in range(n)]
def out(i,g):
    a,b=way[max(i-2,0)],way[min(i+2,len(way)-1)]; d=math.hypot(b[0]-a[0],b[1]-a[1]); return way[i][0]-(b[1]-a[1])/d*g,way[i][1]+(b[0]-a[0])/d*g,math.atan2(b[1]-a[1],b[0]-a[0])
ribbon('tape',[(*out(i,.006)[:2],0) for i in range(0,len(way),3)],.2,.02,inn)
for s in(1,-1): tube('lip',[(*out(i,.012)[:2],s*.105) for i in range(0,len(way),3)],.017,L)
for i in range(len(way)):
    x,y,a=out(i,.022); slab('tooth',.02,.03,.062,.005,metal,(x,y,.018*(1 if i%2 else -1)),.004,1,(0,0,a),2)
x,y,a=out(3,.05); slab('slider',.17,.06,.13,.02,metal,(x,y,0),.015,rot=(0,0,a)); x,y,a=out(10,.085); slab('pull',.36,.028,.1,.012,metal,(x+.01,y,0),.01,rot=(0,0,a))
ribbon('loop',[(*c(*p),0) for p in[(62,120),(42,96),(30,68),(42,38),(74,30),(98,48)]],.3,.03,L)
group((7,-30,0)); shoot('boot',1.35,rim=2.4)
