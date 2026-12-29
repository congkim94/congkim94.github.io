from kit import *
start()
L=mat('leather','#1b1c1a',.4,coat=.25,bump=(9,.35),noise=(5,'#2b2b27')); sole=mat('sole','#23231f',.8,bump=(14,.6)); zipm=mat('zip','#c9b487',.3,.95); inn=mat('in','#0c0c0b',.9); th=mat('thread','#4a473e',.7)
# front (or upper) and back (or lower) point of each ring, as traced from the side, with its half width
T=[((110,152),(38,182),33),((125,180),(46,200),33),((142,208),(60,219),32),((157,234),(79,240),31),((168,252),(89,256),30),((180,268),(77,276),31),((193,281),(69,293),33),((203,291),(70,313),34),((211,297),(95,318),33),((217,300),(130,321),36),((229,297),(165,323),40),((241,294),(200,324),44),((253,293),(228,325),45),((264,295),(248,325),42),((274,300),(264,325),35),((281,307),(274,325),24),((284,316),(280,325),9)]
c=lambda p:((p[0]-160)/60,(250-p[1])/60)
flatr=spline([(*c(f),*c(b),w/60) for f,b,w in T],5)
rings=[]
for k,(fx,fy,bx,by,w) in enumerate(flatr):
    r=[];q=k/len(flatr); low=max(0,min(1,(q-.5)/.15))
    for i in range(40):
        t=2*math.pi*i/40; u=math.cos(t); s=math.sin(t); p=2+1.2*low if u<0 else 2.1
        uu=math.copysign(abs(u)**(2/p),u); ss=math.copysign(abs(s)**(2/p),s)
        x=(fx+bx)/2+(fx-bx)/2*uu; y=(fy+by)/2+(fy-by)/2*uu; z=w*ss
        # folds where the ankle bends, and a little everywhere
        d=math.exp(-((q-.42)/.13)**2); fold=.02*d*math.sin(q*95+u*3.2+z*2)*(0.4+.6*max(0,u))+.016*math.sin(q*26+t*3)
        n=math.hypot(u,s); x+=fold*(fx-bx)*u; y+=fold*(fy-by)*u*.6; z*=1+fold*1.4
        r.append((x,y,z))
    rings.append(r)
o=loft('boot',rings,L,(False,True)); subsurf(o,1)
sol=o.modifiers.new('so','SOLIDIFY'); sol.thickness=.05; sol.offset=-1
loft('dark',[[(x*.95+c((70,175))[0]*.05,y*.96+.03,z*.92) for x,y,z in rings[j]] for j in(3,8)],inn)
# the sole, seen from above, and the stacked heel
def plan(x,g=0):
    X=[(73,24),(78,32),(90,36),(110,36),(140,35),(175,41),(215,46),(245,47),(262,42),(274,32),(281,18),(284,6)]
    for (a,wa),(b,wb) in zip(X,X[1:]):
        if a<=x<=b: return (wa+(wb-wa)*(x-a)/(b-a)+g)/60
    return .02
def plate(name,x0,x1,y0,y1,g,m,n=40,taper=0,spring=0):
    v=[];xs=[x0+(x1-x0)*i/n for i in range(n+1)]
    lo=[];hi=[]
    for side,o_ in((1,xs),(-1,xs[::-1])):
        for x in o_:
            up=spring*max(0,(x-225)/60)**2; w=plan(min(max(x,73.1),282.9),g)*side
            hi.append((*c((x,y0-up)),w)); xx=x+taper*(1 if x<(x0+x1)/2 else -.6)*abs((x-(x0+x1)/2)/((x1-x0)/2)); lo.append((*c((xx,y1-up)),w*(1-.03*taper)))
    k=len(hi); m_=mesh(name,hi+lo,[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)],m,False)
    b=m_.modifiers.new('b','BEVEL'); b.width=.025; b.segments=3; b.limit_method='ANGLE'; b.angle_limit=.9; return m_
plate('welt',71,284,317,323,1.5,sole,spring=5); plate('sole',72,283,322.5,331,1,sole,spring=6)
for i in range(4): plate('heel',72.5+i*.5,135-i*.8,330+i*4.6,334.8+i*4.6,1.5-i*.4,sole)
for i in range(46):
    x=132+i*3.2
    if x<279: slab('st',.03,.012,.012,.004,th,(*c((x,317-5*max(0,(x-225)/60)**2)),plan(x,1.6)),.002)
# zip down the back
bk=[(bx,by) for fx,fy,bx,by,w in flatr[1:25]]
def off(p,i): 
    a,b=bk[max(i-1,0)],bk[min(i+1,len(bk)-1)]; d=math.hypot(b[0]-a[0],b[1]-a[1]); return (p[0]+(b[1]-a[1])/d*.035,p[1]-(b[0]-a[0])/d*.035)
tube('tape',[(*off(p,i),0) for i,p in enumerate(bk)],.045,inn)
for i,p in enumerate(bk):
    x,y=off(p,i); lathe('t',[(0,-.02),(.05,-.02),(.05,.02),(0,.02)],zipm,12,(x-.012,y,0),(math.pi/2,0,0))
x,y=off(bk[1],1); slab('slider',.09,.15,.12,.03,zipm,(x-.05,y,0),.02); slab('pull',.03,.34,.09,.012,zipm,(x-.1,y-.24,0),.01)
o_=tube('rim',[p for p in rings[0]],.022,L,True)
group((5,-17,0)); shoot('boot',1.35,rim=2.4)
