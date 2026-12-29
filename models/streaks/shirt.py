# Hed Mayner shirt: wide, striped, with a band collar and two ties. Each piece is a patch of cloth between four curves.
from kit import *
start()
K=300; P=lambda x,y,z=0:((x-400)/K,(650-y)/K,z)
def cloth(name,per):
    """striped along the attribute 's', in px of the picture"""
    m=mat(name,'#c3baaa',.88,sheen=.15,bump=(150,.12)); n=m.node_tree; b=n.nodes['Principled BSDF']
    a=n.nodes.new('ShaderNodeAttribute'); a.attribute_name='s'; w=n.nodes.new('ShaderNodeMath'); w.operation='DIVIDE'; w.inputs[1].default_value=per
    f=n.nodes.new('ShaderNodeMath'); f.operation='FRACT'; r=n.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp; e.elements[0].position=0; e.elements[0].color=srgb('#cfc8ba'); e.elements[1].position=1; e.elements[1].color=srgb('#cfc8ba')
    for q,c in((.5,'#cfc8ba'),(.6,'#ffffff'),(.9,'#ffffff')): x=e.elements.new(q); x.color=srgb(c)
    n.links.new(a.outputs['Fac'],w.inputs[0]); n.links.new(w.outputs[0],f.inputs[0]); n.links.new(f.outputs[0],r.inputs[0]); n.links.new(r.outputs[0],b.inputs['Base Color']); return m
