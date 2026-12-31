# Cong's cat, a gray and cream tortoiseshell with green eyes. A body is made once, standing, and bent into each pose.
# Run it as: OUT=<folder> PX=280 SPP=32 <python> cat.py stand 0      (a pose and its frame, or several of them)
from kit import *
import numpy as np, random
from mathutils import noise
SIDES=(1,-1)
# where the joints are when it stands: x is forward, y is up, z is to the side. One unit is 100 mm
REST=dict(pelvis=(0,2.3),mid=(1.2,2.42),chest=(2.35,2.3),neck=(2.95,2.68),head=(3.38,3.12),nose=(3.98,2.96),
 hip=(.08,2.12),knee=(.62,1.38),hock=(-.12,.72),toe=(.08,.12),tip=(.42,.1), shoulder=(2.42,2.05),elbow=(2.12,1.32),wrist=(2.34,.5),paw=(2.4,.12),claw=(2.68,.1),
 t0=(-.3,2.42),t1=(-.85,2.5),t2=(-1.4,2.42),t3=(-1.95,2.4),t4=(-2.5,2.62))
HIP,SHO=.36,.33
BONES=[('pelvis','mid'),('mid','chest'),('chest','neck'),('neck','head'),('head','nose')]+[(f't{i}',f't{i+1}') for i in range(4)]+[('pelvis','t0')]
LEGS=[('hip','knee'),('knee','hock'),('hock','toe'),('toe','tip')],[('shoulder','elbow'),('elbow','wrist'),('wrist','paw'),('paw','claw')]
def lerp(a,b,t): return tuple(x+(y-x)*t for x,y in zip(a,b))
def ball(p,r,s=(1,1,1),rot=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=18,radius=r,location=p); o=bpy.context.object; o.scale=s; o.rotation_euler=(0,0,rot); return o
def limb(a,b,ra,rb,z,n=7,flat=1): return [ball((*lerp(a,b,i/n),z),ra+(rb-ra)*i/n,(1,1,flat)) for i in range(n+1)]
def body():
    J=REST; parts=[]
    # trunk, deep at the chest and tucked up towards the hips
    for x,y,r in spline([(-.14,2.2,.47),(.3,2.2,.55),(.8,2.17,.56),(1.3,2.12,.59),(1.8,2.08,.63),(2.25,2.1,.64),(2.62,2.26,.54)],5): parts.append(ball((x,y,0),r,(1,1.03,.84)))
    for t,r in((0,.47),(.3,.43),(.6,.39),(1,.37)): parts.append(ball((*lerp((2.72,2.42),(3.3,3.02),t),0),r,(1,1,.92)))
    # head: a wide skull, cheeks, a short muzzle
    parts+=[ball((3.4,3.2,0),.52,(1,.92,1.04)),ball((3.66,3.09,0),.36,(1,.84,1.05)),ball((3.87,2.98,.1),.175,(.95,.82,1)),ball((3.87,2.98,-.1),.175,(.95,.82,1)),ball((3.82,2.87,0),.16,(1,.7,1)),ball((3.83,3.12,0),.16,(1.1,.8,.7))]
    for s in SIDES:
        parts+=[ball((3.5,3.0,s*.28),.26,(1,.9,.8))]
        h=(HIP*s); parts+=[ball((.18,1.98,s*.3),.52,(.95,1.12,.62)),*limb(J['hip'],J['knee'],.42,.27,h,7,.8),*limb(J['knee'],J['hock'],.26,.125,h),*limb(J['hock'],J['toe'],.13,.125,h),ball((.2,.13,h),.15,(1.25,.8,1)),ball((.36,.12,h),.13,(1.1,.8,1.1))]
        f=(SHO*s); parts+=[ball((2.4,1.95,s*.3),.45,(.9,1.15,.6)),*limb(J['shoulder'],J['elbow'],.34,.22,f,7,.85),*limb(J['elbow'],J['wrist'],.2,.135,f),*limb(J['wrist'],J['paw'],.135,.135,f,3),ball((2.52,.13,f),.15,(1.2,.8,1)),ball((2.66,.12,f),.125,(1.1,.8,1.1))]
    T=[J[f't{i}'] for i in range(5)]; sp=spline([(*J['pelvis'],0)]+[(*p,0) for p in T],8)
    parts+=[ball(p,.2-.08*i/len(sp)) for i,p in enumerate(sp) if i>4]
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); bpy.ops.object.join(); o=bpy.context.object; o.name='cat'
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=.05; m2=o.modifiers.new('s','SMOOTH'); m2.factor=.5; m2.iterations=7
    bpy.ops.object.modifier_apply(modifier='r'); bpy.ops.object.modifier_apply(modifier='s'); return o
