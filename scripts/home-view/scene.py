# The view from an upstairs window, facing south.
#   python scene.py green|bare|snow sky|noon|pm|am|air|tree scale samples
#   python scene.py green all .7 16 noon   a quick look, with a blue sky and one sun
# Units are meters. x to the right, y away from the window, z up from the foot of the tree.
import bpy, numpy as np, sys, time, math, os
season,what,scale,samples=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]); t0=time.time()
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'work'); rng=np.random.default_rng(3)
W,H,FOCAL,HORIZON=900,440,810.,190.  # css px: the picture, its focal length, and how far down the horizon is
EYE=4.2; TREE=(4.05,27.5)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
S.render.engine='CYCLES'; c=S.cycles; c.device='CPU'; c.samples=samples; c.use_denoising=what in('sky','am','noon','pm','all'); c.use_adaptive_sampling=True; c.adaptive_threshold=.02
c.max_bounces=8; c.diffuse_bounces=4; c.transmission_bounces=6; c.transparent_max_bounces=8; c.caustics_reflective=c.caustics_refractive=False
S.render.threads_mode='FIXED'; S.render.threads=2
S.render.resolution_x=round(W*scale); S.render.resolution_y=round(H*scale); S.render.film_transparent=True
S.view_settings.view_transform='Standard' if what=='all' else 'Raw'; S.display_settings.display_device='sRGB'

def noise2(x,y,seed=0):
    def h(i,j):
        n=np.sin(i*127.1+j*311.7+seed*74.7)*43758.5453; return n-np.floor(n)
    i,j=np.floor(x),np.floor(y); f,g=x-i,y-j; f=f*f*(3-2*f); g=g*g*(3-2*g)
    return (h(i,j)*(1-f)+h(i+1,j)*f)*(1-g)+(h(i,j+1)*(1-f)+h(i+1,j+1)*f)*g
def fbm(x,y,o=5,seed=0): return sum(noise2(x*2**k,y*2**k,seed+k)/2**(k+1) for k in range(o))

# ---- the lie of the land: a meadow that falls away and rises again into wooded hills
def land(x,y):
    r=np.hypot(x,y); m=1.3*(fbm(x/46,y/46,2,1)-.5)*np.clip((y-8)/40,0,1)-2.2*np.exp(-((y-82)/40)**2)
    def rise(a,b): t=np.clip((r-a)/(b-a),0,1); return t*t*(3-2*t)
    hill1=rise(100,360)*(6+3.2*np.sin(x/47+1.1+y/160)*np.clip((y-110)/80,0,1)+11*fbm(x/300+3,y/400,2,5)+9*np.exp(-((x+190)/130)**2)+5*np.exp(-((x-170)/120)**2))
    hill2=rise(480,1250)*(18+52*fbm(x/760+1.3,y/1200,3,9)+26*np.exp(-((x-420)/330)**2))
    return m+hill1+hill2
def mesh(name,v,f,mat,attr=None,smooth=False):
    m=bpy.data.meshes.new(name); m.vertices.add(len(v)); m.vertices.foreach_set('co',np.asarray(v,np.float32).ravel()); f=np.asarray(f,np.int32); k=f.shape[1]
    m.loops.add(f.size); m.loops.foreach_set('vertex_index',f.ravel()); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start',np.arange(0,f.size,k,dtype=np.int32))
    if smooth: m.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
    for key,val in (attr or {}).items(): a=m.attributes.new(key,'FLOAT','POINT'); a.data.foreach_set('value',np.asarray(val,np.float32))
    m.update(calc_edges=True); m.materials.append(mat); return m
def put(m,loc=(0,0,0),rot=0,s=1.,name=None):
    o=bpy.data.objects.new(name or m.name,m); o.location=loc; o.rotation_euler=(0,0,rot); o.scale=(s,s,s); S.collection.objects.link(o); return o

