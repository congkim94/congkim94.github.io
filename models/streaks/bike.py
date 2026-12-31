# Priority (Brilliant) L Train in gray, with a black saddle and black grips.
from kit import *
start()
paint=mat('paint','#9a9b9b',.5,.1); tip=mat('tip','#eeeeea',.4); tire=mat('tire','#343436',.7,bump=(60,.3)); rim=mat('rim','#d6d7d8',.25,.85); ch=mat('chrome','#d9dadb',.16,1); blk=mat('blk','#151517',.5); lea=mat('leather','#1c1c1d',.42,coat=.3,bump=(20,.2)); sp=mat('spoke','#c9c9c6',.3,.8); wh=mat('white','#ffffff',.4); cab=mat('cable','#e4e4e2',.4)
P=lambda x,y,z=0:((x-600)/145.4,(508-y)/145.4,z)
R=229/145.4; A=P(255,508);B=P(947,508);BB=P(540,550)
import random
for c in(A,B):
    circ=lambda r,n=140:[(c[0]+r*math.cos(2*math.pi*i/n),c[1]+r*math.sin(2*math.pi*i/n)) for i in range(n)]
    sweep('tire',circ(R-.07),lambda t:oval(.07,.078,18),tire,True); sweep('rim',circ(R-.185),lambda t:oval(.05,.055,12,3),rim,True)
    for i in range(36):
        s=1 if i%2 else -1; a=2*math.pi*i/36; b=a+(.55 if (i//2)%2 else -.55)
        tube('sp',[(c[0]+.07*math.cos(b),c[1]+.07*math.sin(b),s*.1),(c[0]+(R-.22)*math.cos(a),c[1]+(R-.22)*math.sin(a),0)],.0085,sp,smooth=False,res=2)
    lathe('hub',[(0,-.16),(.06,-.16),(.09,-.11),(.05,-.08),(.05,.08),(.09,.11),(.06,.16),(0,.16)],ch,28,c)
def T(a,b,r,m=paint): return tube('t',[a,b],r,m,smooth=False)
ST=P(437,207)
T(BB,ST,.083); T(P(440,219),P(790,199),.08); T(BB,P(806,238),.1); T(P(786,178),P(817,258),.108); T(P(784,172),P(787,181),.13,ch); T(P(816,254),P(820,264),.13,ch)
def two(ps,r,k):  # a tube with a white end. ps from the frame to the wheel
    (x,y,z),(u,v,w)=ps[-2:]; m=(x+(u-x)*k,y+(v-y)*k,z+(w-z)*k); tube('p',ps[:-1]+[m],r,paint,smooth=False); T(m,ps[-1],r*.96,tip)
for z in(.17,-.17):
    two([P(434,232,z*.35),P(352,345,z*.9),(A[0],A[1],z)],.044,.42); two([P(520,546,z*.6),P(470,540,z*.95),(A[0],A[1]-.03,z)],.05,.5); two([P(820,266,z*.7),P(858,330,z),(B[0],B[1],z)],.056,.62)
    for q in(A,B): lathe('nut',[(0,-.03),(.055,-.03),(.055,.03),(0,.03)],ch,20,(q[0],q[1],z*1.35))
lathe('hub',[(0,-.14),(.15,-.14),(.17,-.1),(.13,-.07),(.13,.07),(.17,.1),(.15,.14),(0,.14)],ch,40,A)
# seat
tube('post',[P(431,205),P(411,140),P(398,124),P(386,120)],.056,ch); T(P(436,208),P(433,196),.11,ch)
sad=spline([(-.63,.03,.4),(-.56,.09,.45),(-.36,.09,.42),(-.05,.02,.24),(.25,.02,.14),(.52,.02,.11),(.64,-.04,.06)],5); sx,sy,_=P(402,92)
subsurf(loft('saddle',[[(sx+x,sy+y+(.03 if math.sin(t)>0 else .09)*math.sin(t)-.12*abs(math.cos(t))**3*w/.4,w*math.cos(t)) for t in[2*math.pi*k/20 for k in range(20)]] for x,y,w in sad],lea),1)
for z in(.08,-.08): tube('rail',[(sx-.42,sy-.04,z),(sx-.2,sy-.17,z),(sx+.1,sy-.17,z),(sx+.45,sy-.02,z)],.022,ch)
# spacers, stem, and a flat bar that comes back a little at its ends, with black grips
T(P(784,172),P(777,148),.095,ch); T(P(780,154),P(774,132),.105,ch); T(P(777,138),P(829,116),.075,ch); lathe('clamp',[(0,-.14),(.09,-.14),(.09,.14),(0,.14)],ch,28,P(829,116))
for s in(1,-1):
    g0=P(822,96,s*1.05); g1=P(809,66,s*1.72)
    tube('bar',[P(829,116),P(829,115,s*.4),P(827,106,s*.8),g0],.048,ch); T(g0,g1,.085,lea); T(g1,tuple(a+(b-a)*1.03 for a,b in zip(g0,g1)),.088,ch); T(P(825,101,s*.88),P(823,97,s*1.0),.1,blk)
    tube('lev',[P(828,106,s*.8),P(850,104,s*.95),P(848,96,s*1.25),P(838,82,s*1.55)],.028,blk)
for s,e in((1,P(880,305,.1)),(-1,P(812,196,-.1))): tube('cab',[P(830,104,s*.8),P(862,112,s*.6),P(860,190,s*.3),P(856,250,s*.15),e],.013,cab)
tube('cab2',[P(436,226,-.05),P(405,240,-.05),P(382,262,0),P(372,290,.05)],.012,cab)
# belt
r1,r2=.395,.2; zb=.23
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
tube('crank',[(*BB[:2],zb+.07),(*P(655,549)[:2],zb+.12)],.05,ch); slab('ped',.3,.09,.3,.03,blk,(*P(660,549)[:2],zb+.3),.02)
T((*BB[:2],-.2),P(425,551,-.3),.05,ch); slab('ped2',.3,.09,.3,.03,blk,P(420,551,-.45),.02); lathe('bb',[(0,-.2),(.11,-.2),(.11,.2),(0,.2)],paint,32,BB)
# brakes that reach around the rim
for x,y,a in((352,310,-1),(872,300,1)):
    for z in(.13,-.13): tube('brk',[P(x+a*4,y+24,z),P(x+a*2,y,z*1.35),P(x+a*8,y-28,z*.9)],.035,blk)
    T(P(x+a*8,y-30,-.16),P(x+a*8,y-30,.16),.02,ch)
text('Brilliant',.085,wh,(*P(752,201.5)[:2],.082),(0,0,math.radians(3.3)),SANS,.001,1.05)
if LIE: # when it falls on its side its front wheel turns, and its fork and its bar with it
    a,b=Vector(P(784,172)),Vector(P(817,258)); turn=Matrix.Translation(a)@Matrix.Rotation(math.radians(float(os.environ.get('STEER','-38'))),4,(b-a).normalized())@Matrix.Translation(-a); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    for o in list(bpy.context.scene.objects):
        if o.type not in('MESH','CURVE','FONT') or o.hide_render: continue
        e=o.evaluated_get(dg); me=e.to_mesh(); x=[(o.matrix_world@v.co).x for v in me.vertices]; e.to_mesh_clear()
        if x and (min(x)+max(x))/2>1.2: o.matrix_world=turn@o.matrix_world
group((8,-20,0)); shoot('bike',1.15,rim=1.5)
