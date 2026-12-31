"""The cat's body: python cat_body.py <cat.glb> <folder>. Writes cat.bin for the page, and body.npz for cat_coat.py.
Its shape is that of "3d modelling my cat: Fripouille" by guillaume bolis (CC BY 4.0, see README.md). The pose it stands
in, its bones, how they hold the skin, its ears, and which way its hair lies are made here.
In here 1 is 7.1 cm, x goes forward, y up, and z to its right."""
import bpy,sys,os,json,struct,heapq,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
from scipy.sparse import csr_matrix,identity
from scipy.optimize import nnls
SRC,OUT=sys.argv[-2:]; SC=.71; FLOOR=-.152

# --- The bones: where they begin and end when it stands still.
TRUNK=[('pelvis',(-1.85,3.18),(-1.15,3.28)),('loin1',(-1.15,3.28),(-.45,3.3)),('loin2',(-.45,3.3),(.25,3.27)),('back1',(.25,3.27),(.95,3.24)),('back2',(.95,3.24),(1.6,3.24)),('chest',(1.6,3.24),(2.3,3.28)),('neck1',(2.3,3.28),(2.72,3.5)),('neck2',(2.72,3.5),(3.08,3.8)),('head',(3.08,3.8),(4.1,3.68))]
TAIL=[(-1.95,3.12),(-2.3,2.95),(-2.64,2.79),(-2.95,2.64),(-3.24,2.43),(-3.5,2.18),(-3.77,1.94),(-4.04,1.7),(-4.36,1.47),(-4.93,1.14)]
HIND=[('thigh','pelvis'),('shin','thigh'),('foot','shin'),('toes','foot')],[(-1.42,2.95,.5),(-.88,1.78,.56),(-2.08,1.06,.38),(-1.98,.14,.34),(-1.42,-.03,.34)] # hip, knee, hock, ball, toe
FORE=[('blade','chest'),('arm','blade'),('forearm','arm'),('hand','forearm'),('fingers','hand')],[(1.9,3.4,.34),(2.55,2.62,.52),(1.92,1.82,.5),(2.06,.6,.4),(2.2,.12,.37),(2.56,-.03,.37)] # top of the blade, shoulder, elbow, wrist, ball, toe
B=[]
add=lambda n,p,a,b: B.append(dict(name=n,parent=p,a=np.array(a,float),b=np.array(b,float)))
for i,(n,a,b) in enumerate(TRUNK): add(n,TRUNK[i-1][0] if i else None,(*a,0),(*b,0))
for s,q in(('R',1),('L',-1)): add('ear'+s,'head',(3.28,4.2,.44*q),(3.51,4.66,.67*q))
for i in range(9): add(f'tail{i}',f'tail{i-1}' if i else 'pelvis',(*TAIL[i],0),(*TAIL[i+1],0))
for parts,joints in(HIND,FORE):
    for s,q in(('R',1),('L',-1)):
        for (n,p),a,b in zip(parts,joints,joints[1:]): add(n+s,p if p in('pelvis','chest') else p+s,(a[0],a[1],a[2]*q),(b[0],b[1],b[2]*q))
names=[b['name'] for b in B]; ix=lambda *q:[names.index(k) for k in q]

# --- The shape. In the file it stands on its head and looks aside, so it is turned until its left and its right are alike.
class Glb:
    def __init__(s,p): b=open(p,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; s.J=json.loads(b[20:20+n]); s.B=b[28+n:]
    def read(s,i):
        a=s.J['accessors'][i]; v=s.J['bufferViews'][a['bufferView']]; t={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); w=np.dtype(t).itemsize*c; st=v.get('byteStride') or w
        return np.stack([np.frombuffer(s.B,t,c,o+k*st) for k in range(a['count'])]) if st!=w else np.frombuffer(s.B,t,a['count']*c,o).reshape(-1,c)
g=Glb(SRC); part=lambda k:g.J['meshes'][g.J['nodes'][k]['mesh']]['primitives'][0]
skin=part(9); P=-g.read(skin['attributes']['POSITION']).astype(float)/100; UV=g.read(skin['attributes']['TEXCOORD_0']).astype(float); T=g.read(skin['indices']).ravel().astype(int).reshape(-1,3)
turn=lambda a:np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]); best=(9,)
for a in np.radians(np.arange(15,35,.5)):
    X=P@turn(a).T
    for z0 in np.arange(np.median(X[:,2])-.3,np.median(X[:,2])+.3,.02):
        M=X.copy(); M[:,2]=2*z0-M[:,2]; e=np.minimum(cKDTree(X).query(M[::5])[0],.2).mean()
        if e<best[0]: best=(e,a,z0)