# ---- what things are made of
SNOW=season=='snow'; BARE=season!='green'
def lin(h): return tuple((lambda v:v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in(1,3,5))+(1,)
def ramp(nt,fac,stops):
    r=nt.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
    for i,(p,col) in enumerate(stops):
        q=e[i] if i<len(e) else e.new(p); q.position=p; q.color=lin(col)
    nt.links.new(fac,r.inputs[0]); return r.outputs[0]
def material(name): m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); return m,n,n.nodes.new('ShaderNodeOutputMaterial')
def snowed(n,shader,least=.35,soft=.3):
    if not SNOW: return shader
    g=n.nodes.new('ShaderNodeNewGeometry'); x=n.nodes.new('ShaderNodeSeparateXYZ'); n.links.new(g.outputs['Normal'],x.inputs[0])
    mr=n.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=least; mr.inputs[2].default_value=least+soft; n.links.new(x.outputs[2],mr.inputs[0])
    d=n.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value=(.88,.90,.93,1); mx=n.nodes.new('ShaderNodeMixShader')
    n.links.new(mr.outputs[0],mx.inputs[0]); n.links.new(shader,mx.inputs[1]); n.links.new(d.outputs[0],mx.inputs[2]); return mx.outputs[0]
def leaves(name,stops,through=.42,gloss=.06):
    m,n,o=material(name); a=n.nodes.new('ShaderNodeAttribute'); a.attribute_name='tone'; col=ramp(n,a.outputs['Fac'],stops)
    d=n.nodes.new('ShaderNodeBsdfDiffuse'); t=n.nodes.new('ShaderNodeBsdfTranslucent'); g=n.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.42
    y=n.nodes.new('ShaderNodeMixRGB'); y.blend_type='MULTIPLY'; y.inputs[0].default_value=1; y.inputs[2].default_value=(1.55,1.35,.45,1); n.links.new(col,y.inputs[1]); n.links.new(col,d.inputs[0]); n.links.new(y.outputs[0],t.inputs[0])
    a1=n.nodes.new('ShaderNodeMixShader'); a1.inputs[0].default_value=through; n.links.new(d.outputs[0],a1.inputs[1]); n.links.new(t.outputs[0],a1.inputs[2])
    a2=n.nodes.new('ShaderNodeMixShader'); a2.inputs[0].default_value=gloss; n.links.new(a1.outputs[0],a2.inputs[1]); n.links.new(g.outputs[0],a2.inputs[2]); n.links.new(snowed(n,a2.outputs[0]),o.inputs[0]); return m
def plain(name,stops,size,snow=(.35,.3),coord='Object'):
    m,n,o=material(name); c=n.nodes.new('ShaderNodeNewGeometry'); t=n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=size; t.inputs['Detail'].default_value=8; n.links.new(c.outputs['Position'],t.inputs['Vector'])
    f=n.nodes.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=size*38; f.inputs['Detail'].default_value=4; n.links.new(c.outputs['Position'],f.inputs['Vector']); a=n.nodes.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=.35; n.links.new(f.outputs['Fac'],a.inputs[0]); a2=n.nodes.new('ShaderNodeMath'); a2.operation='MULTIPLY_ADD'; a2.inputs[1].default_value=.65; n.links.new(t.outputs['Fac'],a2.inputs[0]); n.links.new(a.outputs[0],a2.inputs[2]); a.inputs[2].default_value=0
    d=n.nodes.new('ShaderNodeBsdfDiffuse'); n.links.new(ramp(n,a2.outputs[0],stops),d.inputs[0]); n.links.new(snowed(n,d.outputs[0],*snow),o.inputs[0]); return m
