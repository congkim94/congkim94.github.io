from kit import *
start()
navy=mat('navy','#234a7c',.2,.25,coat=1); gum=mat('gum','#c06f4d',.7); rim=mat('rim','#d3d2ca',.4,.5); ch=mat('chrome','#d9dadb',.16,1); blk=mat('blk','#151517',.5); lea=mat('leather','#b0642f',.5,coat=.3,bump=(20,.2)); sp=mat('spoke','#c9c9c6',.3,.8); wh=mat('white','#e9edf2',.4)
P=lambda x,y,z=0:((x-998)/40,(171-y)/40,z)
R=63/40; A=P(900,171);B=P(1096,171);BB=P(978,184)
import random
for c in(A,B):
    circ=lambda r,n=140:[(c[0]+r*math.cos(2*math.pi*i/n),c[1]+r*math.sin(2*math.pi*i/n)) for i in range(n)]
    sweep('tire',circ(R-.07),lambda t:oval(.075,.08,18),gum,True); sweep('rim',circ(R-.185),lambda t:oval(.05,.055,12,3),rim,True)
    for i in range(36):
        s=1 if i%2 else -1; a=2*math.pi*i/36; b=a+(.55 if (i//2)%2 else -.55)
        tube('sp',[(c[0]+.07*math.cos(b),c[1]+.07*math.sin(b),s*.1),(c[0]+(R-.22)*math.cos(a),c[1]+(R-.22)*math.sin(a),0)],.0085,sp,smooth=False,res=2)
    lathe('hub',[(0,-.16),(.06,-.16),(.09,-.11),(.05,-.08),(.05,.08),(.09,.11),(.06,.16),(0,.16)],ch,28,c)
def T(a,b,r,m=navy): return tube('t',[a,b],r,m,smooth=False)
ST=P(957,103); HT=P(1061,78); HB=P(1068,101)
T(BB,ST,.082); T(P(957.5,106),P(1062,83),.078); T(BB,P(1067,98),.1); T(HT,HB,.1); T(P(1060.5,76.5),HT,.112,ch); T(HB,P(1068.6,103),.11,ch)
for z in(.14,-.14):
    tube('cs',[P(981,183,z*.6),P(960,181,z),(A[0],A[1],z)],.05,navy); tube('ss',[P(956,110,z*.5),P(945,122,z),(A[0],A[1],z)],.042,navy)
    tube('fk',[P(1068,104,z*.6),P(1072,116,z),P(1080,140,z),(B[0],B[1],z)],.055,navy)
    lathe('nut',[(0,-.03),(.055,-.03),(.055,.03),(0,.03)],ch,6,(A[0],A[1],z*1.4)); lathe('nut',[(0,-.03),(.055,-.03),(.055,.03),(0,.03)],ch,6,(B[0],B[1],z*1.4))
# seat
T(ST,P(951,82),.055,ch); T(P(957.4,105),P(956.6,101),.1,ch)
sad=spline([(-.42,.05,.31),(-.36,.09,.34),(-.2,.08,.32),(0,.04,.22),(.2,.03,.13),(.42,.03,.09),(.52,-.02,.05)],5); sx,sy,_=P(950,71)
subsurf(loft('saddle',[[(sx+x,sy+y+(.03 if math.sin(t)>0 else .1)*math.sin(t)-.12*abs(math.cos(t))**3*w/.34,w*math.cos(t)) for t in[2*math.pi*k/20 for k in range(20)]] for x,y,w in sad],lea),1)
for z in(.07,-.07): tube('rail',[(sx-.3,sy-.05,z),(sx-.1,sy-.16,z),(sx+.15,sy-.16,z),(sx+.38,sy-.04,z)],.02,ch)
T(P(951,84),P(951,76),.07,blk)
# stem, swept bar, grips, levers
tube('stem',[P(1060,77),P(1057,60),P(1058,51),P(1066,47)],.055,ch)
for s in(1,-1):
    e=P(1024,49 if s>0 else 41,s*.95)
    tube('bar',[P(1066,47),P(1067,45,s*.3),P(1062,43,s*.65),P(1048,44 if s>0 else 41,s*.88),e],.045,ch)
    T(P(1042,46.5 if s>0 else 41,s*.9),e,.075,lea); T(P(1046,45.6 if s>0 else 41,s*.89),P(1042,46.5 if s>0 else 41,s*.9),.09,blk)
    tube('lev',[P(1050,46 if s>0 else 42,s*.87),P(1044,53 if s>0 else 47,s*.9),P(1032,56 if s>0 else 50,s*.95)],.024,ch)
tube('cab',[P(1052,43,.8),P(1078,38,.5),P(1090,62,.2),P(1078,90,.12),P(1066,95,.1)],.014,blk); tube('cab',[P(1052,40,-.8),P(1086,42,-.3),P(1088,85,0),P(1073,108,.1)],.014,blk)
# belt
r1,r2=.42,.21; zb=.23
b=[(BB[0]+r1*math.cos(t),BB[1]+r1*math.sin(t)) for t in[math.radians(-88+176*i/40) for i in range(41)]]; w=[(A[0]+r2*math.cos(t),A[1]+r2*math.sin(t)) for t in[math.radians(88+184*i/30) for i in range(31)]]
def dens(p):
    o=[]
    for (x,y),(u,v) in zip(p,p[1:]+p[:1]): 
        n=max(1,int(math.hypot(u-x,v-y)/.035)); o+=[(x+(u-x)*i/n,y+(v-y)*i/n) for i in range(n)]
    return o
bl=dens(b+w); sweep('belt',bl,lambda t:oval(.016,.05,8,4),blk,True,zb)
for i in range(0,len(bl),2): slab('tooth',.03,.05,.09,.01,blk,(bl[i][0],bl[i][1],zb),.004,1,n=2)
sweep('ring',[(BB[0]+(r1-.05)*math.cos(t),BB[1]+(r1-.05)*math.sin(t)) for t in[2*math.pi*i/80 for i in range(80)]],lambda t:oval(.035,.02,10),blk,True,zb)
for k in range(5):
    a=math.radians(20+72*k); T((*BB[:2],zb+.03),(BB[0]+.35*math.cos(a),BB[1]+.35*math.sin(a),zb+.02),.035,ch)
lathe('cog',[(0,-.02),(.2,-.02),(.2,.02),(0,.02)],blk,40,(A[0],A[1],zb))
tube('crank',[(*BB[:2],zb+.07),(*P(1004,186)[:2],zb+.12)],.05,ch); slab('ped',.3,.09,.3,.03,blk,(*P(1008,187)[:2],zb+.3),.02)
T((*BB[:2],-.2),P(953,182,-.3),.05,ch); slab('ped2',.3,.09,.3,.03,blk,P(949,182,-.45),.02); lathe('bb',[(0,-.2),(.11,-.2),(.11,.2),(0,.2)],navy,32,BB)
tube('kick',[P(962,183,-.15),P(945,192,-.25),P(932,190,-.3)],.03,blk)
# rim brakes
for x,y in((943,121),(1070,109)):
    for z in(.13,-.13): tube('brk',[P(x,y+4,z),P(x+1,y-4,z*1.3),P(x+2,y-8,z*.6)],.03,ch)
def word(s,size,x,y,ang,z): text(s,size,wh,(*P(x,y)[:2],z),(0,0,math.radians(ang)),SANS,.001,1.25)
word('PRIORITY',.085,1036,89.4,12.5,.079); 
group((8,-20,0)); shoot('bike',1)