G,DG,C1,C2,W=[np.array(srgb(h)[:3]) for h in('#737177','#4f4d53','#b8987d','#957964','#b3b0ae')]
def coat(p):
    """gray, brindled with cream in patches that have no order, as in the photo"""
    x,y,z=p; big=noise.noise(Vector((x*1.15,y*1.3,z*1.6+3))); mid=noise.noise(Vector((x*3.1+7,y*3.4,z*3.3))); fine=noise.noise(Vector((x*11,y*9,z*11)))
    tick=noise.noise(Vector((x*24,y*20,z*24))); k=max(0,min(1,(big*.7+mid*.65+fine*.75+tick*.5-.13)*1.9))*.72; c=G+(DG-G)*max(0,min(1,.45+mid*.9-fine*.5)); cream=C2+(C1-C2)*max(0,min(1,.5+fine*1.2))
    band=math.exp(-((x-2.95)/.2)**2-((y-2.2)/.17)**2)*(1.3 if z>-.4 else .6); k=max(k*.85,min(1,band+fine*.3*band)*1.05) # the cream bar on its chest
    c=c+(cream-c)*k
    if x>3.72 and y<3.02: c=c+(W-c)*.45 # around the mouth
    if y<1.75 and .3<x<2.2: c=c+(W-c)*.25
    return c
def build():
    o=body(); d=o.data; R=np.array([v.co[:] for v in d.vertices]); cols=np.array([coat(p) for p in R]); lay=d.vertex_colors.new(name='coat')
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
        if a_ in('hip','shoulder'): w*=np.clip((2.35-R[:,1])/.5,0,1)
        if a_[0]=='t' and a_!='toe' or b_=='t0': w*=R[:,0]<-.1
        W_[:,i]=w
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
EYE=(3.83,3.2,.235)
def head_parts(yaw=0,shut=0,ears=0):
    """eyes, ears, nose and whiskers, where they rest"""
    skin=mat('ear','#8f7470',.7,sheen=.3); back=mat('earb','#5d5c62',.8,sheen=.3); eye=mat('eye','#9fbf6a',.08,coat=1,noise=(9,'#c4cf7a')); pupil=mat('pupil','#050506',.05,coat=1); rim=mat('rim','#161517',.4); nose=mat('nose','#8a5f59',.45); wh=mat('whisk','#f2f0ec',.5); L=[]
    for s in SIDES:
        # an ear is a leaf that is bent into half a cone
        for m,g,k in((back,0,1),(skin,.012,.84)):
            v=[];f=[];nu,nv=12,10
            for j in range(nv+1):
                q=j/nv; w=.3*k*(1-q**1.7)**.8+.004
                for i in range(nu+1):
                    a=(i/nu-.5)*2.5; o_=math.radians(38)*s; fx,fz=-math.cos(a)*w*.55+g*1.5,math.sin(a)*w; c=(3.3+.02*q-ears*.16*q+fx*math.cos(o_)-fz*math.sin(o_), 3.5+.6*k*q+(1-k)*.05-ears*.14*q, s*(.3+.12*q)+fx*math.sin(o_)+fz*math.cos(o_)); v.append(c)
            for j in range(nv):
                for i in range(nu): p=j*(nu+1)+i; f.append((p,p+1,p+nu+2,p+nu+1))
            o=mesh('ear',v,f,m); o.modifiers.new('s','SOLIDIFY').thickness=.018; L.append(o)
        E=Vector((*EYE[:2],s*EYE[2])); out=Vector((.84,.12,s*.52)).normalized(); R=out.to_track_quat('Z','Y')
        r=ball(E-out*.014,.137,(1,1,1)); r.data.materials.append(rim); L.append(r); e=ball(E+out*.012,.12,(1,1,1)); e.data.materials.append(eye); L.append(e)
        for o in(r,e): o.scale=(1,.9*(1-shut*.8),1); add(o)
        u=ball(E+out*.104,.058,(1,1,1)); u.scale=(1.35*(1-shut*.8),.6,.62); u.rotation_mode='QUATERNION'; u.rotation_quaternion=R; u.data.materials.append(pupil); add(u); L.append(u)
        g=ball(E+out*.118+Vector((0,.04,-s*.02)),.014); g.data.materials.append(mat('gl','#ffffff',.1,emit=2)); L.append(g)
        for i in range(6): a=(-.3+.13*i); L.append(tube('w',[(3.92,2.97,s*.15),(4.0,2.97+a*.35,s*.45),(3.92,2.93+a*.8,s*.82)],.0055,wh,res=1,radii=[1,.8,.2]))
    n=ball((4.035,3.045,0),.052,(.7,.72,1)); n.data.materials.append(nose); add(n); L.append(n); return L