bark=plain('bark',[(.3,'#3a322b'),(.7,'#6d6155')],9,(.25,.3))
leaf=leaves('leaf',[(0,'#3b6120'),(.55,'#56832a'),(1,'#7da03a')])
wood=leaves('wood',[(0,'#3a5c2a'),(.6,'#527a35'),(1,'#769446')],.3,.03)
grassm=leaves('grass',[(0,'#5d7636'),(.4,'#7d8f48'),(.75,'#a6a462'),(1,'#cbbd86')] if not BARE else [(0,'#83795a'),(.5,'#9a8f6e'),(1,'#bdb190')],.45,.05)
soil=plain('soil',[(.35,'#5a7238'),(.65,'#7f8f4a')] if not BARE else [(.35,'#7f775c'),(.65,'#9c9273')],.35,(.2,.2))
far=plain('far',[(.3,'#5d7742'),(.5,'#7a8f50'),(.7,'#9aa264')] if not BARE else [(.35,'#6e6552'),(.65,'#877c63')],.022,(.2,.35))
twig=plain('twig',[(.3,'#4c423a'),(.7,'#75685b')],3,(.3,.35))

# ---- the ground, finer where it is near
def sheet(name,x0,x1,y0,y1,nx,ny,mat,fan=0):
    v=np.linspace(0,1,ny)**1.6*(y1-y0)+y0; u=np.linspace(-1,1,nx); Y=np.repeat(v,nx); X=np.tile(u,ny)*(x1*(1 if not fan else 0)+(fan*np.repeat(v,nx)+12 if fan else 0)); Z=land(X,Y)
    i=np.arange(nx*(ny-1)).reshape(ny-1,nx)[:,:-1].ravel(); return mesh(name,np.stack([X,Y,Z],1),np.stack([i,i+1,i+1+nx,i+nx],1),mat,smooth=True)
put(sheet('near',0,0,9,130,260,260,soil,.85)); put(sheet('hills',0,0,128,2600,520,420,far,.85))

# ---- grass: blades near by, thinner tufts farther out
def grass(count,y0,y1,tall,wide,power):
    y=y0+(y1-y0)*rng.uniform(0,1,count)**power; x=rng.uniform(-1,1,count)*(y*.64+3); keep=fbm(x/3.1,y/3.1,3,4)+rng.uniform(-.3,.3,count)>.36; x,y=x[keep],y[keep]; k=len(x); z=land(x,y)-.02
    a=rng.uniform(0,2*np.pi,k); h=tall*rng.uniform(.5,1.3,k)*(.7+.7*fbm(x/5,y/5,2,8)); w=wide*rng.uniform(.7,1.3,k); lx=rng.normal(.16,.32,k)*h; ly=rng.normal(0,.28,k)*h; cx,cy=np.cos(a)*w,np.sin(a)*w
    v=np.stack([np.stack([x-cx,y-cy,z],1),np.stack([x+cx,y+cy,z],1),np.stack([x+cx*.6+lx*.4,y+cy*.6+ly*.4,z+h*.6],1),np.stack([x-cx*.6+lx*.4,y-cy*.6+ly*.4,z+h*.6],1),np.stack([x+lx,y+ly,z+h],1)],1).reshape(-1,3)
    f=np.array([[0,1,2],[0,2,3],[3,2,4]]); tone=np.clip(fbm(x/9,y/9,3,2)*.8+rng.uniform(-.2,.3,k),0,1); return v,(f[None]+np.arange(k)[:,None,None]*5).reshape(-1,3),np.repeat(tone,5)
if SNOW: # a few dry stems stand out of it
    v,f,t=grass(9000,12,46,.34,.006,1.2); put(mesh('stems',v,f,grassm,{'tone':t}))
if not SNOW:
    for i,g in enumerate(((260000,12,34,.30,.0055,1.35),(190000,30,75,.32,.012,1.3),(90000,70,130,.34,.03,1.2))):
        v,f,t=grass(*g); put(mesh(f'grass{i}',v,f,grassm,{'tone':t}))

