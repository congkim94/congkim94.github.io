# Cong's cat, a gray and cream tortoiseshell with green eyes. A body is made once, standing, and bent into each pose.
# Run it as: OUT=<folder> PX=440 SPP=36 <python> cat.py 0:66      (which of the pictures, see frames())
from kit import *
import numpy as np, random
from mathutils import noise
SIDES=(1,-1)
# where the joints are when it stands: x is forward, y is up, z is to the side. One unit is 100 mm
REST=dict(pelvis=(0,2.3),mid=(1.2,2.42),chest=(2.35,2.3),neck=(2.95,2.68),head=(3.38,3.12),nose=(3.98,2.96),
 hip=(.08,2.12),knee=(.62,1.38),hock=(-.12,.72),toe=(.08,.12),tip=(.42,.1), shoulder=(2.42,2.05),elbow=(2.12,1.32),wrist=(2.34,.5),paw=(2.4,.12),claw=(2.68,.1),
 t0=(-.3,2.42),t1=(-.85,2.5),t2=(-1.4,2.42),t3=(-1.95,2.4),t4=(-2.5,2.62))
HIP,SHO=.3,.27
BONES=[('pelvis','mid'),('mid','chest'),('chest','neck'),('neck','head'),('head','nose')]+[(f't{i}',f't{i+1}') for i in range(4)]+[('pelvis','t0')]
LEGS=[('hip','knee'),('knee','hock'),('hock','toe'),('toe','tip')],[('shoulder','elbow'),('elbow','wrist'),('wrist','paw'),('paw','claw')]
def lerp(a,b,t): return tuple(x+(y-x)*t for x,y in zip(a,b))
def ball(p,r,s=(1,1,1),rot=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=18,radius=r,location=p); o=bpy.context.object; o.scale=s; o.rotation_euler=(0,0,rot); return o
def limb(a,b,ra,rb,z,n=7,flat=1): return [ball((*lerp(a,b,i/n),z),ra+(rb-ra)*i/n,(1,1,flat)) for i in range(n+1)]
# Her head, measured in the photos. Seen from the front it is wider (1.04) than it is high (.85). From x, the back of the
# skull, to the nose: how high the top and the bottom are, and how wide it is to each side. The cheeks are the widest part
HEAD=[(2.93,3.3,2.66,.3),(3.05,3.45,2.62,.4),(3.2,3.56,2.62,.475),(3.35,3.605,2.65,.515),(3.48,3.59,2.69,.515),(3.58,3.535,2.72,.48),(3.67,3.46,2.735,.42),(3.76,3.36,2.745,.345),(3.84,3.265,2.75,.28),(3.92,3.185,2.76,.23),(3.985,3.12,2.775,.185),(4.03,3.065,2.81,.13),(4.05,3.02,2.86,.06)]
def skull():
    n=32; v=[]; f=[]; half=lambda c,p:math.copysign(abs(c)**(2/p),c)
    P=spline([(a,b,c) for a,b,c,_ in HEAD],4); W4=spline([(a,d,0) for a,_,_,d in HEAD],4)
    for (x,top,low),(_,wide,_) in zip(P,W4):
        mid=low+(top-low)*.42
        for i in range(n): a=2*math.pi*i/n; c,q=half(math.cos(a),2.15),half(math.sin(a),2.15); v.append((x,mid+q*((top-mid) if q>0 else (mid-low)),c*wide))
    for k in range(len(P)-1):
        for i in range(n): f.append((k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i))
    f+=[tuple(range(n))[::-1],tuple(range((len(P)-1)*n,len(P)*n))]; return mesh('skull',v,f,mat('x','#888888'))
