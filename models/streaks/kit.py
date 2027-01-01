import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix
OUT=os.environ.get("OUT","/tmp/out"); PX=int(os.environ.get("PX","420")); SPP=int(os.environ.get("SPP","40"))
# "20,140": instead of its front view, the thing as it lies on the floor, turned by so many degrees (clockwise, as on the page)
LIE=[float(a) for a in os.environ.get("LIE","").split(",") if a]
FLIP=bool(os.environ.get("FLIP")); LIGHT=float(os.environ.get("LIGHT","1")) # the other shoe of a pair, and how much light there is
TILT=.55 # how much the floor of the page is foreshortened, see floor.js
QUICK=bool(os.environ.get("QUICK")) # only the thing itself, without its shadow, for what is seen for a moment
def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'
    s.cycles.samples=SPP; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'
    s.render.film_transparent=True; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Punchy'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True
    w.node_tree.nodes['Background'].inputs[0].default_value=(.98,.985,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
def srgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
def mat(name,color,rough=.5,metal=0,coat=0,sheen=0,bump=None,noise=None,emit=None,alpha=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=srgb(color); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08; b.inputs['Sheen Weight'].default_value=sheen
    co=n.nodes.new('ShaderNodeTexCoord')
    if noise: # (scale, second color)
        t=n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=noise[0]; t.inputs['Detail'].default_value=6
        r=n.nodes.new('ShaderNodeMix'); r.data_type='RGBA'; r.inputs[6].default_value=srgb(color); r.inputs[7].default_value=srgb(noise[1])
        n.links.new(co.outputs['Object'],t.inputs['Vector']); n.links.new(t.outputs['Fac'],r.inputs[0]); n.links.new(r.outputs[2],b.inputs['Base Color'])
    if bump: # (scale, strength[, 'weave'])
        kind=bump[2] if len(bump)>2 else 'noise'
        if kind=='weave':
            u=n.nodes.new('ShaderNodeTexChecker'); u.inputs['Scale'].default_value=bump[0]; o=u.outputs['Fac']
        elif kind=='cell':
            u=n.nodes.new('ShaderNodeTexVoronoi'); u.inputs['Scale'].default_value=bump[0]; o=u.outputs['Distance']
        else:
            u=n.nodes.new('ShaderNodeTexNoise'); u.inputs['Scale'].default_value=bump[0]; u.inputs['Detail'].default_value=8; o=u.outputs['Fac']
        p=n.nodes.new('ShaderNodeBump'); p.inputs['Strength'].default_value=bump[1]; p.inputs['Distance'].default_value=.02
        n.links.new(co.outputs['Object'],u.inputs['Vector']); n.links.new(o,p.inputs['Height']); n.links.new(p.outputs[0],b.inputs['Normal'])
    if emit: b.inputs['Emission Color'].default_value=srgb(color); b.inputs['Emission Strength'].default_value=emit
    if alpha is not None: b.inputs['Alpha'].default_value=alpha
    return m
def add(o,m=None,smooth=True):
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if smooth and o.type=='MESH':
        for p in o.data.polygons: p.use_smooth=True
    return o
def mesh(name,v,f,m=None,smooth=True):
    d=bpy.data.meshes.new(name); d.from_pydata(v,[],f); d.validate(); o=bpy.data.objects.new(name,d); bpy.context.collection.objects.link(o)
    b=bmesh.new(); b.from_mesh(d); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(d); b.free()
    return add(o,m,smooth)
def outline(w,h,r,n=10):
    r=min(r,w/2-1e-5,h/2-1e-5); p=[]
    for cx,cy,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1): t=math.radians(a+90*i/n); p.append((cx+r*math.cos(t),cy+r*math.sin(t)))
    return p
def slab(name,w,h,d,r,m,at=(0,0,0),bevel=.01,seg=4,rot=(0,0,0),n=12):
    """rounded rectangle in xy, d deep in z, soft edges"""
    pts=outline(w,h,r,n); k=len(pts); v=[(x,y,-d/2) for x,y in pts]+[(x,y,d/2) for x,y in pts]
    f=[tuple(range(k-1,-1,-1)),tuple(range(k,2*k))]+[(i,(i+1)%k,k+(i+1)%k,k+i) for i in range(k)]
    o=mesh(name,v,f,m); o.location=at; o.rotation_euler=rot
    b=o.modifiers.new('b','BEVEL'); b.width=min(bevel,d*.49); b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(50)
    o.modifiers.new('w','WEIGHTED_NORMAL'); return o
def flat(name,pts,d,m,at=(0,0,0),rot=(0,0,0),bevel=.004):
    """any outline, d deep"""
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=d/2; c.bevel_depth=bevel; c.bevel_resolution=3
    for loop in (pts if isinstance(pts[0][0],(tuple,list)) else [pts]):
        s=c.splines.new('POLY'); s.points.add(len(loop)-1); s.use_cyclic_u=True
        for q,(x,y) in zip(s.points,loop): q.co=(x,y,0,1)
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); o.location=at; o.rotation_euler=rot; c.materials.append(m); return o
def tube(name,pts,r,m,closed=False,smooth=True,res=8,radii=None,flatten=None):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=res; c.use_fill_caps=True; c.resolution_u=10
    s=c.splines.new('NURBS' if smooth else 'POLY'); s.points.add(len(pts)-1); s.use_cyclic_u=closed
    for i,(q,p) in enumerate(zip(s.points,pts)): q.co=(*p,1); q.radius=radii[i] if radii else 1
    if smooth: s.order_u=min(4,len(pts)); s.use_endpoint_u=not closed
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def ribbon(name,pts,w,t,m,closed=False,up=None,smooth=True):
    """a strap: rounded flat section w x t swept along pts"""
    s=bpy.data.curves.new(name+'_s','CURVE'); s.dimensions='2D'; q=s.splines.new('POLY'); o2=outline(t,w,t*.48,4); q.points.add(len(o2)-1); q.use_cyclic_u=True
    for a,(x,y) in zip(q.points,o2): a.co=(x,y,0,1)
    so=bpy.data.objects.new(name+'_s',s); bpy.context.collection.objects.link(so); so.hide_render=True
    o=tube(name,pts,0,m,closed,smooth); o.data.bevel_mode='OBJECT'; o.data.bevel_object=so; o.data.use_fill_caps=True
    if up: o.data.twist_mode='Z_UP'
    return o