if not SNOW:
    y=13+30*rng.uniform(0,1,5200)**1.3; x=rng.uniform(-1,1,5200)*(y*.64+2); k=fbm(x/4,y/4,3,41)>.52; x,y=x[k],y[k]; z=land(x,y); h=rng.uniform(.30,.52,len(x)); a=rng.uniform(0,6.28,len(x)); q=.012; dx,dy=np.cos(a)*q,np.sin(a)*q; lean=rng.normal(0,.05,(2,len(x)))
    v=np.stack([np.stack([x-dx*.2,y-dy*.2,z],1),np.stack([x+dx*.2,y+dy*.2,z],1),np.stack([x+lean[0],y+lean[1],z+h],1),np.stack([x+lean[0]-dx,y+lean[1]-dy,z+h],1),np.stack([x+lean[0]+dx,y+lean[1]+dy,z+h],1),np.stack([x+lean[0]*1.3,y+lean[1]*1.3,z+h+(.03 if not BARE else .07)],1)],1).reshape(-1,3)
    f=np.array([[0,1,2],[3,4,5]]); put(mesh('heads',v,(f[None]+np.arange(len(x))[:,None,None]*6).reshape(-1,3),leaves('head',[(0,'#d9cf9a'),(1,'#f1ecd2')] if not BARE else [(0,'#b9a878'),(1,'#d6c9a0')],.3,.02),{'tone':np.repeat(rng.uniform(0,1,len(x)),6)}))

# ---- the trees
def load(n): return np.load(f'{D}/{n}.npz')
m=load('main'); at=(TREE[0],TREE[1],float(land(np.array(TREE[0]),np.array(TREE[1])))-.05)
put(mesh('wood',m['wv'],m['wf'],bark),at,name='main-wood')
if BARE: put(mesh('shoots',m['sv'],m['sf'],twig),at,name='main-shoots')
if SNOW: q,n_,o_=material('snow'); d_=n_.nodes.new('ShaderNodeBsdfDiffuse'); d_.inputs[0].default_value=(.90,.915,.94,1); n_.links.new(d_.outputs[0],o_.inputs[0]); put(mesh('caps',m['cv'],m['cf'],q),at,name='main-caps')
if not BARE: put(mesh('leaves',m['lv'],m['lf'],leaf,{'tone':m['tone']}),at,name='main-leaves')
kinds=[]
for i in range(3):
    q=load(f'far{i}'); parts=[mesh(f'fw{i}',q['wv'],q['wf'],twig)]
    if not BARE: parts.append(mesh(f'fl{i}',q['lv'],q['lf'],wood,{'tone':q['tone']}))
    else: # the haze of twigs a bare wood is, from afar
        v=q['lv'].reshape(-1,5,3); k=v[:,2]-v[:,0]; o=v[:,0]; b=(v[:,1]-v[:,3])*.05; vv=np.stack([o-b,o+b,o+k*1.5],1).reshape(-1,3); parts.append(mesh(f'fl{i}',vv,np.arange(len(vv)).reshape(-1,3),twig))
    kinds.append(parts)
def plant(x,y,s,k=None):
    z=float(land(np.array(float(x)),np.array(float(y))))-.2; k=rng.integers(3) if k is None else k; r=rng.uniform(0,6.28)
    for p in kinds[k]: put(p,(x,y,z),r,s)
for x,y,s,k in ((-25,112,.8,1),(-32,115,.95,2),(-39,111,.75,0),(39,104,.9,2),(48,108,1,0),(57,105,.85,1),(-62,120,1,2),(-71,118,.9,1),(72,116,1.1,2)): plant(x,y,s,k)
n=0
while n<1900: # woods on the hills, with clearings
    y=135+(1050)*rng.uniform()**1.5; x=rng.uniform(-1,1)*(y*.66+20)
    if fbm(np.array(x/110),np.array(y/110),2,12)>(.53 if y<330 else .45): plant(x,y,rng.uniform(.75,1.25)*(1 if y<450 else 1.5)); n+=1