def body():
    J=REST; parts=[]
    # trunk, deep at the chest and tucked up towards the hips
    for x,y,r in spline([(-.14,2.2,.42),(.3,2.2,.48),(.8,2.2,.47),(1.3,2.15,.51),(1.8,2.1,.57),(2.25,2.11,.58),(2.6,2.28,.48)],5): parts.append(ball((x,y,0),r,(1,1.03,.84)))
    for t,r in((0,.41),(.3,.36),(.6,.34),(1,.34)): parts.append(ball((*lerp((2.72,2.42),(3.3,3.02),t),0),r,(1,1,.92)))
    # head: the skull, two whisker pads and a chin
    parts+=[skull(),ball((3.93,2.935,.095),.135,(.95,.8,1.05)),ball((3.93,2.935,-.095),.135,(.95,.8,1.05)),ball((3.9,2.815,0),.105,(1,.8,1.1))]
    for s in SIDES:
        h=(HIP*s); parts+=[ball((.18,1.98,s*.28),.45,(.95,1.1,.6)),*limb(J['hip'],J['knee'],.36,.21,h,7,.8),*limb(J['knee'],J['hock'],.2,.1,h),*limb(J['hock'],J['toe'],.1,.1,h),ball((.2,.13,h),.13,(1.25,.8,1)),ball((.36,.12,h),.115,(1.1,.8,1.1))]
        f=(SHO*s); parts+=[ball((2.4,1.95,s*.28),.39,(.9,1.15,.6)),*limb(J['shoulder'],J['elbow'],.28,.17,f,7,.85),*limb(J['elbow'],J['wrist'],.155,.11,f),*limb(J['wrist'],J['paw'],.11,.11,f,3),ball((2.52,.13,f),.13,(1.2,.8,1)),ball((2.66,.12,f),.115,(1.1,.8,1.1))]
    T=[J[f't{i}'] for i in range(5)]; sp=spline([(*J['pelvis'],0)]+[(*p,0) for p in T],8)
    parts+=[ball(p,.15-.055*i/len(sp)) for i,p in enumerate(sp) if i>4]
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); bpy.ops.object.join(); o=bpy.context.object; o.name='cat'
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=.036; m2=o.modifiers.new('s','SMOOTH'); m2.factor=.5; m2.iterations=8
    bpy.ops.object.modifier_apply(modifier='r'); bpy.ops.object.modifier_apply(modifier='s'); return o
G,DG,C1,C2,W=[np.array(srgb(h)[:3]) for h in('#878180','#403c3d','#dcb592','#ab8f7b','#aeaaa9')]
def coat(p):
    """warm gray, ticked with fine streaks of peach, as in the photos. What is hers alone: a bar on the chest that
    goes up to her left shoulder, a blaze between the eyes, a brow, dark neck, crown and tail, and one peach paw"""
    x,y,z=p; n=lambda a,b,c,o=0:noise.noise(Vector((x*a+o,y*b,z*c+o))); big=n(1.3,1.5,1.7,3); mid=n(3.1,3.6,3.4,7); streak=n(5,14,13); fine=n(12,17,17,2); tick=n(24,28,28,5)
    spot=lambda c,w:math.exp(-sum(((a-b)/d)**2 for a,b,d in zip(p,c,w))); clip=lambda v:max(0,min(1,v))
    dark=clip(.34+mid*.7+streak*.8-fine*.6+tick*.6); dark=clip(dark+.75*spot((2.95,2.72,0),(.3,.2,.6))+.5*spot((3.35,3.62,0),(.28,.16,.3))+.55*clip((-1.5-x)/.6)+(.35 if y<.2 else 0))
    peach=clip((big*.45+mid*.3+streak*1.05+fine*.7+tick*.35-.12)*1.7)*.5*(1-.6*spot((2.95,2.72,0),(.3,.2,.6)))
    peach*=1-.5*clip((x-3.1)/.3)
    slant=y-2.2+.22*z # it rises towards her left, which is -z
    bar=1.6*math.exp(-(slant/.085)**2-((z+.2)/.36)**4)*clip((x-2.45)/.25); bar=max(bar,.8*spot((2.55,2.0,.42),(.2,.12,.2))) # and a small one on the other side
    marks=bar+.75*spot((3.72,3.43,-.03),(.16,.12,.035))+.6*spot((3.66,3.4,-.25),(.12,.045,.11))+.3*spot((3.66,3.4,.25),(.12,.04,.1))+.35*spot((3.7,2.95,.3),(.16,.08,.12))+(1.2*spot((2.42,.2,.36),(.2,.14,.12)))
    k=max(peach,clip(marks+fine*.35*min(marks,1))); c=G+(DG-G)*dark; c=c+(C2+(C1-C2)*clip(.4+fine*.8+.5*clip(marks))-c)*k
    c=c+(W-c)*(.55*spot((3.94,3.13,0),(.16,.09,.08))+.4*spot((2.62,1.75,0),(.25,.25,.2))+(.18 if y<1.75 and .3<x<2.2 else 0)) # paler on the nose, between the front legs and below
    return c