def lathe(name,prof,m,n=96,at=(0,0,0),rot=(0,0,0)):
    v=[];f=[];k=len(prof)
    for i in range(n):
        a=2*math.pi*i/n
        for r,z in prof: v.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(n):
        j=(i+1)%n
        for q in range(k-1): f.append((i*k+q,j*k+q,j*k+q+1,i*k+q+1))
    o=mesh(name,v,f,m); o.location=at; o.rotation_euler=rot; return o
def text(s,size,m,at,rot=(0,0,0),font=None,d=.001,space=1):
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.size=size; c.extrude=d; c.align_x='CENTER'; c.align_y='CENTER'; c.space_character=space
    if font: c.font=bpy.data.fonts.load(font)
    o=bpy.data.objects.new('t',c); bpy.context.collection.objects.link(o); o.location=at; o.rotation_euler=rot; c.materials.append(m); return o
def subsurf(o,l=2): x=o.modifiers.new('s','SUBSURF'); x.levels=l; x.render_levels=l; return o
def group(rot,scale=1,at=(0,0,0)):
    """turn everything made so far"""
    e=bpy.data.objects.new('root',None); bpy.context.collection.objects.link(e)
    for o in list(bpy.context.scene.objects):
        if o!=e and o.parent is None and o.type not in('LIGHT','CAMERA'): o.parent=e
    e.rotation_euler=[math.radians(a) for a in rot]; e.scale=(scale,)*3; e.location=at; return e
