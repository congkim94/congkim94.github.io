# 6CRAYON thin-sole tabi sneaker, black, seen from above: its surface is a height over the outline of the foot.
from kit import *
start()
L=mat('leather','#171718',.46,coat=.18,bump=(30,.17),noise=(6,'#29292a')); inn=mat('in','#09090a',.9); sole=mat('sole','#202022',.7,bump=(60,.4)); lace=mat('lace','#26272b',.85,bump=(90,.7,'weave')); th=mat('thread','#4b4b4f',.6); gold=mat('gold','#d2ad62',.35,.7)
K=300; X=lambda x:(x-225)/K; Y=lambda y:(600-y)/K
O=[(36,232,338),(40,200,352),(50,165,370),(70,133,390),(100,100,408),(150,73,421),(200,54,427),(300,30,428),(400,22,425),(500,23,420),(600,34,417),(700,41,414),(800,37,409),(860,34,403),(930,37,400),(1000,53,394),(1050,76,374),(1100,115,338),(1130,152,304),(1150,188,268),(1158,212,246)]
H=[(36,.1),(42,.3),(60,.46),(100,.57),(200,.64),(300,.72),(400,.82),(500,.93),(600,1.03),(700,1.12),(800,1.2),(900,1.2),(940,1.05),(1000,.98),(1080,1.02),(1130,.92),(1150,.6),(1158,.2)]
def look(t,y,k):
    for a,b in zip(t,t[1:]):
        if y<=b[0]: return a[k]+(b[k]-a[k])*max(0,(y-a[0])/(b[0]-a[0]))
    return t[-1][k]
O=[tuple(p) for p in spline(O,8)]; H=[tuple(p) for p in spline(H,8)]
st=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0,min(1,(x-a)/(b-a))))
split=lambda y:287-(y-36)*.02
wing=spline([(20,494),(68,430),(104,320),(120,250),(148,197),(180,183),(208,200),(222,250),(226,292)],8); wing2=spline([(329,292),(334,235),(350,192),(372,181),(396,198),(424,245)],8)
face=spline([(140,850),(131,700),(128,450),(144,335),(178,303),(250,294),(318,298),(350,312),(386,385),(396,500),(399,700),(392,850)],8)
def inside(p,x,y):
    c=False
    for (a,b),(d,e) in zip(p,p[1:]+p[:1]):
        if (b>y)!=(e>y) and x<(d-a)*(y-b)/(e-b)+a: c=not c
    return c
def height(x,y,part=False):
    l,r=look(O,y,1),look(O,y,2); u=max(-1,min(1,2*(x-l)/(r-l)-1)); p=2.9 if y<350 else 2.9-.7*st(350,650,y)
    z=look(H,y,1)*max(0,1-abs(u)**p)**(.5)
    # the split of the toe, deep in front and closing further back
    if y<246: d=abs(x-split(y)); w=8+5*(1-y/246); z*=1-(1-st(w*.35,w*1.9,d))*(1-.75*st(150,244,y))
    # soft creases where it bends, and at the ankle, where it is gathered
    z+=.012*math.sin(y/17+x/31)*st(300,420,y)*(1-st(640,760,y))*abs(u)+.022*math.sin(y/9+x/40)*st(820,880,y)*(1-st(1020,1070,y))*st(.55,.9,abs(u))
    tongue=st(212,222,x)*(1-st(338,348,x)); z-=.05*tongue*st(330,350,y)*(1-st(800,830,y))
    # the opening, which the tongue comes out of
    e=math.hypot((x-(258-(y-1000)*.03))/118,(y-1003)/(107)); t=math.hypot((x-276)/96,max(0,y-845)/82); hole=1-st(.9,1.0,e); lip=math.exp(-((e-1.05)/.07)**2)*.05
    pad=1-st(.93,1.02,t) if y>820 else 0
    z=(z+lip)*(1-hole)+.12*hole
    if y>820: z=max(z,pad*(1.17-.16*st(860,926,y))) 
    return (z,hole>.6 and pad<.5) if part else z
nu,nv=170,460; v=[];f=[];dark=[]
for j in range(nv+1):
    y=36+(1158-36)*(.5-.5*math.cos(math.pi*j/nv)) if j in(0,nv) else 36+1122*(j/nv)
    l,r=look(O,y,1),look(O,y,2)
    for i in range(nu+1):
        u=math.sin((i/nu-.5)*math.pi); x=(l+r)/2+(r-l)/2*u; z,d=height(x,y,True); v.append((X(x),Y(y),z)); dark.append(d)
for j in range(nv):
    for i in range(nu): a=j*(nu+1)+i; f.append((a,a+nu+1,a+nu+2,a+1))
o=mesh('upper',v,f,L); o.data.materials.append(inn)
for p in o.data.polygons:
    if all(dark[i] for i in p.vertices): p.material_index=1