EYE=(3.75,3.235,.225); EYES={}; MOUTH=[]; BALL=.118
def sockets(o):
    """the eyes lie in the skull, on both sides of the nose. Finds its surface there, hollows it out, and sets the ball in it"""
    d=o.data; bpy.context.view_layer.update(); MOUTH.clear()
    for y,z in((2.93,0),(2.89,.01),(2.862,.04),(2.852,.08),(2.856,.12),(2.875,.165)): MOUTH.append(o.ray_cast(Vector((5,y,z)),Vector((-1,0,0)))[1].copy())
    for s in SIDES:
        way=Vector((.8,.08,s*.6)).normalized(); hit,at,n,_=o.ray_cast(Vector((*EYE[:2],s*EYE[2]))+way,-way); out=Vector((.86,.05,s*.5)).normalized(); EYES[s]=(at-out*(BALL+.022),out)
        for c,wide,deep in((at,.19,.075),(at+Vector((.05,-.07,-s*.085)),.1,.03)):
            for v in d.vertices:
                far=(v.co-c).length/wide
                if far<1: v.co-=out*deep*(1-far*far)**2
    d.update()
def build():
    o=body(); sockets(o); d=o.data; R=np.array([v.co[:] for v in d.vertices]); cols=np.array([coat(p) for p in R])
    for E,out in EYES.values(): near=np.exp(-(np.linalg.norm(R-np.array(E+out*BALL),axis=1)/.135)**6)[:,None]; cols+=(np.array(srgb('#262221')[:3])-cols)*near*.9 # the dark skin around the eyes
    lay=d.vertex_colors.new(name='coat')
    s=np.clip(np.where(cols<=.0031308,cols*12.92,1.055*np.clip(cols,1e-6,1)**(1/2.4)-.055),0,1)
    idx=np.array([l.vertex_index for l in d.loops]); lay.data.foreach_set('color',np.c_[s[idx],np.ones(len(idx))].astype('f').ravel())
    m=bpy.data.materials.new('fur'); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; a=n.nodes.new('ShaderNodeVertexColor'); a.layer_name='coat'; n.links.new(a.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.62; b.inputs['Sheen Weight'].default_value=.12; b.inputs['Specular IOR Level'].default_value=.35
    d.materials.clear(); d.materials.append(m)
    for p in d.polygons: p.use_smooth=True
    # which bone moves each point, and how much
    seg=[(a_,b_,0) for a_,b_ in BONES]+[(a_,b_,s_) for s_ in SIDES for L in LEGS for a_,b_ in L]; W_=np.zeros((len(R),len(seg)))
    for i,(a_,b_,s_) in enumerate(seg):
        leg=0 if a_ in('hip','knee','hock','toe') else 1; z=0 if s_==0 else s_*(HIP if leg==0 else SHO); A=np.array([*REST[a_],z]); B=np.array([*REST[b_],z]); t=np.clip(((R-A)@(B-A))/((B-A)@(B-A)),0,1); dist=np.linalg.norm(R-(A+t[:,None]*(B-A)),axis=1)
        rad={'pelvis':.5,'mid':.55,'chest':.55,'neck':.4,'head':.42}.get(a_,.18 if a_[0]=='t' and a_!='toe' else {'hip':.3,'shoulder':.27,'knee':.18,'elbow':.17}.get(a_,.12)); w=1/np.maximum(dist-rad*.7,.03)**4
        if s_: w*=(np.sign(R[:,2]+1e-9)==s_)|(abs(R[:,2])<.02); w*=np.where(R[:,0]>1.25,1.0,0) if leg else np.where(R[:,0]<1.25,1.0,0)
        if a_ in('neck','head'): w*=R[:,0]>2.6
        if a_=='head': w*=(R[:,0]-REST['neck'][0])*.77+(R[:,1]-REST['neck'][1])*.64>.42
        if a_ in('hip','shoulder'): w*=np.clip((2.12-R[:,1])/.7,0,1)
        if a_[0]=='t' and a_!='toe' or b_=='t0': w*=R[:,0]<-.1
        W_[:,i]=w
    # what is next to each other moves alike, so nothing folds where a leg meets the body
    W_/=W_.sum(1,keepdims=True); E=np.array([e.vertices[:] for e in d.edges]); E=np.r_[E,E[:,::-1]]; near=np.bincount(E[:,0],minlength=len(R))[:,None]; soft=np.clip((R[:,1:2]-.7)/.6,0,1)
    for _ in range(64): S=np.zeros_like(W_); np.add.at(S,E[:,0],W_[E[:,1]]); W_+=(S/near-W_)*.7*soft
    return o,R,seg,W_/W_.sum(1,keepdims=True)
def turn(a,b,P,s):
    """how a bone got from where it rests to where it is in the pose"""
    get=lambda n:P.get(n+('L' if s==1 else 'R'),P.get(n)) if s else P[n]
    A0,B0=REST[a],REST[b]; A1,B1=get(a),get(b); th=math.atan2(B1[1]-A1[1],B1[0]-A1[0])-math.atan2(B0[1]-A0[1],B0[0]-A0[0]); return A0,A1,th
def move(p,t,yaw=0):
    A0,A1,th=t; c,s=math.cos(th),math.sin(th)
    if yaw: cy,sy=math.cos(yaw),math.sin(yaw); q=p[:,0]-A0[0]-.05; p=np.c_[A0[0]+.05+q*cy-p[:,2]*sy,p[:,1],q*sy+p[:,2]*cy]
    x,y=p[:,0]-A0[0],p[:,1]-A0[1]; return np.c_[A1[0]+x*c-y*s,A1[1]+x*s+y*c,p[:,2]]
def reach(a,b,l1,l2,bend):
    """two bones from a to b, and the joint between them"""
    dx,dy=b[0]-a[0],b[1]-a[1]; d=math.hypot(dx,dy); d2=min(d,(l1+l2)*.995); k=(l1*l1-l2*l2+d2*d2)/(2*d2); h=math.sqrt(max(l1*l1-k*k,0)); ux,uy=dx/d,dy/d; e=(a[0]+ux*d2,a[1]+uy*d2); return (a[0]+ux*k-uy*h*bend,a[1]+uy*k+ux*h*bend),e
D=lambda a,b:math.dist(REST[a],REST[b])
def pose(pelvis=(0,2.3),back=0,chest=(2.35,2.3),front=0,arch=0,neck=40,look=-12,feet=None,tail=(170,188,180,155),step=None):
    """pelvis, chest: where they are. back, front: how they are turned, degrees. arch: how far the back is rounded.
    neck, look: which way neck and head go. feet: for each paw (hind L R, front L R) where it is, and how its foot is turned"""
    rot=lambda v,a:(v[0]*math.cos(a)-v[1]*math.sin(a),v[0]*math.sin(a)+v[1]*math.cos(a)); add=lambda a,b:(a[0]+b[0],a[1]+b[1]); P=dict(pelvis=pelvis,chest=chest)
    lean=math.atan2(chest[1]-pelvis[1],chest[0]-pelvis[0]); P['mid']=add(lerp(pelvis,chest,.51),rot((0,.12+arch),lean))
    ba,fa=math.radians(back),math.radians(front)
    P['neck']=add(chest,rot((.6,.38),fa)); n=math.radians(neck); P['head']=add(P['neck'],(math.cos(n)*D('neck','head'),math.sin(n)*D('neck','head'))); l=math.radians(look); P['nose']=add(P['head'],(math.cos(l)*.62,math.sin(l)*.62))
    hip=add(pelvis,rot((.08,-.18),ba)); sho=add(chest,rot((.07,-.25),fa)); feet=feet or [((.08,.12),0),((.08,.12),0),((2.4,.12),0),((2.4,.12),0)]
    for (toe,a),k in zip(feet[:2],'LR'):
        a=math.radians(a); P['toe'+k]=toe; P['tip'+k]=add(toe,rot((.34,-.02),a)); hock=add(toe,rot((-.2,.6),a)); kn,ho=reach(hip,hock,D('hip','knee'),D('knee','hock'),1); P['hip'+k]=hip; P['knee'+k]=kn; P['hock'+k]=ho
    for (paw,a),k in zip(feet[2:],'LR'):
        a=math.radians(a); P['paw'+k]=paw; P['claw'+k]=add(paw,rot((.28,-.02),a)); w=add(paw,rot((-.06,.38),a)); el,wr=reach(sho,w,D('shoulder','elbow'),D('elbow','wrist'),-1); P['shoulder'+k]=sho; P['elbow'+k]=el; P['wrist'+k]=wr
    q=add(pelvis,rot((-.3,.12),ba)); P['t0']=q
    for i,a in enumerate(tail): a=math.radians(a); q=add(q,(math.cos(a)*.55,math.sin(a)*.55)); P[f't{i+1}']=q
    return P
def lerp_pose(A,B,t): return {k:lerp(A[k],B[k],t) for k in A}
def patch(name,E,axis,size,rings,m,tilt=0):
    """a piece of a ball around E. rings: how far from the axis it goes, in degrees, as a function of the direction"""
    a=axis.normalized(); right=Vector((0,1,0)).cross(a).normalized(); up=a.cross(right); n=40; v=[]; f=[]
    rings=[(lambda t,p=p,q=q,k=k:p(t)+(q(t)-p(t))*k/6) for p,q in zip(rings,rings[1:]) for k in range(6)]+[rings[-1]] # it follows the ball
    for ring in rings:
        for i in range(n):
            t=2*math.pi*i/n; g=math.radians(ring(t)); q=right*math.cos(t+tilt)+up*math.sin(t+tilt); v.append(tuple(E+(a*math.cos(g)+q*math.sin(g))*size))
    for k in range(len(rings)-1):
        for i in range(n): f.append((k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i))
    return mesh(name,v,f,m)
def oval_(w,h,p=2): return lambda t:1/((abs(math.cos(t))/w)**p+(abs(math.sin(t))/h)**p)**(1/p)
def bez(a,b,c,t): return tuple((1-t)**2*x+2*t*(1-t)*y+t*t*z for x,y,z in zip(a,b,c))
def head_parts(yaw=0,shut=0,ears=0,wide=0):
    """eyes, ears, nose, mouth and whiskers, where they rest. shut: how far the lids close. ears: how far they are laid
    back. wide: how large the pupils are"""
    rnd=random.Random(3); skin=mat('ear','#7f6a63',.8,sheen=.3); back=mat('earb','#4a4546',.85,sheen=.3); down=mat('down','#a3958f',.8); eye=mat('eye','#86a552',.06,coat=1,noise=(12,'#aac06a')); pupil=mat('pupil','#040405',.05,coat=1); rim=mat('rim','#191718',.45); lid=mat('lid','#3d3837',.9); nose=mat('nose','#4a3534',.42); pink=mat('pink','#a26a5d',.45); wh=mat('whisk','#cfcac4',.5); L=[]
    for s in SIDES:
        # An ear starts at the crown and goes down to half way the side of the skull. Its outer edge stands upright, the
        # inner one slants. Between them it is hollow, and it is open to the front and a little to the side
        tip=(3.17-.26*ears,3.95-.22*ears,s*(.545+.1*ears)); I=[(3.4,3.47,s*.13),(3.36-.08*ears,3.83-.06*ears,s*.3),tip]; O=[(3.2,3.2,s*.47),(3.14-.12*ears,3.72-.08*ears,s*(.62+.03*ears)),tip]
        for m,g,k in((back,0,0),(skin,.014,.07)):
            v=[];f=[];nu,nv=14,14
            for a in range(nv+1):
                q=(a/nv)**.9; A=Vector(bez(*I,q*(1-k*.6))); B=Vector(bez(*O,q*(1-k*.6))); deep=.19*(1-q**1.8)*(1-k)
                for i in range(nu+1): u=k+(1-2*k)*i/nu; v.append(tuple(A.lerp(B,u)+Vector((-.9,0,-s*.25))*deep*math.sin(math.pi*u)**.8+Vector((g,0,s*g*.4))))
            for a in range(nv):
                for i in range(nu): p=a*(nu+1)+i; f.append((p,p+1,p+nu+2,p+nu+1))
            o=mesh('ear',v,f,m); o.modifiers.new('s','SOLIDIFY').thickness=.012; L.append(o)
        for i in range(5): t=rnd.uniform(-.02,.02); a,b,c=tip; L.append(tube('tuft',[(a,b-.02,c),(a+t,b+.03,c+s*(.012+t)),(a+t*2,b+.075+t,c+s*(.02+t*2))],.004,back,res=1,radii=[1,.7,.15]))
        for i in range(16): # the down inside, from the inner edge
            q=rnd.uniform(.12,.55); A=Vector(bez(*I,q)); B=Vector(bez(*O,min(q+.16,1))); L.append(tube('down',[tuple(A+Vector((.012,0,0))),tuple(A.lerp(B,.25)+Vector((.015,.03,0))),tuple(A.lerp(B,rnd.uniform(.4,.6))+Vector((-.02,.05,0)))],.0028,down,res=1,radii=[1,.8,.2]))
        # an eye: the ball, the pupil on it, and the lids, which leave an almond open that slants down to the nose
        E,out=EYES[s]; ahead=(out*.82+Vector((.18,-.01,0))).normalized(); e=ball(E,BALL); e.data.materials.append(eye); add(e); L.append(e)
        L.append(patch('pupil',E,ahead,BALL*1.006,[lambda t:0.01,oval_(9+17*wide,25+3*wide,2)],pupil))
        tilt=math.radians(-15)*s; open_=oval_(56,max(41*(1-shut),1.5),1.6); L.append(patch('rim',E,out,BALL*1.035,[open_,lambda t:open_(t)+8,lambda t:open_(t)+20],rim,tilt)); L.append(patch('lid',E,out,BALL*1.05,[lambda t:open_(t)+13,lambda t:max(open_(t)+24,72),lambda t:105],lid,tilt))
        if shut<.3: g=ball(E+(ahead+Vector((0,.3,.12))).normalized()*BALL,.011); g.data.materials.append(mat('gl','#ffffff',.1,emit=2)); L.append(g)
        for i in range(5): a=-.2+.11*i; L.append(tube('w',[(3.98,2.93+a*.12,s*.15),(4.03,2.95+a*.5,s*.42),(3.9,2.84+a*1.0,s*.8)],.0032,wh,res=1,radii=[1,.8,.2]))
        # its nostril, and its half of the mouth
        o=ball((4.066,3.0,s*.042),.017,(.7,.75,1.2)); o.data.materials.append(rim); add(o); L.append(o)
        L.append(tube('mouth',[(p.x+.014,p.y,s*p.z) for p in MOUTH],.0075,rim,res=2,radii=[1,1,1,1,.8,.4]))
    o=ball((4.028,3.022,0),.06,(.62,.62,1.35)); o.data.materials.append(nose); add(o); L.append(o); o=ball((4.045,2.985,0),.037,(.7,.95,.85)); o.data.materials.append(pink); add(o); L.append(o); return L
def render(name,P,cat,yaw=0,shut=0,ears=0,puff=0,wide=0):
    o,R,seg,W_=cat; yaw=math.radians(yaw); out=np.zeros_like(R)
    for i,(a,b,s) in enumerate(seg): out+=W_[:,i:i+1]*move(R,turn(a,b,P,s),{'head':yaw,'neck':yaw*.4}.get(a,0))
    # the chest and hips follow half way, or the sides would fold
    o.data.vertices.foreach_set('co',out.astype('f').ravel()); o.data.update()
    t=turn('head','nose',P,0); A0,A1,th=t; H=head_parts(yaw,shut,ears,wide); e=bpy.data.objects.new('h',None); bpy.context.collection.objects.link(e)
    M=Matrix.Translation((*A1,0))@Matrix.Rotation(th,4,'Z')@Matrix.Translation((.05,0,0))@Matrix.Rotation(-yaw,4,'Y')@Matrix.Translation((-A0[0]-.05,-A0[1],0))
    for q in H: q.matrix_world=M@q.matrix_basis
    if not o.particle_systems:
        o.modifiers.new('fur','PARTICLE_SYSTEM'); p=o.particle_systems[0].settings; p.type='HAIR'; p.count=30000; p.hair_length=.1; p.hair_step=3; p.child_type='INTERPOLATED'; p.child_percent=1; p.rendered_child_count=6; p.child_length=1; p.clump_factor=.25; p.roughness_2=.006; p.root_radius=.6; p.tip_radius=.1; p.radius_scale=.009; p.tangent_factor=0; p.brownian_factor=.005; p.object_align_factor=(-.03,-.011,0); p.length_random=.4
        # it is shorter on its face and legs, and there is none on the eyes and nose
        ramp=lambda x,a,b:np.clip((x-a)/(b-a),0,1); far=lambda p,q:np.sqrt(((p-np.array(q))**2).sum(1)); Z=np.c_[R[:,:2],abs(R[:,2])]
        long=np.minimum(1-(.5*ramp(R[:,0],2.9,3.3)+.2*ramp(R[:,0],3.6,3.9)),.5+.5*ramp(R[:,1],.5,1.7)); long=np.where(R[:,0]<-.9,np.maximum(long,.85),long)*ramp(far(Z,[*(EYES[1][0]+EYES[1][1]*BALL)]),.108,.165)*ramp(far(Z,(4.05,3.0,0)),.07,.14)
        g=o.vertex_groups.new(name='long'); steps=np.round(long*12).astype(int)
        for k in range(13): g.add(np.where(steps==k)[0].tolist(),k/12,'REPLACE')
        o.particle_systems[0].vertex_group_length='long'
    o.particle_systems[0].settings.normal_factor=.05+.05*puff # after hair_length, which changes it
    return H,e
# --- what it does. Each returns the pose of a frame, and how it holds its head
STAND=lambda **k:pose(**k)
def gallop(t):
    """a bound: it gathers, pushes off with both hind legs, stretches, and lands on the front ones"""
    w=2*math.pi*t; g=math.cos(w) # 1: gathered, -1: stretched
    px=.24*g; py=2.2+.17*math.sin(w+.5); cy=2.2-.19*math.sin(w+.2); cx=2.52-.34*g
    def paw(home,far,back,ph,lift,bend=66):
        u=(t+ph)%1
        if u<.36: q=u/.36; return ((home+far-(far+back)*q,.12),-12*max(0,q-.7)/.3)       # on the ground, going back under it
        q=(u-.36)/.64; e=q*q*(3-2*q); return ((home-back+(far+back)*e,.12+lift*math.sin(math.pi*q)**.8),-12*(1-q)-bend*math.sin(math.pi*q)*(1-q*.4))
    f=[paw(.15,1.25,1.25,.05,.36,30),paw(.15,1.1,1.35,-.03,.36,30),paw(2.5,1.35,1.15,.52,.95),paw(2.5,1.15,1.25,.42,.95)]
    return pose(pelvis=(px,py),back=15*g,chest=(cx,cy),front=-9*g,arch=.24*g+.02,neck=20-6*math.sin(w),look=-8+5*math.sin(w),feet=f,tail=(168-14*g,174-6*g,182+10*g,188+18*g)),dict(yaw=14,ears=.45,wide=.6)
def walk(t):
    """a stalk: low, with the head level"""
    w=2*math.pi*t
    def paw(home,ph):
        u=(t+ph)%1
        if u<.62: return ((home+.55-1.1*u/.62,.12),-14*max(0,u-.5)/.12)
        q=(u-.62)/.38; e=q*q*(3-2*q); return ((home-.55+1.1*e,.12+.34*math.sin(math.pi*q)),-14*(1-q)-42*math.sin(math.pi*q))
    return pose(pelvis=(0,2.1+.04*math.sin(2*w)),back=2,chest=(2.35,1.98+.05*math.sin(2*w+1.6)),front=-4,arch=.04,neck=2,look=-14,feet=[paw(.1,0),paw(.1,.5),paw(2.5,.25),paw(2.5,.75)],tail=(206,200,186+4*math.sin(w),168+12*math.sin(w-.8))),dict(yaw=20,wide=.45)
FEET=[((.16,.12),0),((-.06,.12),0),((2.5,.12),0),((2.34,.12),0)]
def swish(k,u): """a wave that runs to the tip of the tail"""; return [k*n*math.sin(2*math.pi*u-n*.7) for n in(.1,.3,.7,1.2)]
def tail(base,k=0,u=0): return tuple(a+b for a,b in zip(base,swish(k,u)))
# flat on its front paws, hind quarters up, and those tread from side to side before it goes
CROUCH=lambda s=0,u=0:pose(pelvis=(.0+.05*s,1.86+.05*s),back=-6,chest=(2.2,1.36),front=-10,arch=.02,neck=26,look=-4,feet=[((.3,.12),0),((.06,.12),0),((3.0,.12),0),((2.8,.12),0)],tail=tail((172,182,176,160),18,u))
READY=lambda u=0:pose(pelvis=(0,2.2),back=3,chest=(2.3,2.16),front=-2,arch=.05,neck=26,look=-38,feet=FEET,tail=tail((206,198,178,150),10,u))
def bat(u,v,a,dip):
    """one front paw: up, out and down. u, v: where it is, a: how it is turned"""
    f=list(FEET); f[2]=((u,v),a); return pose(pelvis=(-.08,2.16),back=5,chest=(2.24+.1*dip,2.18-.16*dip),front=4-8*dip,arch=.06,neck=24-8*dip,look=-42,feet=f,tail=tail((204,196,176,150),12,u))
# up on its hind legs, through the air, and down with both front paws on the ball. The page moves it on
POUNCE=[pose(pelvis=(.1,1.75),back=22,chest=(2.05,2.45),front=22,arch=.06,neck=30,look=-22,feet=[((-.05,.12),-8),((-.2,.12),-8),((2.75,1.5),-70),((2.6,1.3),-70)],tail=(196,190,180,168)),
    pose(pelvis=(-.05,2.55),back=10,chest=(2.2,3.05),front=8,arch=.05,neck=18,look=-38,feet=[((-.95,1.05),-60),((-1.1,1.2),-60),((3.3,2.05),-35),((3.15,1.85),-40)],tail=(182,186,190,192)),
    pose(pelvis=(.05,2.9),back=-14,chest=(2.2,2.55),front=-22,arch=.3,neck=8,look=-50,feet=[((-.3,1.35),-70),((-.45,1.5),-70),((3.35,1.0),-20),((3.2,.85),-25)],tail=(158,166,178,188)),
    pose(pelvis=(.1,2.45),back=-14,chest=(2.15,1.6),front=-20,arch=.2,neck=12,look=-46,feet=[((.35,.5),-40),((.15,.7),-45),((3.2,.35),-10),((3.05,.3),-10)],tail=(150,158,172,184)),
    pose(pelvis=(.1,2.0),back=-4,chest=(2.2,1.5),front=-10,arch=.1,neck=22,look=-44,feet=[((.3,.12),0),((.08,.12),0),((3.05,.2),0),((2.85,.2),0)],tail=(166,170,172,170))]
SIT=lambda k=0,u=0,neck=70,look=-14:pose(pelvis=(.55,1.0),back=52,chest=(1.72,2.42),front=40,arch=.1,neck=neck,look=look,feet=[((.98,.12),0),((.86,.12),0),((2.06,.12),0),((1.94,.12),0)],tail=tail((222,196,174,156),k,u))
FRIGHT=pose(pelvis=(.2,2.75),back=6,chest=(2.2,2.7),front=-6,arch=.45,neck=40,look=-10,feet=[((.35,.75),-30),((.15,.6),-35),((2.5,.8),-30),((2.3,.62),-40)],tail=(130,112,100,96))
def frames():
    """name, pose, and how it holds its head. round: how far it is turned towards who looks at it"""
    F=[]; add=lambda n,P,**k:F.append((n,P,k)); A,B=READY(),SIT()
    for i in range(12): P,k=gallop(i/12); add('run',P,**k)
    for i in range(12): P,k=walk(i/12); add('walk',P,**k)
    for i in range(2): add('ready',READY(i*.3),yaw=26,wide=.4)
    for i in range(6): add('crouch',CROUCH(math.sin(i/3*math.pi),i/6),yaw=22,ears=.1,wide=1)
    for v in((2.6,.6,-45,0),(2.8,1.25,-60,0),(3.25,1.3,-40,.3),(3.6,.7,-20,.8),(3.45,.22,-5,1),(2.95,.14,0,.5)): add('bat',bat(*v),yaw=22,wide=.8)
    for i,P in enumerate(POUNCE): add('pounce',P,yaw=16,ears=.2,wide=1)
    for a in(36,64,90): add('turn',READY(),yaw=[30,20,0][a//30-1],round=a,wide=.4) # the page has them again, the other way around
    for t in(.3,.6,.85): add('down',lerp_pose(A,B,t),yaw=32)
    for i in range(8): add('sit',SIT(16,i/8),yaw=40,wide=.35)
    for y in(56,72): add('look',SIT(),yaw=y,wide=.55)
    for q in(.5,1): add('blink',SIT(),yaw=72,shut=q,wide=.55)
    for i in range(2): add('up',SIT(0,0,[80,84][i],[22,34][i]),yaw=30,wide=.6)
    add('fright',lerp_pose(A,FRIGHT,.55),yaw=30,ears=.5,puff=.6,wide=1); add('fright',FRIGHT,yaw=30,ears=.9,puff=1,wide=1); add('fright',lerp_pose(FRIGHT,A,.6),yaw=28,ears=.8,puff=.8,wide=1)
    return F
if __name__=='__main__':
    # which of the frames, as from:to. All of them share one picture area and one light, so that they fit together
    F=frames(); a,b=[int(v) for v in(sys.argv[1] if len(sys.argv)>1 else f'0:{len(F)}').split(':')]
    if len(sys.argv)>2: print(' '.join(f[0] for f in F)); raise SystemExit
    for i in range(a,min(b,len(F))):
        random.seed(5); start(); cat=build(); n,P,k=F[i]; round_=k.pop('round',13); render(n,P,cat,**k)
        mid=Vector((1.3,0,0)); a=math.radians(round_); group((4,-round_,0),at=mid-Vector((mid.x*math.cos(a),0,mid.x*math.sin(a)))) # around its middle
        shoot(f'cat{i:02d}',1.35,pad=1,rim=2,box=(Vector((-3.2,-.12,-1.2)),Vector((4.9,5.15,1.2))))