def bounds():
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); lo=Vector((1e9,)*3); hi=-lo
    for o in bpy.context.scene.objects:
        if o.type in('MESH','CURVE','FONT') and not o.hide_render:
            e=o.evaluated_get(dg); me=e.to_mesh()
            for v in me.vertices:
                p=o.matrix_world@v.co
                for i in range(3): lo[i]=min(lo[i],p[i]); hi[i]=max(hi[i],p[i])
            e.to_mesh_clear()
    return lo,hi
def shoot(name,key=1,pad=1.03,rim=1):
    """seen from +z; key light above left, a warm rim from behind"""
    if LIE: return lie(name,key,rim)
    if os.environ.get("FLAT"): return flatly(name)
    lo,hi=bounds(); c=(lo+hi)/2; w,h=(hi.x-lo.x)*pad,(hi.y-lo.y)*pad; R=max(w,h)
    s=bpy.context.scene; cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); s.camera=co
    cam.type='ORTHO'; cam.ortho_scale=R; co.location=(c.x,c.y,hi.z+R*3); cam.clip_end=R*20
    s.render.resolution_x=max(8,round(PX*w/R)); s.render.resolution_y=max(8,round(PX*h/R))
    def area(p,size,power,col):
        l=bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size=size[0]*R; l.size_y=size[1]*R; l.energy=power*R*R*key; l.color=col
        o=bpy.data.objects.new('l',l); bpy.context.collection.objects.link(o); o.location=c+Vector(p)*R; o.rotation_euler=(c-o.location).to_track_quat('-Z','Y').to_euler()
    area((-.9,1.3,1.5),(1.3,.9),42,(1,.975,.94)); area((1.5,.1,.7),(.35,1.6),16*rim,(1,.95,.89)); area((-1.6,-.5,.5),(.3,1.4),7*rim,(.95,.96,1)); area((.2,1.5,-.7),(1.5,.4),18*rim,(1,.92,.83))
    s.render.filepath=f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True); print("DONE",name,s.render.resolution_x,s.render.resolution_y,"size",round(w,3),round(h,3))

def flatly(name,wide=4):
    """its colors without light, and how far each place stands out, both seen from right in front: so many units wide, with 0 in the middle"""
    bpy.data.objects['root'].rotation_euler=(0,0,0); s=bpy.context.scene; cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); s.camera=co; cam.type='ORTHO'; cam.ortho_scale=wide; co.location=(0,0,9)
    s.render.resolution_x=s.render.resolution_y=PX; s.view_settings.view_transform='Standard'; s.view_settings.look='None'; s.world.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); s.world.node_tree.nodes['Background'].inputs[1].default_value=1
    s.render.filepath=f"{OUT}/{name}_flat.png"; bpy.ops.render.render(write_still=True)
    m=bpy.data.materials.new('high'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); g=n.nodes.new('ShaderNodeNewGeometry'); x=n.nodes.new('ShaderNodeSeparateXYZ'); r=n.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=-.6; r.inputs[2].default_value=.7; e=n.nodes.new('ShaderNodeEmission'); o=n.nodes.new('ShaderNodeOutputMaterial')
    n.links.new(g.outputs['Position'],x.inputs[0]); n.links.new(x.outputs[2],r.inputs[0]); n.links.new(r.outputs[0],e.inputs[0]); n.links.new(e.outputs[0],o.inputs[0]); bpy.context.view_layer.material_override=m; s.view_settings.view_transform='Raw'; s.cycles.use_denoising=False; s.cycles.samples=8; s.render.image_settings.color_depth='16'
    s.render.filepath=f"{OUT}/{name}_high.png"; bpy.ops.render.render(write_still=True); print("DONE flat",name)
def points():
    """every corner of what there is"""
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); all_=[]
    for o in bpy.context.scene.objects:
        if o.type in('MESH','CURVE','FONT') and not o.hide_render:
            e=o.evaluated_get(dg); me=e.to_mesh(); all_+=[tuple(o.matrix_world@v.co) for v in me.vertices]; e.to_mesh_clear()
    return all_