P=P@turn(best[1]).T; P[:,2]-=best[2]
_,first,inv=np.unique(np.round(P*2000).astype(int),axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); V=P[first]; F=inv[T]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]; n=len(V) # what the seams of its picture cut apart is one again

# --- How the bones hold the skin: as warmth goes from a bone into the body, which Blender can work out.
bpy.ops.wm.read_factory_settings(use_empty=True); up=lambda p:(p[0],-p[2],p[1])
me=bpy.data.meshes.new('cat'); me.from_pydata([up(p) for p in V],[],F.tolist()); me.update(); o=bpy.data.objects.new('cat',me); A=bpy.data.armatures.new('bones'); a=bpy.data.objects.new('bones',A)
for k in(o,a): bpy.context.scene.collection.objects.link(k)
bpy.context.view_layer.objects.active=a; bpy.ops.object.mode_set(mode='EDIT')
for b in B: e=A.edit_bones.new(b['name']); e.head=up(b['a']); e.tail=up(b['b'])
for b in B:
    if b['parent']: A.edit_bones[b['name']].parent=A.edit_bones[b['parent']]
bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active=a; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
W=np.zeros((n,len(B)))
for v in me.vertices:
    for k in v.groups:
        q=o.vertex_groups[k.group].name
        if q in names: W[v.index,names.index(q)]=k.weight

# --- Its ears are larger and wider than those of the model, its cheeks and its neck are fuller, and its tail gets thinner
# towards the tip.
ramp=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); lo=lambda x,a,b:np.clip((x-a)/(b-a),0,1)
for s in(1,-1):
    m=(V[:,2]*s>.2)&(V[:,0]>2.9)&(V[:,1]>4.1); t=lo(V[m,1],4.14,4.34)*lo(V[m,2]*s,.22,.32); t=(t*t*(3-2*t))[:,None]; c=np.array([3.28,4.16,.46*s]); V[m]+=(V[m]-c)*np.array([.24,.3,.24])*t
x,y,z=V.T.copy(); V[:,2]+=np.sign(z)*.055*ramp(np.abs(z),.28,.62)*ramp(x,2.75,3.1)*(1-ramp(x,3.7,3.95))*ramp(y,3.2,3.5)*(1-ramp(y,4.1,4.3))
c=np.stack([x*0,3.28+.9*(x-2.3)-y,-z],1); full=.075*ramp(x,1.9,2.4)*(1-ramp(x,2.9,3.25))*ramp(y,2.3,2.8); V-=c/np.maximum(np.linalg.norm(c,axis=1,keepdims=True),1e-6)*full[:,None]
C=np.array([(*q,0) for q in TAIL]); onTail=W[:,ix(*[f'tail{i}' for i in range(9)])].sum(1)/W.sum(1); along=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]
for i in np.where(onTail>.3)[0]:
    best=(9e9,)
    for k in range(9):
        ab=C[k+1]-C[k]; u=np.clip((V[i]-C[k])@ab/(ab@ab),0,1); q=C[k]+u*ab; e=np.linalg.norm(V[i]-q)
        if e<best[0]: best=(e,q,(along[k]+u*np.linalg.norm(ab))/along[-1])
    V[i]=best[1]+(V[i]-best[1])*(1-.42*lo(best[2],.15,1)**1.2*min(onTail[i]*1.2,1))
