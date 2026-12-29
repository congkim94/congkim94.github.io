# Y/Project split bomber in brown nylon, with its hood opened like two petals. Traced from a photo, 1024 px wide.
from kit import *
from mathutils import noise
start()
K=300; P=lambda x,y,z=0:((x-512)/K,(520-y)/K,z)
N=mat('nylon','#7b644a',.6,sheen=.2,bump=(260,.12),noise=(2.2,'#66523c')); IN=mat('hood','#735d47',.58,sheen=.2,bump=(260,.12),noise=(2.5,'#594735')); RIB=mat('rib','#96705c',.9,sheen=.4); RIBD=mat('ribd','#6d5041',.95,sheen=.3)
dark=mat('dark','#0c0c0d',.75); zipm=mat('zip','#2a211a',.45,.5); brass=mat('brass','#c2a14c',.28,.95); steel=mat('pull','#d9c9a6',.25,.95); btn=mat('btn','#17171a',.12,coat=1); tapem=mat('tape','#1a1a1c',.8); wh=mat('w','#f2f2f0',.6); th=mat('stitch','#4d3c2e',.8)
def along(p,t):
    d=[0]
    for a,b in zip(p,p[1:]): d.append(d[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
    q=t*d[-1]
    for i in range(1,len(d)):
        if q<=d[i] or i==len(d)-1: k=(q-d[i-1])/((d[i]-d[i-1]) or 1); return tuple(p[i-1][j]+(p[i][j]-p[i-1][j])*k for j in(0,1))
def patch(name,top,bottom,left,right,z,m,nu=110,nv=110,thick=.03):
    """a piece of cloth between four curves. z(u,v,x,y) is how far it stands out"""
    top,bottom,left,right=[spline(p,10) if len(p)>2 else p for p in(top,bottom,left,right)]
    T=[along(top,i/nu) for i in range(nu+1)]; B=[along(bottom,i/nu) for i in range(nu+1)]; c=(T[0],T[-1],B[0],B[-1]); v=[]
    for j in range(nv+1):
        q=j/nv; l=along(left,q); r=along(right,q)
        for i in range(nu+1):
            u=i/nu; x,y=[(1-q)*T[i][k]+q*B[i][k]+(1-u)*l[k]+u*r[k]-((1-u)*(1-q)*c[0][k]+u*(1-q)*c[1][k]+(1-u)*q*c[2][k]+u*q*c[3][k]) for k in(0,1)]
            v.append(P(x,y,z(u,q,x,y)))
    f=[(j*(nu+1)+i,(j+1)*(nu+1)+i,(j+1)*(nu+1)+i+1,j*(nu+1)+i+1) for j in range(nv) for i in range(nu)]
    o=mesh(name,v,f,m); w=o.modifiers.new('w','SOLIDIFY'); w.thickness=thick; w.offset=-1; return o
soft=lambda u,a=.22: math.sin(math.pi/2*min(1,max(0,min(u,1-u))/a))
puff=lambda u,q,a=.22,b=.2: soft(u,a)*soft(q,b)
def crease(x,y,ang,long=150,short=34,s=0):
    """creases that run one way: sharp on their backs, as in nylon"""
    a=math.radians(ang); u=x*math.cos(a)+y*math.sin(a); w=-x*math.sin(a)+y*math.cos(a); n=noise.noise(Vector((u/long,w/short,s)))
    return (1-abs(n)*2.6)*.6+.4*noise.noise(Vector((u/long*2,w/short*2,s+5)))
gather=lambda x,q,k=1: math.exp(-(1-q)*7)*(.05*math.sin(x/5.5+2*noise.noise(Vector((x/30,0,0))))+.035*math.sin(x/11))*k
def front(s,a1,a2,out): # out: which side is the outer one, where it goes around the body
    def z(u,q,x,y):
        o=u if out==0 else 1-u; calm=1-.75*math.exp(-((x-(382 if out==0 else 655))/55)**2-((y-635)/85)**2)
        return .1+.2*math.sin(math.pi/2*min(1,o/.32))*(.55+.45*soft(q,.12))+(.062*crease(x,y,a1,250,56,s)+.036*crease(x,y,a2,190,44,s+9)*(.35+.65*q))*calm*min(1,o*8)+gather(x,q,.7)
    return z
rib=lambda z0,step:(lambda u,q,x,y:z0+.07*soft(q,.35)+.011*math.sin(u*step*1.5))
# the back of the hem, seen from inside, then the two fronts
patch('hemback',[(292,800),(400,770),(512,775),(640,770),(764,800)],[(307,857),(400,843),(508,858),(600,850),(731,863)],[(292,800),(307,857)],[(764,800),(731,863)],rib(-.22,620),RIBD,900,12)
L=[(284,405),(290,490),(282,590),(246,650),(262,730),(285,800)]; R=[(765,420),(749,520),(757,600),(785,665),(779,740),(766,798)]
patch('left',[(284,405),(340,382),(398,362),(432,392),(468,400)],[(285,800),(330,778),(400,760),(484,754)],L,[(468,400),(471,600),(484,754)],front(1,-22,62,0),N,150,170)
patch('right',[(520,400),(590,396),(634,392),(662,366),(765,420)],[(540,760),(590,752),(650,745),(700,757),(766,798)],[(520,400),(530,600),(540,760)],R,front(4,28,-58,1),N,150,170)
patch('ribL',[(285,800),(330,778),(400,760),(484,754)],[(307,850),(350,824),(410,812),(484,808)],[(285,800),(307,850)],[(484,754),(484,808)],rib(.06,300),RIB,480,14); patch('ribR',[(540,760),(590,752),(650,745),(700,757),(766,798)],[(540,812),(600,808),(650,803),(695,826),(730,860)],[(540,760),(540,812)],[(766,798),(730,860)],rib(.06,330),RIB,520,14)
patch('tab',[(540,758),(588,752)],[(544,812),(590,804)],[(540,758),(544,812)],[(588,752),(590,804)],lambda u,q,x,y:.15+.04*puff(u,q),N,20,20)
# sleeves: the upper arm, then the lower one, which folds over it at the elbow
patch('upL',[(118,479),(200,440),(286,405)],[(196,664),(222,658),(250,646)],[(118,479),(150,560),(196,664)],[(286,405),(290,490),(282,590),(250,646)],lambda u,q,x,y:.0+.2*puff(u,q,.25,.3)+.062*crease(x,y,-14,220,46,12)*soft(q,.12),N)
patch('loL',[(117,478),(124,484)],[(48,692),(82,712),(126,750),(212,695)],[(117,478),(88,585),(48,692)],[(124,484),(148,560),(180,630),(212,695)],lambda u,q,x,y:.1+.22*soft(u,.4)*min(1,q*2.2)*soft(q,.2)+.058*crease(x,y,62,220,44,17)*min(1,q*2),N)
patch('cuL',[(126,750),(172,720),(212,695)],[(168,793),(205,770),(238,745)],[(126,750),(168,793)],[(212,695),(238,745)],rib(.1,175),RIB,300,14)
patch('upR',[(765,420),(840,453),(903,490)],[(782,664),(815,668),(856,655)],[(765,420),(749,520),(757,600),(782,664)],[(903,490),(885,560),(856,655)],lambda u,q,x,y:.0+.2*puff(u,q,.25,.3)+.062*crease(x,y,24,220,46,22)*soft(q,.12),N)
patch('loR',[(903,494),(910,496)],[(835,700),(870,716),(915,752),(976,680)],[(903,494),(876,570),(852,640),(835,700)],[(910,496),(945,590),(976,680)],lambda u,q,x,y:.1+.22*soft(u,.4)*min(1,q*2.2)*soft(q,.2)+.058*crease(x,y,-62,220,44,27)*min(1,q*2),N)
patch('cuR',[(838,704),(876,722),(912,750)],[(815,742),(843,765),(870,787)],[(838,704),(815,742)],[(912,750),(870,787)],rib(.1,160),RIB,300,14)
# the flap over the zip, with its buttons and snaps
patch('flap',[(457,398),(528,400)],[(480,820),(510,824),(546,816)],[(457,398),(463,600),(480,820)],[(528,400),(532,600),(546,816)],lambda u,q,x,y:.3+.09*soft(q,.06)+.04*soft(u,.12)+.018*crease(x,y,6,120,34,33)*soft(u,.2),N,40,150,.04)
fz=.56
for x,y in((447,415),(446,508),(447,606),(457,716)):
    lathe('btn',[(0,.012),(.018,.014),(.03,.03),(.042,.034),(.05,.02),(.05,-.02),(0,-.02)],btn,36,P(x,y,.4)); 
    for a in(.6,2.2,3.7,5.3): lathe('h',[(0,.0),(.006,.0),(.006,.004),(0,.005)],dark,8,P(x+3*math.cos(a),y+3*math.sin(a),.416))
    tube('loop',[P(x+6,y-3,.42),P(x+16,y-3,.45),P(x+17,y+2,.45),P(x+6,y+2,.42)],.007,dark,res=2)
def snap(x,y,z): lathe('snap',[(0,.03),(.012,.03),(.017,.024),(.024,.026),(.026,.0),(0,0)],brass,28,P(x,y,z))
snap(495,780,.42); snap(498,809,.38)
def seam(p,z,r=.0055,m=th): tube('seam',[P(x,y,z) for x,y in spline(p,8)],r,m,res=2)
# slanted pockets
for q,s in(([(405,570),(430,580),(379,712),(355,703)],(384,640)),([(613,572),(637,562),(697,692),(674,704)],(656,633))):
    c=(sum(a for a,b in q)/4,sum(b for a,b in q)/4)
    patch('welt',[q[0],q[1]],[q[3],q[2]],[q[0],q[3]],[q[1],q[2]],lambda u,w,x,y:.375+.045*puff(u,w,.3,.08)-.03*abs(y-630)/75,N,14,50,.05); snap(*s,.41)
# the pocket on the arm
patch('armp',[(792,452),(830,455),(896,488)],[(782,478),(830,505),(866,532)],[(792,452),(782,478)],[(896,488),(866,532)],lambda u,q,x,y:.27+.04*puff(u,q,.12,.2)+.012*crease(x,y,28,80,20,41),N,40,20,.05)
tube('armz',[P(x,y,.325) for x,y in((792,470),(830,496),(872,512))],.02,zipm); slab('pull',.02,.09,.02,.008,steel,P(800,480,.36),.006,rot=(0,0,.6)); lathe('pr',[(.012,0),(.022,0),(.022,.012),(.012,.012)],steel,16,P(806,486,.36))
# the hood: two halves that stand open, quilted in lines along their edge
edL=[(270,255),(330,242),(362,218),(395,182),(432,160),(480,168),(508,186),(524,204)]; edR=[(530,204),(556,184),(600,160),(628,164),(660,187),(703,202),(716,244),(748,284)]
def hood(s,inner):
    def z(u,q,x,y):
        ch=.028*abs(math.sin(q*math.pi/.085)) if q<.255 else .028*math.exp(-(q-.255)*30)
        return -.1+.2*soft(u,.15)*min(1,q*3)*(1-.5*q)+ch+(.07*crease(x,y,70 if s>0 else -48,210,54,50+s)+.035*crease(x,y,25*s,150,38,60+s))*min(1,max(0,q-.22)*4)-.22*math.exp(-(u*8 if inner==0 else (1-u)*8))
    return z
patch('hoodL',edL,[(338,350),(390,360),(450,362),(522,366)],[(270,255),(298,304),(338,350)],[(524,204),(516,280),(522,366)],hood(1,1),IN,140,130); patch('hoodR',edR,[(540,368),(600,362),(640,362),(674,358)],[(530,204),(546,290),(540,368)],[(748,284),(700,326),(674,358)],hood(-1,0),IN,140,130)
slab('gap',.09,.56,.02,.02,dark,P(530,290,-.22),.004,rot=(0,0,.05)); tube('gz',[P(523,206,-.05),P(521,270,-.1),P(534,310,-.1),P(524,362,-.1)],.014,zipm); lathe('top',[(0,-.03),(.026,-.03),(.026,.03),(0,.03)],steel,20,P(527,203,.0))
for e in(edL,edR): 
    tube('pipe',[P(x,y,-.06) for x,y in spline(e,10)],.022,N,smooth=False); tube('teeth',[P(x,y-5,-.02) for x,y in spline(e,10)],.017,zipm,smooth=False,res=3)
# the collar, rolled open under it
patch('colL',[(392,362),(420,352),(470,360),(538,376)],[(398,384),(426,402),(440,378),(534,386)],[(392,362),(398,384)],[(538,376),(534,386)],lambda u,q,x,y:.3+.13*soft(q,.5)+.012*crease(x,y,10,80,18,71),IN,80,30,.06)
patch('colR',[(536,382),(572,350),(604,334),(622,352)],[(540,386),(580,396),(610,380),(634,394)],[(536,382),(540,386)],[(622,352),(634,394)],lambda u,q,x,y:.3+.13*soft(q,.5)+.012*crease(x,y,-30,80,18,72),IN,80,30,.06)
tube('colz',[P(*a,.4) for a in((428,400),(431,376),(470,374),(536,386),(580,397),(610,382),(634,394))],.012,zipm); tube('zp',[P(512,392,.5),P(506,404,.52),P(511,414,.52),P(518,402,.52)],.009,steel,True,res=3)
a=math.radians(27); slab('label',.155,.05,.01,.004,tapem,P(627,341,.52),.002,rot=(0,0,a)); text('Y/PROJECT',.026,wh,P(627,341,.527),(0,0,a),'/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',.0005,1.15)
seam([(533,410),(536,600),(549,756)],.4); seam([(281,412),(286,490),(279,590)],.17); seam([(761,430),(746,520),(754,600)],.17)
slab('zend',.07,.03,.03,.01,dark,P(514,832,-.02),.006); slab('zs',.035,.06,.04,.012,steel,P(516,846,.02),.01); slab('zt',.028,.05,.015,.008,steel,P(518,858,.04),.006,rot=(0,0,.3))
# the lining, so that nothing shows through where two pieces meet
lin=mat('lining','#2b2119',.9)
def back(p,z,m): flat('lin',[P(x,y)[:2] for x,y in p],.02,m,(0,0,z),bevel=.002)
back([(280,412),(340,388),(404,372),(420,362),(630,362),(664,374),(768,428),(752,520),(760,600),(782,680),(774,750),(756,812),(560,826),(470,826),(296,812),(272,740),(252,664),(286,590),(294,490)],-.13,lin)
back([(508,200),(527,204),(548,200),(560,372),(500,372)],-.42,dark)
group((-5,6,0)); shoot('bomber',1.2,rim=.8)