def rests(p,most=40):
    """how it has to be turned so that it lies firmly on its back: the side of its hull that is under its middle"""
    import numpy as np
    from scipy.spatial import ConvexHull
    p=np.array(p); h=ConvexHull(p); mid=(p.min(0)+p.max(0))/2; best=None
    for n in {tuple(np.round(e[:3],3)) for e in h.equations}:
        n=np.array(n)/np.linalg.norm(n)
        if -n[2]<math.cos(math.radians(most)): continue
        d=(p@n).max(); on=p[(p@n)>d-.012]; u=np.cross(n,[0,1,0]); u/=np.linalg.norm(u); w=np.cross(n,u); q=np.c_[on@u,on@w]; m=np.array([mid@u,mid@w])
        if len(q)<3: continue
        try: inside=(ConvexHull(q).equations@np.r_[m,1]).max()
        except Exception: continue
        if inside<.03 and (best is None or -n[2]>best[0]): best=(-n[2],n)
    return Vector(best[1]).rotation_difference(Vector((0,0,-1))) if best else Matrix().to_quaternion()
def lie(name,key,rim):
    """on the floor, seen from above the way the page sees it. Two pictures for each way it is turned: itself, and its shadow. PX is
    the longer side of its front view, so that both have the same size"""
    lo,hi=bounds(); R=max(hi.x-lo.x,hi.y-lo.y); root=bpy.data.objects['root']; root.rotation_mode='QUATERNION'; root.rotation_quaternion=(1,0,0,0); key*=LIGHT
    if FLIP: root.scale.x*=-1; name+='-other'
    q=rests(points()); root.rotation_quaternion=q
    print("RESTS",name,[round(math.degrees(a),1) for a in q.to_euler()]); floor_shots(name,key,rim,R,root,q)