C=cloth('stripe',13.5); tie=mat('tie','#f7f5ee',.85,bump=(90,.3)); lab=mat('label','#fdfdfb',.6); ink=mat('ink','#141414',.6); thread=mat('thread','#efece2',.8)
def along(p,t):
    d=[0]
    for a,b in zip(p,p[1:]): d.append(d[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
    q=t*d[-1]
    for i in range(1,len(d)):
        if q<=d[i] or i==len(d)-1: k=(q-d[i-1])/((d[i]-d[i-1]) or 1); return tuple(p[i-1][j]+(p[i][j]-p[i-1][j])*k for j in(0,1))
def patch(name,top,bottom,left,right,z,nu=70,nv=150,across=False,wide=None,both=True):
    top,bottom,left,right=[spline(p,10) if len(p)>2 else p for p in(top,bottom,left,right)]; v=[];s=[]
    c=(top[0],top[-1],bottom[0],bottom[-1]); wide=wide or max(math.hypot(top[0][0]-top[-1][0],top[0][1]-top[-1][1]),math.hypot(bottom[0][0]-bottom[-1][0],bottom[0][1]-bottom[-1][1]))
    T=[along(top,i/nu) for i in range(nu+1)]; B=[along(bottom,i/nu) for i in range(nu+1)]; tall=math.hypot(left[0][0]-left[-1][0],left[0][1]-left[-1][1])
    for j in range(nv+1):
        q=j/nv; l=along(left,q); r=along(right,q)
        for i in range(nu+1):
            u=i/nu; x,y=[(1-q)*T[i][k]+q*B[i][k]+(1-u)*l[k]+u*r[k]-((1-u)*(1-q)*c[0][k]+u*(1-q)*c[1][k]+(1-u)*q*c[2][k]+u*q*c[3][k]) for k in(0,1)]
            v.append(P(x,y,z(u,q,x,y))); s.append(q*tall if across else u*wide)
    f=[(j*(nu+1)+i,(j+1)*(nu+1)+i,(j+1)*(nu+1)+i+1,j*(nu+1)+i+1) for j in range(nv) for i in range(nu)]
    d=bpy.data.meshes.new(name); d.from_pydata(v,[],f); o=bpy.data.objects.new(name,d); bpy.context.collection.objects.link(o); a=d.attributes.new('s','FLOAT','POINT')
    for i,k in enumerate(s): a.data[i].value=k+400
    for g in d.polygons: g.use_smooth=True
    d.materials.append(C); w=o.modifiers.new('w','SOLIDIFY'); w.thickness=.012; return o
puff=lambda u,a=.35: min(1,min(u,1-u)/a) if u*(1-u)>0 else 0
soft=lambda u,a=.3: math.sin(math.pi/2*max(0,puff(u,a)))
g=lambda x,c,w: math.exp(-((x-c)/w)**2)
# folds: they start at the shoulders and the ties, and open towards the hem
def left_front(u,q,x,y):
    fan=(.2+.8*q)*1.75
    return .05+.2*soft(u)*soft(min(1,q+.25),.3)+fan*(.075*math.sin(9.5*u+1.2*q+.4)+.05*math.sin(20*u-2.2*q)+.02*math.sin(41*u+3*q))+.15*g(u-.32*q,.42,.05)*q-.06*g(u+.25*q,.72,.05)+.05*g(u,.97,.06)
def right_front(u,q,x,y):
    fan=(.2+.8*q)*1.75
    bib=.03 if x>405 and y<655 and x<585-max(0,(y-520))**2/260 else 0
    return .05+.2*soft(u)*soft(min(1,q+.25),.3)+fan*(.07*math.sin(8.5*u-1.4*q+2)+.05*math.sin(18*u+2.4*q+1)+.02*math.sin(39*u-2*q))+.16*g(u-.3*q,.38,.05)*q-.06*g(u,.7,.045)*q+bib+.05*g(u,.03,.06)
sleeve=lambda k:(lambda u,q,x,y: -.1+.2*soft(u,.45)+.07*math.sin(7*u+9*q*k+1)*soft(u)+.055*math.sin(26*q+5*u*k)*soft(u)*(.4+q)+.025*math.sin(47*q-7*u)*soft(u))
patch('back',[(300,190),(400,205),(510,190)],[(250,1130),(330,1142),(420,1166),(520,1180),(585,1165),(640,1130)],[(300,190),(250,1130)],[(510,190),(640,1130)],lambda u,q,x,y:-.16+.05*math.sin(17*u+2*q)*q+.03*math.sin(33*u)*q)
patch('yoke',[(305,185),(400,200),(505,185)],[(318,290),(400,296),(492,290)],[(305,185),(318,290)],[(505,185),(492,290)],lambda u,q,x,y:-.1-.03*soft(q),40,40,True)
patch('collarback',[(300,163),(350,188),(400,196),(455,190),(510,178)],[(318,204),(355,218),(400,224),(450,218),(492,208)],[(300,163),(318,204)],[(510,178),(492,208)],lambda u,q,x,y:-.04+.03*math.sin(22*u),60,12,True)
patch('left',[(168,245),(235,196),(300,163),(322,235),(346,322)],[(128,1138),(185,1110),(250,1146),(300,1087),(352,1093),(404,1086)],[(168,245),(150,335),(154,480),(140,640),(118,850),(104,960),(112,1060),(128,1138)],[(346,322),(368,410),(386,500),(397,600),(402,800),(404,1086)],left_front,130,200)
patch('right',[(444,322),(480,250),(510,178),(560,204),(615,232)],[(392,1088),(470,1112),(530,1086),(575,1093),(590,1146),(650,1172),(685,1140)],[(444,322),(422,410),(402,500),(390,600),(390,800),(392,1088)],[(615,232),(640,345),(642,480),(672,600),(692,720),(698,900),(691,1040),(685,1140)],right_front,130,200)
patch('sleeveL',[(168,245),(150,335),(154,480),(140,640)],[(50,926),(110,936)],[(168,245),(140,345),(103,520),(76,700),(50,926)],[(140,640),(136,720),(128,810),(110,936)],sleeve(1),50,170,wide=150)
patch('sleeveR',[(672,600),(642,480),(640,345),(615,232)],[(692,960),(757,958)],[(672,600),(692,720),(700,880),(692,960)],[(615,232),(645,340),(692,520),(727,690),(757,958)],sleeve(-1),50,170,wide=150)
cuff=lambda u,q,x,y:.02+.13*soft(u,.4)+.012*math.sin(17*u)
patch('cuffL',[(46,922),(112,934)],[(31,993),(105,1010)],[(46,922),(31,993)],[(112,934),(105,1010)],cuff,30,24,True); patch('cuffR',[(690,957),(760,955)],[(692,1026),(766,1025)],[(690,957),(692,1026)],[(760,955),(766,1025)],cuff,30,24,True)
# the collar goes around and hangs open
patch('collarL',[(300,163),(322,178)],[(344,326),(366,304)],[(300,163),(318,235),(344,326)],[(322,178),(343,240),(366,304)],lambda u,q,x,y:.2+.05*soft(u)+.02*math.sin(9*q),14,60,False,34)
patch('collarR',[(488,192),(510,178)],[(424,306),(446,326)],[(488,192),(452,246),(424,306)],[(510,178),(482,244),(446,326)],lambda u,q,x,y:.2+.05*soft(u)+.02*math.sin(8*q+1),14,60,False,34)
patch('stand',[(340,314),(390,322),(444,312)],[(350,346),(395,352),(440,348)],[(340,314),(350,346)],[(444,312),(440,348)],lambda u,q,x,y:-.02+.02*math.sin(12*u),40,14,True)
slab('label',70/K,27/K,.008,.005,lab,P(396,267,-.055),.002); text('HED MAYNER',.047,ink,P(396,267,-.05),font='/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',d=.0005)
# the seam on the chest, and those at the edges
def seam(p,z,r=.005): tube('seam',[P(x,y,z(x,y)) for x,y in spline(p,8)],r,thread,res=2)
seam([(402,655),(450,664),(505,665),(548,640),(572,590),(582,520),(584,470)],lambda x,y:.4-.0*x)
def lace(p,w=12):
    q=spline([P(*a) for a in p],8); r=[]
    for i,a in enumerate(q):
        d=(Vector(q[min(i+1,len(q)-1)])-Vector(q[max(i-1,0)])).normalized(); s=d.cross(Vector((0,0,1))).normalized(); n=s.cross(d); tw=.35*math.sin(i*.35); s,n=s*math.cos(tw)+n*math.sin(tw),n*math.cos(tw)-s*math.sin(tw)
        r.append([tuple(Vector(a)+s*x+n*y) for x,y in oval(w/2/K,.012,12,3)])
    loft('tie',r,tie)
lace([(340,276,.3),(362,300,.36),(385,311,.4)]); lace([(385,311,.4),(410,304,.42),(432,298,.36)],14); lace([(380,306,.42),(372,330,.42),(376,376,.36)]); lace([(368,300,.42),(388,318,.46),(402,308,.42)],16)
lace([(382,524,.38),(400,520,.46),(414,528,.4)],16); lace([(386,526,.44),(381,600,.42),(388,720,.42),(383,830,.42),(391,921,.4)],13); lace([(410,524,.44),(419,590,.42),(412,650,.42),(410,703,.4)],13); lace([(392,514,.46),(397,524,.48),(395,536,.46)],13)
group((-6,8,0)); shoot('shirt',1.55)