# Its skull is lower than that of the model, its ears are longer and wider at their base, its nose and its mouth are further down, and it has more of a chin.
x,y,z=V.T.copy(); before=ramp(x,3.35,3.8); chin=ramp(3.29-y,0,.17); V[:,2]*=1+.4*chin*ramp(x,3.55,3.85); V[:,1]-=.1*ramp(y,3.95,4.4)*ramp(x,2.9,3.2)+before*(.07*ramp(3.78-y,0,.25)+.08*chin); V[:,0]+=.06*chin*ramp(x,3.5,3.9)
V[:,1]+=ramp(x,2.9,3.1)*(.07*ramp(y,4.45,4.85)*ramp(np.abs(z),.3,.45)-.2*ramp(np.abs(z),.48,.74)*ramp(y,3.72,4.12)*(1-ramp(y,4.3,4.8))) # they begin lower on the outside
# In the file its eyes are balls in deep holes. Here the skin goes on over them, a little rounded, and the page draws them on that.
EYE=dict(at=(3.7146, 3.79, 0.203),aside=np.radians(22),up=np.radians(11),tilt=np.radians(15),half=.117) # as in cat-draw.js. half: from one corner to the other
def onEye(X,s): # along its corners (the outer one is 1), across them, and how far in front of it
    a,b=EYE['aside'],EYE['up']; ahead=np.array([np.cos(b)*np.cos(a),np.sin(b),s*np.cos(b)*np.sin(a)]); out=np.array([-np.sin(a),0,s*np.cos(a)]); up_=np.array([0,1,0])-ahead*ahead[1]; up_/=np.linalg.norm(up_); d=X-np.array(EYE['at'])*np.array([1,1,s]); p,q=d@out,d@up_; c,z_=np.cos(EYE['tilt']),np.sin(EYE['tilt'])
    return (p*c+q*z_)/EYE['half'],(q*c-p*z_)/EYE['half'],d@ahead,ahead
for s in(1,-1):
    u,v,deep,ahead=onEye(V,s); far=np.hypot(u+.05,(v-.15)*1.2); close=(np.linalg.norm(V-np.array(EYE['at'])*np.array([1,1,s]),axis=1)<.5)&(V[:,0]>3.4); ring=close&(far>1.5)&(far<2.9); hole=close&(far<=1.5)
    goal=RBFInterpolator(np.c_[u,v][ring],deep[ring],kernel='thin_plate_spline',smoothing=.02)(np.c_[u,v][hole])+.026*np.clip(1-(far[hole]/1.25)**2,0,1); V[hole]+=ahead*(goal-deep[hole])[:,None]; print('eye',s,'filled',hole.sum(),'points, up to',np.abs(goal-deep[hole]).max().round(3))

E=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1),axis=0); A2=np.r_[E,E[:,::-1]]; many=np.bincount(A2[:,0],minlength=n)[:,None]
near=[[] for _ in range(n)]
for i,j in E: l=np.linalg.norm(V[i]-V[j]); near[i].append((j,l)); near[j].append((i,l))
def smooth(X,k,much,where=1): # what is next to each other gets alike
    for _ in range(k): S=np.zeros_like(X); np.add.at(S,A2[:,0],X[A2[:,1]]); X=X+(S/many-X)*much*where
    return X
for s in(1,-1): u,v,_,_=onEye(V,s); V=smooth(V,5,.5,((1-ramp(np.hypot(u,(v-.15)*1.2),1.2,2.6))*(V[:,0]>3.4)*(V[:,2]*s>.06))[:,None]) # the skin around her eyes, without folds
f=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V); [np.add.at(N,F[:,k],f) for k in range(3)]; N/=np.linalg.norm(N,axis=1,keepdims=True)