# ---- the mountains behind it all
x=np.linspace(-6200,6200,700)
for i,(d,h,base,sd) in enumerate(((3300,190,30,21),(5600,470,60,33))):
    ridge=base+h*(.25+1.05*(fbm(x/1500+sd,x*0+sd,6,sd)-.32)+.35*np.exp(-((x+1350*(1 if i else -1))/1100)**2)); q=np.stack([np.stack([x,x*0+d-1100,x*0-50],1),np.stack([x,x*0+d,np.maximum(ridge,0)],1)]); j=6
    rows=[q[0]*(1-t)+q[1]*t+np.stack([x*0,x*0+(260*(fbm(x/420,x*0+t*3,4,sd+3)-.5))*np.sin(t*np.pi),x*0],1) for t in np.linspace(0,1,24)]; V=np.concatenate(rows); a=np.arange(700*23).reshape(23,700)[:,:-1].ravel(); put(mesh(f'range{i}',V,np.stack([a,a+1,a+701,a+700],1),far,smooth=True))

# ---- light. White, so that the page can color it. A sky a little brighter overhead, and the sun in three places.
SUNS={'am':(-84,14),'noon':(-98,47),'pm':(64,12)} # degrees from straight ahead, and how high
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
sky=what in('sky','all'); bg.inputs[1].default_value=1. if sky else 0.
if sky:
    tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-.1; mr.inputs[2].default_value=1; mr.inputs[3].default_value=.55; mr.inputs[4].default_value=1.25
    nt.links.new(tc.outputs['Generated'],sx.inputs[0]); nt.links.new(sx.outputs[2],mr.inputs[0]); nt.links.new(mr.outputs[0],bg.inputs[0]) if what=='sky' else setattr(bg.inputs[0],'default_value',lin('#8fb4e6'))
for k,(az,el) in SUNS.items():
    if what==k or (what=='all' and k==(sys.argv[5] if len(sys.argv)>5 else 'noon')):
        l=bpy.data.lights.new(k,'SUN'); l.energy=3.14159 if what!='all' else 5.2; l.angle=math.radians(1.2)
        if what=='all': l.color=(1,.93,.80) if k=='noon' else (1,.62,.32)
        o=bpy.data.objects.new(k,l); a,e=math.radians(az),math.radians(el); v=np.array([math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),math.sin(e)]); import mathutils; o.rotation_euler=mathutils.Vector(v).to_track_quat('Z','Y').to_euler(); S.collection.objects.link(o)
if what in('air','tree'): # how far everything is, or which of it is the tree
    m,n,o=material('d'); e=n.nodes.new('ShaderNodeEmission'); n.links.new(e.outputs[0],o.inputs[0])
    if what=='air': # how much would come through 600 m of haze
        cd=n.nodes.new('ShaderNodeCameraData'); mm=n.nodes.new('ShaderNodeMath'); mm.operation='MULTIPLY'; mm.inputs[1].default_value=-1/600; ex=n.nodes.new('ShaderNodeMath'); ex.operation='EXPONENT'; n.links.new(cd.outputs['View Distance'],mm.inputs[0]); n.links.new(mm.outputs[0],ex.inputs[0]); n.links.new(ex.outputs[0],e.inputs[0])
    else: oi=n.nodes.new('ShaderNodeObjectInfo'); n.links.new(oi.outputs['Object Index'],e.inputs[0])
    for ob in S.objects:
        if ob.name.startswith('main'): ob.pass_index=1
    S.view_layers[0].material_override=m; c.max_bounces=0

cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cam); S.collection.objects.link(o); S.camera=o; o.location=(0,0,EYE); o.rotation_euler=(math.pi/2,0,0)
cam.sensor_width=36; cam.sensor_fit='HORIZONTAL'; cam.lens=36*FOCAL/W; cam.shift_y=(HORIZON-H/2)/W; cam.clip_end=20000
f=S.render.image_settings; out=f'{D}/{season}-{what}'
if what=='all': f.file_format='PNG'; S.render.filepath=out+'.png'
else: f.file_format='OPEN_EXR'; f.color_mode='RGBA'; f.color_depth='16'; S.render.filepath=out+'.exr'
print('built s',round(time.time()-t0,1),'objects',len(S.objects)); t=time.time(); bpy.ops.render.render(write_still=True); print('rendered s',round(time.time()-t,1))