sp=[(split(y),y) for y in range(238,30,-14)]
g=3; ol=[(l-g,y) for y,l,r in O]+[(r+g,y) for y,l,r in O[::-1]]
cut=[q for q in ol if q[1]>38 or abs(q[0]-287)>9]
s_=flat('sole',[(X(x),Y(y)) for x,y in ol+[(294,36),(290,205),(284,205),(281,36)]],.075,sole,(0,0,-.03),bevel=.018)
# panels lie on it with an edge, and are stitched
def on(p,g=.0): return [(X(x),Y(y),height(x,y)+g) for x,y in p]
def stitch(p,off=7):
    q=[];n=len(p)
    for i in range(n):
        a,b=p[max(i-1,0)],p[min(i+1,n-1)]; d=math.hypot(b[0]-a[0],b[1]-a[1]) or 1; q.append((p[i][0]-(b[1]-a[1])/d*off,p[i][1]+(b[0]-a[0])/d*off))
    acc=0
    for a,b in zip(q,q[1:]):
        d=math.hypot(b[0]-a[0],b[1]-a[1]); t=9-acc
        while t<d: x,y=a[0]+(b[0]-a[0])*t/d,a[1]+(b[1]-a[1])*t/d; slab('st',.019,.008,.01,.003,th,(X(x),Y(y),height(x,y)+.004),.001,1,(0,0,math.atan2(-(b[1]-a[1]),b[0]-a[0])),2); t+=9
        acc=(acc+d)%9
for p in(wing,wing2,face): tube('edge',on(p,.001),.011,L,smooth=False,res=3)
stitch(wing,8); stitch(wing2,8); stitch(face,-8)
for s in(1,-1): stitch([(split(y)+s*(17-y*.02),y) for y in range(48,240,8)],0)
tube('rim',[(X(x),Y(y),height(x,y)+.01) for x,y in [(258+124*math.cos(t),1003+113*math.sin(t)) for t in [math.radians(-38+256*i/70) for i in range(71)]]],.028,L,smooth=False)
tube('back',on([(62,935),(95,985),(120,1060),(180,1152)],.002),.009,L); tube('tongue',[(X(276+93*math.cos(t)),Y(846+80*math.sin(t)),1.17-.15*math.sin(t)) for t in [math.pi*i/30 for i in range(31)]],.018,L,smooth=False)
# laces: flat, across the tongue and back
def band(p,w=.085,t=.022,n=8):
    p=spline(p,n); rings=[]
    for i,q in enumerate(p):
        a,b=Vector(p[max(i-1,0)]),Vector(p[min(i+1,len(p)-1)]); d=(b-a).normalized(); s=d.cross(Vector((0,0,1))).normalized() if abs(d.z)<.98 else Vector((1,0,0)); n_=s.cross(d)
        rings.append([tuple(Vector(q)+s*x+n_*y) for x,y in oval(w/2,t/2,14,3.5)])
    return loft('lace',rings,lace)
def across(y0,y1,up):
    p=[]
    for i in range(7):
        t=i/6; x=168+(374-168)*t; y=y0+(y1-y0)*t; p.append((X(x),Y(y),max(height(x,y),height(271,y)*.97)+.02+up*math.sin(math.pi*t) if 0<i<6 else height(x,y)+.004))
    band(p)
across(800,797,.03)
for y in(738,664,592,528,470): across(y-12,y+22,.03); across(y+20,y-16,.065)
slab('keeper',.13,.24,.02,.02,L,(X(296),Y(682),height(296,682)+.15),.008,rot=(math.radians(-8),0,0))
z=height(285,390)+.1
P=lambda x,y,g:(X(x),Y(y),max(z+g-.12,height(min(max(x,40),418),y)+.03+g))
band([P(285,392,.1),P(230,372,.12),P(160,356,.06),P(92,360,.02)],.12); band([P(285,385,.1),P(330,345,.14),P(385,295,.1),P(432,258,.06)],.12)
band([P(280,395,.1),P(225,398,.2),P(165,420,.18),P(150,446,.08),P(190,450,.04),P(245,425,.04),P(282,398,.06)],.1); band([P(290,392,.1),P(350,362,.2),P(425,345,.16),P(452,366,.08),P(420,388,.04),P(350,398,.04),P(292,398,.06)],.1)
bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,radius=1,location=P(285,392,.13)); k=add(bpy.context.object,lace); k.scale=(.085,.075,.06)
band([P(262,372,.14),P(285,386,.2),P(308,405,.14)],.09)
# the name, along its side
def word(s,x,y0,size,step,bold):
    for i,ch in enumerate(s):
        y=y0+i*step; e=4; n=Vector((-(height(x+e,y)-height(x-e,y))/(2*e/K),(height(x,y+e)-height(x,y-e))/(2*e/K),1)).normalized(); ax=Vector((0,-1,0)); ax=(ax-n*ax.dot(n)).normalized()
        o=text(ch,size,gold,Vector((X(x),Y(y),height(x,y)))+n*.006,font='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else SANS,d=.001); o.rotation_euler=Matrix((ax,n.cross(ax),n)).transposed().to_euler()
word('6CRAYON',100,574,.06,10.4,False); word('DESIGN',101,652,.065,11.5,True)
e=group((0,0,0)); e.rotation_euler=(math.radians(15),math.radians(11),0); shoot('tabi',1.35,rim=2.4)