# --- The head, the feet and the ears stay firm. The chest and the belly are the trunk's: a leg only moves the skin that
# lies over it, on the outside, and the rest goes to the part of the trunk above it.
x,y,z=V.T; az=np.abs(z); W/=W.sum(1,keepdims=True); W=smooth(W,10,.5,lo(y,1.2,2.0)[:,None]*(1-lo(x,2.5,3.0))[:,None])
firm=lo(x,3.05,3.4)*lo(y,3.15,3.4); ear=lo(y,4.24,4.36)*lo(az,.27,.37)*(x>2.9); K=np.zeros_like(W); K[:,names.index('head')]=1-ear; K[:,names.index('earR')]=ear*(z>0); K[:,names.index('earL')]=ear*(z<=0); W=W*(1-firm[:,None])+K*firm[:,None]
mid=np.exp(-((x[:,None]-np.array([-1.5,-.8,-.1,.6,1.27,2.0]))/.42)**2); mid/=mid.sum(1,keepdims=True); trunk=ix('pelvis','loin1','loin2','back1','back2','chest')
for s in 'RL':
    fore=np.maximum(1-ramp(y,1.42,1.62),ramp(az,.4,.7)*ramp(x,1.15,1.6)*(1-ramp(x,2.5,2.9)))*ramp(x,.9,1.4)
    blade=ramp(az,.34,.66)*(1-.8*ramp(x,2.6,2.95))*ramp(y,1.9,2.3)*ramp(x,1.1,1.6)
    thigh=np.maximum(1-ramp(y,1.35,1.62),ramp(az,.3,.62)*(1-ramp(x,-.62,-.2)))
    for ids,k in((ix('arm'+s,'forearm'+s,'hand'+s,'fingers'+s),fore),(ix('blade'+s),blade),(ix('thigh'+s),thigh)):
        gone=(W[:,ids]*(1-k[:,None])).sum(1); W[:,ids]*=k[:,None]; W[:,trunk]+=mid*gone[:,None]
W=smooth(W,5,.5,lo(y,1.2,1.8)[:,None]*(1-lo(x,2.55,2.95))[:,None]); W/=W.sum(1,keepdims=True)

# --- Skin glides over a joint, and doesn't follow a bone on its own. So it is seen in many poses what it would do if it
# stayed as smooth as it is at rest, and the parts that four bones have in each point are chosen to come closest to that.
l=np.linalg.norm(V[A2[:,0]]-V[A2[:,1]],axis=1); k=1/np.maximum(l,.03); k/=np.bincount(A2[:,0],k,n)[A2[:,0]]; Near=csr_matrix((k,(A2[:,0],A2[:,1])),(n,n)); Half=identity(n)*.5+Near*.5
ref=np.zeros(n,int); far=np.zeros(n)
for (i,j),q in zip(A2,l):
    if q>far[i]: far[i]=q; ref[i]=j
def ways(X): # how the skin is turned in each point
    f=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]); m=np.zeros_like(X); [np.add.at(m,F[:,k],f) for k in range(3)]; m/=np.maximum(np.linalg.norm(m,axis=1,keepdims=True),1e-9); t=X[ref]-X; t-=m*(t*m).sum(1,keepdims=True); t/=np.maximum(np.linalg.norm(t,axis=1,keepdims=True),1e-9); return np.stack([t,m,np.cross(t,m)],2)
def even(X):
    for _ in range(20): X=Half@X
    return X
S=even(V); own=np.einsum('vji,vj->vi',ways(S),V-S); rng=np.random.default_rng(5); u,g_=rng.uniform,rng.normal; one=np.c_[V,np.ones(n)]
def rot(lift,turn,tilt):
    (ca,cb,cc),(sa,sb,sc)=np.cos(np.radians([lift,turn,tilt])),np.sin(np.radians([lift,turn,tilt])); return np.array([[cb,0,-sb],[0,1,0],[sb,0,cb]])@np.array([[ca,-sa,0],[sa,ca,0],[0,0,1]])@np.array([[1,0,0],[0,cc,sc],[0,-sc,cc]])