def render(name,P,cat,yaw=0,shut=0,ears=0,puff=0):
    o,R,seg,W_=cat; yaw=math.radians(yaw); out=np.zeros_like(R)
    for i,(a,b,s) in enumerate(seg): out+=W_[:,i:i+1]*move(R,turn(a,b,P,s),{'head':yaw,'neck':yaw*.4}.get(a,0))
    # the chest and hips follow half way, or the sides would fold
    o.data.vertices.foreach_set('co',out.astype('f').ravel()); o.data.update()
    t=turn('head','nose',P,0); A0,A1,th=t; H=head_parts(yaw,shut,ears); e=bpy.data.objects.new('h',None); bpy.context.collection.objects.link(e)
    M=Matrix.Translation((*A1,0))@Matrix.Rotation(th,4,'Z')@Matrix.Translation((.05,0,0))@Matrix.Rotation(-yaw,4,'Y')@Matrix.Translation((-A0[0]-.05,-A0[1],0))
    for q in H: q.matrix_world=M@q.matrix_basis
    if not o.particle_systems:
        o.modifiers.new('fur','PARTICLE_SYSTEM'); p=o.particle_systems[0].settings; p.type='HAIR'; p.count=26000; p.hair_length=.1; p.hair_step=3; p.child_type='INTERPOLATED'; p.child_percent=1; p.rendered_child_count=5; p.child_length=1; p.clump_factor=.25; p.roughness_2=.012; p.root_radius=.6; p.tip_radius=.1; p.radius_scale=.011; p.tangent_factor=0; p.brownian_factor=.012; p.object_align_factor=(-.04,-.014,0); p.length_random=.4
        # it is shorter on its face and legs, and there is none on the eyes and nose
        ramp=lambda x,a,b:np.clip((x-a)/(b-a),0,1); far=lambda p,q:np.sqrt(((p-np.array(q))**2).sum(1)); Z=np.c_[R[:,:2],abs(R[:,2])]
        long=np.minimum(1-.6*ramp(R[:,0],3.35,3.75),.5+.5*ramp(R[:,1],.5,1.7)); long=np.where(R[:,0]<-.9,np.maximum(long,.85),long)*ramp(far(Z,EYE),.125,.23)*ramp(far(Z,(4.035,3.045,0)),.05,.13)
        g=o.vertex_groups.new(name='long'); steps=np.round(long*12).astype(int)
        for k in range(13): g.add(np.where(steps==k)[0].tolist(),k/12,'REPLACE')
        o.particle_systems[0].vertex_group_length='long'
    o.particle_systems[0].settings.normal_factor=.062+.035*puff # after hair_length, which changes it
    return H,e
# --- what it does. Each returns the pose of a frame, and how it holds its head
STAND=lambda **k:pose(**k)
def gallop(t):
    """a bound: it gathers, pushes off with both hind legs, stretches, and lands on the front ones"""
    w=2*math.pi*t; g=math.cos(w) # 1: gathered, -1: stretched
    px=.22*g; py=2.12+.16*math.sin(w+.5); cy=2.12-.2*math.sin(w+.2); cx=2.5-.32*g
    def paw(home,far,back,ph,lift):
        u=(t+ph)%1
        if u<.36: q=u/.36; return ((home+far-(far+back)*q,.12),0)       # on the ground, going back under its
        q=(u-.36)/.64; e=q*q*(3-2*q); return ((home-back+(far+back)*e,.12+lift*math.sin(math.pi*q)**.8),-70*math.sin(math.pi*q)*(1-q*.4))
    f=[paw(.15,1.25,1.25,.05,.75),paw(.15,1.1,1.35,-.03,.75),paw(2.5,1.35,1.15,.52,.85),paw(2.5,1.15,1.25,.42,.85)]
    return pose(pelvis=(px,py),back=10*g,chest=(cx,cy),front=-7*g,arch=.2*g+.02,neck=24-6*math.sin(w),look=-6+5*math.sin(w),feet=f,tail=(172-10*g,176,182+12*g,184+14*g)),dict(yaw=14,ears=.35)
