"""How much light each point of the cloth gets, in all the moments that are in a file. inside: on its inside.
OUT=<folder> SPP=96 python clothes_light.py <what> <file>.npz <to>.npz [inside]"""
import sys, numpy as np, time
from kit import *
what, file, to = sys.argv[1:4]; kept = np.load(f'{OUT}/{file}'); falls, f = kept['falls'], kept['faces']
LONG, MUCH, RIM = dict(blazer=(.85, 1.7, 1.7), pants=(1.08, 1.35, 1), bomber=(1.03, 1.5, 1), shirt=(1.04, 1.3, 1))[what]
CLOTH = dict(blazer=('#2b2b2e', .8, .12), pants=('#5a5444', .93, .12), bomber=('#5a4034', .5, .3), shirt=('#dedbd2', .88, .15))[what]
start(); s = bpy.context.scene; s.cycles.samples = SPP; s.cycles.use_denoising = False
d = bpy.data.meshes.new('cloth'); first = falls[0]; d.from_pydata([(x,-z,y) for x,y,z in first.tolist()], [], f.tolist()); o = bpy.data.objects.new('cloth', d); bpy.context.collection.objects.link(o); add(o, mat('cloth', CLOTH[0], CLOTH[1], sheen=CLOTH[2]))
if kept['rest'] is not None:
    v = kept['rest']
    if np.einsum('ij,ij->', v[f[:,0]]-v.mean(0), np.cross(v[f[:,1]]-v[f[:,0]], v[f[:,2]]-v[f[:,0]])) < 0: d.flip_normals()
if 'inside' in sys.argv[4:]: d.flip_normals()
at_ = d.color_attributes.new('lit', 'FLOAT_COLOR', 'CORNER'); d.color_attributes.active_color = at_
def area(p, wide, power, col, mid):
    l = bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size=wide[0]*LONG; l.size_y=wide[1]*LONG; l.energy=power*LONG*LONG*MUCH; l.color=col
    q = bpy.data.objects.new('l',l); bpy.context.collection.objects.link(q); q.location=Vector(p)*LONG; q.rotation_euler=(-q.location).to_track_quat('-Z','Y').to_euler(); q.parent = mid
mid = bpy.data.objects.new('mid', None); bpy.context.collection.objects.link(mid)
area((-1.0,-1.15,1.6),(1.1,.8),42,(1,.975,.94),mid); area((1.6,-.5,.6),(.35,1.6),13*RIM,(1,.95,.89),mid); area((-1.7,.2,.5),(.3,1.4),6*RIM,(.95,.96,1),mid); area((.4,1.5,1.0),(1.5,.4),7*RIM,(1,.92,.83),mid)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); s.camera = co; cam.type = 'ORTHO'; cam.ortho_scale = 2; up = math.asin(TILT); co.rotation_euler = (math.pi/2-up, 0, 0); co.location = (0, -math.cos(up)*9, math.sin(up)*9); co.parent = mid
bpy.ops.mesh.primitive_plane_add(size=12); floor = bpy.context.object; floor.data.materials.append(mat('floor','#262626',.9)); s.render.bake.view_from = 'ACTIVE_CAMERA'; s.render.bake.target = 'VERTEX_COLORS'
n = len(d.loops); corner = np.empty(n, int); d.loops.foreach_get('vertex_index', corner); count = np.bincount(corner, minlength=len(v)); out = []; t0 = time.time()
for at in falls:
    p = np.c_[at[:,0], -at[:,2], at[:,1]]; d.vertices.foreach_set('co', p.ravel().astype('f')); d.update(); c = (p.min(0)+p.max(0))/2; isUp = p[:,2].min() > .02 or len(falls) == 1 # it hangs
    mid.location = (c[0], c[1], c[2] if isUp else 0); floor.location.z = p[:,2].min()-(.6 if isUp else .003)
    for q in bpy.context.scene.objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='COMBINED', use_clear=True, target='VERTEX_COLORS'); c_ = np.empty(n*4, 'f'); d.color_attributes['lit'].data.foreach_get('color', c_); lum = c_.reshape(-1,4)[:,:3]@(.2126,.7152,.0722); out.append(np.bincount(corner, lum, minlength=len(v))/np.maximum(count, 1))
np.savez_compressed(f'{OUT}/{to}', lit=np.array(out).astype('f4')); print('LIT', len(falls), round(time.time()-t0), 's', [round(float(np.median(q)), 4) for q in out])