def pose(): # any pose, as far as its joints go when it moves (cat-body.js)
    r={k:(0,0,0) for k in names}; bend,side=u(-20,5),u(-9,9); up_,way=u(-26,22),u(-18,18); glides={}
    for k,m in zip(trunkNames[1:],(1,1.1,.65,.35,.2)): r[k]=(bend*m,side*m,0)
    r['neck1']=r['neck2']=(up_,way,u(-8,8)); r['head']=(u(-80,40),u(-40,40),u(-25,25)); r['tail0']=(u(-90,28),u(-20,20),0); curl,wag=u(-16,12),u(-26,26)
    for k in range(1,9): r[f'tail{k}']=(curl+u(-6,6),wag*u(.4,1.2),0)
    for s,q in(('R',1),('L',-1)):
        back=u(0,44) if rng.random()<.2 else 0; r['ear'+s]=(back,q*back*.9,0); glides['blade'+s]=np.array([u(-.17,.2),u(0,.34),0])
        a,f=g_(10,24),g_(-28,24); r['thigh'+s]=(a,-q*u(-1,10),-q*u(-2,20)); r['shin'+s]=(f,q*u(-2,20),q*u(0,13)); r['foot'+s]=(-f+u(-14,14),q*u(-8,11),-q*u(-8,18)); r['toes'+s]=(u(-100,40),0,0)
        a,f=np.clip(g_(14,16),-30,32),g_(-38,34); r['blade'+s]=(a,-q*u(-10,24),-q*u(-10,32)); r['arm'+s]=(f,q*u(-20,46),q*u(-15,15)); r['forearm'+s]=(-f+u(-16,16),q*u(-25,20),q*u(-20,25)); r['hand'+s]=(u(-110,8) if rng.random()<.4 else u(-12,5),0,0); r['fingers'+s]=(u(-90,40),0,0)
    M=np.zeros((len(B),3,4))
    for k,b in enumerate(B):
        R=rot(*r[b['name']]); o=b['a']
        if b['parent']: q=M[names.index(b['parent'])]; o=q[:,:3]@(o+glides.get(b['name'],0))+q[:,3]; R=q[:,:3]@R
        M[k]=np.c_[R,o-R@b['a']]
    return M
trunkNames=['pelvis','loin1','loin2','back1','back2','chest']; poses=np.stack([pose() for _ in range(160)]); TX=np.einsum('pbij,vj->vpib',poses,one)
def goal(p): S=even(np.einsum('vb,vib->vi',W,TX[:,p])); return S+np.einsum('vij,vj->vi',ways(S),own)
Y=np.stack([goal(p) for p in range(len(poses))]); AA=np.einsum('vpib,vpic->vbc',TX,TX)+3600; AY=np.einsum('vpib,pvi->vb',TX,Y)+3600; off=lambda W:np.linalg.norm(np.einsum('vb,vpib->vpi',W,TX)-Y.transpose(1,0,2),axis=2).mean()*71
print('the skin is off by',off(W).round(2),'mm')
for much,like in((.12,W),(.18,None)): # then once more, also to be like what is next to it
    if like is None: like=.5*W+.5*(Near@W)
    new=np.zeros_like(W); much=much*much*len(poses)
    for v in range(n):
        def parts(keep): C=np.linalg.cholesky(AA[v][np.ix_(keep,keep)]+much*np.eye(len(keep))); return nnls(C.T,np.linalg.solve(C,AY[v][keep]+much*like[v][keep]),maxiter=600)[0]
        keep=np.argsort(-parts(np.arange(len(B))))[:4]; k=parts(keep); new[v,keep]=k/k.sum()
    W=new
print('and after that by',off(W).round(2),'mm')
top=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,top,1); w4/=w4.sum(1,keepdims=True)

# --- Which way the hair lies: away from the nose, along the skin.
D=np.full(n,1e9); q=[]
for i in np.argsort(np.linalg.norm(V-np.array([4.16,3.66,0]),axis=1))[:6]: D[i]=0; heapq.heappush(q,(0,int(i)))
while q:
    c,i=heapq.heappop(q)
    if c>D[i]: continue
    for j,l in near[i]:
        if c+l<D[j]: D[j]=c+l; heapq.heappush(q,(c+l,j))