def walk(t):
    w=2*math.pi*t
    def paw(home,ph):
        u=(t+ph)%1
        if u<.62: return ((home+.55-1.1*u/.62,.12),0)
        q=(u-.62)/.38; e=q*q*(3-2*q); return ((home-.55+1.1*e,.12+.32*math.sin(math.pi*q)),-42*math.sin(math.pi*q))
    return pose(pelvis=(0,1.98+.04*math.sin(2*w)),back=2,chest=(2.35,1.86+.04*math.sin(2*w+1.6)),front=-4,arch=.03,neck=8,look=-12,feet=[paw(.1,0),paw(.1,.5),paw(2.5,.25),paw(2.5,.75)],tail=(200,194,182,170+8*math.sin(w))),dict(yaw=20)
FEET=[((.12,.12),0),((.02,.12),0),((2.55,.12),0),((2.42,.12),0)]
CROUCH=lambda s=0,tail=0:pose(pelvis=(.05+.07*s,1.72),back=8,chest=(2.3,1.22),front=-10,arch=.05,neck=16,look=2,feet=[((.35,.12),0),((.2,.12),0),((2.95,.12),0),((2.75,.12),0)],tail=(196,190,178+tail,160+tail*1.6))
READY=lambda tail=0:pose(pelvis=(.0,1.95),back=4,chest=(2.3,1.95),front=-2,arch=.05,neck=14,look=-34,feet=FEET,tail=(196,190,182+tail,165+tail*1.5))
def bat(u,v):
    """one front paw: up, out and down. u, v: where it is"""
    f=list(FEET); f[2]=((u,v),-55 if v>.5 else -10); return pose(pelvis=(-.05,1.95),back=5,chest=(2.22,2.02),front=3,arch=.05,neck=16,look=-36,feet=f,tail=(194,188,176,158))
SIT=lambda tail=0,neck=66,look=-12:pose(pelvis=(.55,1.0),back=52,chest=(1.75,2.35),front=38,arch=.12,neck=neck,look=look,feet=[((.98,.12),0),((.86,.12),0),((2.12,.12),0),((1.98,.12),0)],tail=(186,182,176+tail,166+tail*2))
FRIGHT=pose(pelvis=(.2,2.75),back=6,chest=(2.2,2.7),front=-6,arch=.5,neck=40,look=-10,feet=[((.35,.75),-30),((.15,.6),-35),((2.5,.8),-30),((2.3,.62),-40)],tail=(125,112,100,92))
def frames():
    F=[]; add=lambda n,P,k:F.append((n,P,k))
    for i in range(10): add('run',*gallop(i/10))
    for i in range(10): add('walk',*walk(i/10))
    add('ready',READY(),dict(yaw=26)); add('ready',READY(14),dict(yaw=26))
    for i in range(4): add('crouch',CROUCH([0,1,0,-1][i],[0,12,20,8][i]),dict(yaw=22,ears=.1))
    for u,v in((2.7,.55),(2.95,1.05),(3.35,1.0),(3.62,.55),(3.4,.2),(2.95,.14)): add('bat',bat(u,v),dict(yaw=22))
    A,B=READY(),SIT()
    for t in(.35,.7): add('down',lerp_pose(A,B,t),dict(yaw=30))
    for i in range(6): add('sit',SIT([0,10,20,26,18,8][i]),dict(yaw=42))
    add('blink',SIT(),dict(yaw=42,shut=.9)); add('up',SIT(0,78,24),dict(yaw=30)); add('up',SIT(12,80,34),dict(yaw=24))
    add('fright',lerp_pose(A,FRIGHT,.5),dict(yaw=30,ears=.5,puff=.6)); add('fright',FRIGHT,dict(yaw=30,ears=.9,puff=1)); add('fright',lerp_pose(FRIGHT,gallop(.1)[0],.6),dict(yaw=20,ears=.8,puff=.8))
    return F
if __name__=='__main__':
    # which of the frames, as from:to. All of them share one picture area and one light, so that they fit together
    F=frames(); a,b=[int(v) for v in(sys.argv[1] if len(sys.argv)>1 else f'0:{len(F)}').split(':')]
    if len(sys.argv)>2: print(' '.join(f[0] for f in F)); raise SystemExit
    for i in range(a,min(b,len(F))):
        random.seed(5); start(); cat=build(); n,P,k=F[i]; render(n,P,cat,**k); group((4,-13,0)); shoot(f'cat{i:02d}',1.35,pad=1,rim=1.6,box=(Vector((-3.2,-.12,-1.2)),Vector((4.9,5.15,1.2))))