def floor_shots(name,key,rim,R,root,q,mid=None):
    # mid: what is in the middle of the picture, on the floor. Else the thing itself is
    from PIL import Image; import numpy as np
    s=bpy.context.scene; cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); s.camera=co; cam.type='ORTHO'
    up=math.asin(TILT); wide=2.4 if QUICK else 1.9; size=wide*R; cam.ortho_scale=size; cam.clip_end=R*30; s.render.resolution_x=s.render.resolution_y=round(PX*wide/2)*2 # what still stands needs more room
    def area(p,wide,power,col):
        l=bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size=wide[0]*R; l.size_y=wide[1]*R; l.energy=power*R*R*key; l.color=col
        o=bpy.data.objects.new('l',l); bpy.context.collection.objects.link(o); o.location=Vector(p)*R; o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
    area((-1.0,-1.15,1.6),(1.1,.8),42,(1,.975,.94)); area((1.6,-.5,.6),(.35,1.6),13*rim,(1,.95,.89)); area((-1.7,.2,.5),(.3,1.4),6*rim,(.95,.96,1)); area((.4,1.5,1.0),(1.5,.4),7*rim,(1,.92,.83))
    bpy.ops.mesh.primitive_plane_add(size=R*20); floor=bpy.context.object; floor.data.materials.append(mat('floor','#262626',.9)); floor.is_shadow_catcher=True
    for turn in LIE:
        floor.hide_render=True # it doesn't count as part of the thing
        root.rotation_quaternion=Matrix.Rotation(math.radians(-turn),4,'Z').to_quaternion()@q; root.location=(0,0,0); lo,hi=bounds(); c=(lo+hi)/2; root.location=(-mid[0],-mid[1],0) if mid else (-c.x,-c.y,-lo.z)
        co.location=(0,-math.cos(up)*R*9,math.sin(up)*R*9); co.rotation_euler=(math.pi/2-up,0,0); shots=[]
        if QUICK:
            floor.hide_render=True; s.cycles.samples=SPP; s.render.filepath=f"{OUT}/{name}_{turn:g}.png"; bpy.ops.render.render(write_still=True); print("DONE",name,turn); continue
        for has in(True,False):
            floor.hide_render=not has; s.cycles.samples=SPP if has else max(SPP//3,16); s.render.filepath=f"{OUT}/_{name}.png"; bpy.ops.render.render(write_still=True); shots.append(np.array(Image.open(s.render.filepath).convert('RGBA')).astype(float)/255)
        both,own=shots; a=own[...,3:]; seen=np.where(a>.004,both[...,:3]*both[...,3:]/np.maximum(a,.004),0); shade=1-(1-both[...,3])/np.maximum(1-a[...,0],1e-3); shade[a[...,0]>.98]=np.nan
        # what lies in the dark under it can't be seen. It is made as dark as what is next to it
        from scipy import ndimage as nd
        hid=np.isnan(shade)|(a[...,0]>.6); near=nd.distance_transform_edt(hid,return_distances=False,return_indices=True); shade=nd.gaussian_filter(np.clip((shade[tuple(near)]-.07)/.93,0,1),1.2) # without the last faint bit, which has no end
        Image.fromarray((np.dstack([np.clip(seen,0,1),a])*255).round().astype('uint8')).save(f"{OUT}/{name}_{turn:g}.png"); Image.fromarray((np.dstack([shade*0,shade*0,shade*0,shade])*255).round().astype('uint8')).save(f"{OUT}/{name}_{turn:g}_shade.png")
        print("DONE",name,turn)
def sweep(name,pts,sec,m,closed=False,z=0):
    """a profile swept along a path in the xy plane. sec(t)->list of (across, z)"""
    n=len(pts);v=[];f=[]
    for i,p in enumerate(pts):
        a=pts[(i-1)%n] if closed or i>0 else p; b=pts[(i+1)%n] if closed or i<n-1 else p
        d=math.hypot(b[0]-a[0],b[1]-a[1]) or 1; nx,ny=-(b[1]-a[1])/d,(b[0]-a[0])/d
        ring=sec(i/(n if closed else n-1)); k=len(ring)
        for u,w in ring: v.append((p[0]+nx*u,p[1]+ny*u,z+w))
    for i in range(n if closed else n-1):
        j=(i+1)%n
        for q in range(k): f.append((i*k+q,i*k+(q+1)%k,j*k+(q+1)%k,j*k+q))
    if not closed: f+=[tuple(range(k)),tuple(range((n-1)*k,n*k))]
    return mesh(name,v,f,m)
def oval(a,b,n=20,p=2.0):
    r=[]
    for i in range(n):
        t=2*math.pi*i/n; c,s=math.cos(t),math.sin(t); r.append((a*math.copysign(abs(c)**(2/p),c),b*math.copysign(abs(s)**(2/p),s)))
    return r
def loft(name,rings,m,caps=(True,True)):
    k=len(rings[0]);v=[p for r in rings for p in r];f=[]
    for i in range(len(rings)-1):
        for q in range(k): f.append((i*k+q,i*k+(q+1)%k,(i+1)*k+(q+1)%k,(i+1)*k+q))
    if caps[0]: f.append(tuple(range(k)))
    if caps[1]: f.append(tuple(range((len(rings)-1)*k,len(rings)*k)))
    return mesh(name,v,f,m)
def spline(p,n):
    """a smooth way through the points (tuples of any length)"""
    r=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(i-1,0)],p[i],p[i+1],p[min(i+2,len(p)-1)]
        for j in range(n):
            t=j/n; r.append(tuple(.5*(2*y+(z-x)*t+(2*x-5*y+4*z-w)*t*t+(3*y-x-3*z+w)*t**3) for x,y,z,w in zip(a,b,c,d)))
    return r+[tuple(p[-1])]
def displace(o,size,strength,seed=0):
    t=bpy.data.textures.new('t','CLOUDS'); t.noise_scale=size; t.noise_depth=2
    d=o.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=strength; d.mid_level=.5; d.texture_coords='LOCAL'; return o
SANS='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