a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]]; u=np.cross(b-a,c-a); ar=np.linalg.norm(u,axis=1,keepdims=True); u=u/np.maximum(ar,1e-12); G=np.zeros_like(V); h=D[F[:,0:1]]*np.cross(u,c-b)+D[F[:,1:2]]*np.cross(u,a-c)+D[F[:,2:3]]*np.cross(u,b-a); [np.add.at(G,F[:,k],h) for k in range(3)]
for _ in range(12): G/=np.maximum(np.linalg.norm(G,axis=1,keepdims=True),1e-9); G=smooth(G,1,.6); G-=N*(G*N).sum(1,keepdims=True)
G/=np.maximum(np.linalg.norm(G,axis=1,keepdims=True),1e-9)
# How long it is: 1 is 10 mm. Longer on its belly, behind its cheeks and on its tail, short on its face, its ears and its feet.
face=lo(x,2.95,3.55)*lo(y+.45*lo(x,3.2,3.6),3.0,3.3); L=.78+.25*(1-lo(y,1.6,2.6))*lo(y,1.2,1.5); L*=1-.5*(1-lo(y,.7,1.7)); L=np.where(y<.25,L*.8,L); L=L*(1-face)+face*(.42-.26*lo(x,3.8,4.05)); L+=.3*np.exp(-((x-2.6)/.42)**2-((y-2.95)/.5)**2); L*=1-.72*ear; onTail=W[:,ix(*[f'tail{i}' for i in range(9)])].sum(1); L=L*(1-onTail)+onTail*.95
eye=np.minimum(*[np.where(V[:,2]*s>0,np.hypot(*(np.array([[1],[1.25]])*(np.array(onEye(V,s)[:2])-np.array([[0],[.2]])))),9)+9*(V[:,0]<3.4) for s in(1,-1)]); L*=lo(eye,1.0,2.4)*lo(np.linalg.norm(V-np.array([4.16,3.66,0]),axis=1),.05,.16); L=smooth(L[:,None],2,.5)[:,0]

# --- How much of the light around it reaches the skin. A leg is not always in the way, so it counts for less.
isLeg=W[F][:,:,[k for k,q in enumerate(names) if q[:-1] in('thigh','shin','foot','toes','arm','forearm','hand','fingers')]].sum(2).mean(1); tree=BVHTree.FromPolygons([tuple(v) for v in V],F.tolist()); m=120; k=np.arange(m)+.5; ph=np.pi*(1+5**.5)*k; r=np.sqrt(k/m); S=np.c_[r*np.cos(ph),r*np.sin(ph),np.sqrt(1-k/m)]; AO=np.zeros(n)
for i in range(n):
    e=np.array([1,0,0]) if abs(N[i][0])<.8 else np.array([0,1,0]); tx=np.cross(e,N[i]); tx/=np.linalg.norm(tx); ty=np.cross(N[i],tx); o=Vector(V[i]+N[i]*.03)
    for v in S@np.stack([tx,ty,N[i]]): hit=tree.ray_cast(o,Vector(v),1.6); AO[i]+=0 if hit[0] is None else (1-hit[3]/1.6)*(1-.65*isLeg[hit[2]])
AO=smooth(1-AO[:,None]/m,2,.5)[:,0]
np.savez(f'{OUT}/body.npz',V=V,N=N,G=G,inv=inv,UV=UV,T=T)

# --- The file: how long its head is, its head, then 28 bytes for each point, and the triangles.
M=len(P); rec=np.zeros(M,dtype=[('p','<i2',4),('n','i1',4),('uv','<u2',2),('j','u1',4),('w','u1',4),('g','i1',4)]); reach=4.0; place=lambda p:p*SC-np.array([0,FLOOR*SC,0])
rec['p'][:,:3]=np.round(place(V)[inv]/reach*32767); rec['n'][:,:3]=np.round(N[inv]*127); rec['n'][:,3]=np.round(AO[inv]*127); rec['uv']=np.round(np.clip(UV,0,1)*65535); rec['j']=top[inv]; w=np.round(w4[inv]*255).astype(int); w[:,0]+=255-w.sum(1); rec['w']=w; rec['g'][:,:3]=np.round(G[inv]*127); rec['g'][:,3]=np.round(np.clip(L[inv]/1.2,0,1)*127)
head=json.dumps(dict(points=M,triangles=len(T),reach=reach,bones=[dict(n=b['name'],p=names.index(b['parent']) if b['parent'] else -1,a=np.round(place(b['a']),4).tolist(),b=np.round(place(b['b']),4).tolist()) for b in B]),separators=(',',':')).encode(); head+=b' '*(-len(head)%4)
open(f'{OUT}/cat.bin','wb').write(np.uint32(len(head)).tobytes()+head+rec.tobytes()+T.astype('<u2').tobytes()); print(M,'points',len(T),'triangles',os.path.getsize(f'{OUT}/cat.bin'),'bytes')
