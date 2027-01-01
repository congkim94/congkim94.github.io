"""The skin of clothes: a picture of all of their cloth, laid flat, for the net that moves on the page.
OUT=<folder with hang.npz> PX=1408 SPP=32 python clothes_skin.py <what>. Writes <what>_skin.npz, and apart.npz: how they were laid out for it."""
import sys, os, numpy as np
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
from clothes import CLOTHES
what = sys.argv[1]; it = CLOTHES[what]; LIMB = [(np.array(p), r) for p, r in it['limb']]
AWAY = dict(blazer=24, bomber=20, shirt=24, pants=9)[what] # degrees that a sleeve or a leg is held away from the rest, so that nothing is in the way of anything

def onLimb(v, s):
    """how far a place is from a sleeve or a leg, and how far along that it is"""
    best, down, passed = np.full(len(v), 9.), np.zeros(len(v)), 0
    for (p, r), (q, t) in zip(LIMB, LIMB[1:]):
        p, q = p*(s,1,1), q*(s,1,1); w = q-p; far = np.linalg.norm(w); w = w/far; k = (v-p)@w; c = np.clip(k, 0, far); dist = np.linalg.norm(v-p-c[:,None]*w, axis=1)-(r+(t-r)*c/far); on = dist < best; best = np.where(on, dist, best); down = np.where(on, passed+(k if passed == 0 else c), down); passed += far
    return best, down
def spread(rest, at):
    at = at.copy(); B = np.array(it['body'])
    for s in (1, -1):
        far, down = onLimb(rest, s); x, y, z = rest.T; a, b = np.interp(y, B[:,0], B[:,1]), np.interp(y, B[:,0], B[:,2]); k = it.get('square', 2); body = ((np.abs(x/a)**k+np.abs(z/b)**k)**(1/k)-1)*np.minimum(a, b)
        much = np.clip((down+.01)/.11, 0, 1); much = much*much*(3-2*much)*((far < np.abs(body)+.004) & (x*s > 0))
        if what == 'pants': much = np.clip((LIMB[0][0][1]-y)/.25+.15, 0, 1)*(x*s > 0)
        pivot = LIMB[0][0]*(s,1,1); turn = np.radians(AWAY)*s*much; d = at-pivot; c, q = np.cos(turn), np.sin(turn); at = np.c_[d[:,0]*c-d[:,1]*q, d[:,0]*q+d[:,1]*c, d[:,2]]+pivot
    return at
kept = np.load(f"{os.environ['OUT']}/hang.npz"); rest, f = kept['rest'], kept['faces']; apart = spread(rest, kept['falls'][-1]); np.savez(f"{os.environ['OUT']}/apart.npz", rest=rest, faces=f, falls=np.array([apart]))
sys.argv = ['clothes_look.py', what, f"{os.environ['OUT']}/apart.npz", '-1', what]; exec(open(f'{here}/clothes_look.py').read())

# --- Laid flat: its front with the fronts of the sleeves, and its back. Cut where the one goes over into the other
import bmesh
P = np.array([(x,-z,y) for x,y,z in apart]); tri = P[f]; way = np.cross(tri[:,1]-tri[:,0], tri[:,2]-tri[:,0]); size_ = np.linalg.norm(way, axis=1); way /= size_[:,None]
edges = {}
for n, q in enumerate(f.tolist()):
    for a_, b_ in zip(q, q[1:]+q[:1]): edges.setdefault((min(a_, b_), max(a_, b_)), []).append(n)
pairs = np.array([e for e in edges.values() if len(e) == 2]); ahead = -way[:,1].copy()
for _ in range(10): # so that the cut is a clean line
    sum_, count = ahead*1., np.ones(len(f)); np.add.at(sum_, pairs[:,0], ahead[pairs[:,1]]); np.add.at(sum_, pairs[:,1], ahead[pairs[:,0]]); np.add.at(count, pairs.ravel(), 1); ahead = sum_/count
front = ahead > 0
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
def parts(): same = pairs[front[pairs[:,0]] == front[pairs[:,1]]]; return connected_components(coo_matrix((np.ones(len(same)), same.T), shape=(len(f),)*2), directed=False)
while True:
    many, which = parts(); sizes = np.bincount(which); main = {side: max((k for k in range(many) if front[which == k][0] == side), key=lambda k: sizes[k]) for side in (True, False)}; odd = ~np.isin(which, list(main.values()))
    if not odd.any(): break
    front[odd] = ~front[odd]
print('FRONT', front.sum(), 'BACK', (~front).sum())
low = bpy.data.meshes.new('skin'); low.from_pydata(P.tolist(), [], f.tolist()); skin = bpy.data.objects.new('skin', low); bpy.context.collection.objects.link(skin); low.uv_layers.new(name='uv')
seams = {e for e, n in edges.items() if len(n) == 2 and front[n[0]] != front[n[1]]}
for e in low.edges: e.use_seam = tuple(sorted(e.vertices)) in seams
for o_ in bpy.context.scene.objects: o_.select_set(False)
bpy.context.view_layer.objects.active = skin; skin.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', fill_holes=False, iterations=200); bpy.ops.object.mode_set(mode='OBJECT')
uv = np.empty(len(low.loops)*2); low.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1,3,2)
# each of the two upright and as large as it is, m
flat_ = {}
for side in (True, False):
    q = uv[front == side].reshape(-1,2); p = P[f][front == side].reshape(-1,3)[:,[0,2]]; a_, b_ = q-q.mean(0), p-p.mean(0); u_, s_, vt = np.linalg.svd(a_.T@b_); turn = u_@vt; part = np.linalg.norm(b_)/np.linalg.norm(a_)
    real = np.sqrt(size_[front == side].sum()/2/(np.abs(np.cross(uv[front == side][:,1]-uv[front == side][:,0], uv[front == side][:,2]-uv[front == side][:,0])).sum()/2)); flat_[side] = (q@turn*real, part/real, np.linalg.det(turn))
print('LAID', {k: (np.ptp(q, 0).round(3), round(p_, 3), round(d_, 2)) for k, (q, p_, d_) in flat_.items()})
SMALL = .5; GAP_ = .014; q0, q1 = flat_[True][0], flat_[False][0]*SMALL; q0 = q0-q0.min(0)+GAP_; q1 = q1-q1.min(0)+GAP_; wide_ = np.ptp(q0[:,0])+np.ptp(q1[:,0])+GAP_*3; high_ = max(np.ptp(q0[:,1]), np.ptp(q1[:,1]))+GAP_*2; q1[:,0] += np.ptp(q0[:,0])+GAP_
done_ = np.empty_like(uv); done_[front] = q0.reshape(-1,3,2); done_[~front] = q1.reshape(-1,3,2); done_ /= (wide_, high_); low.uv_layers[0].data.foreach_set('uv', done_.ravel()); print('SHEET', round(wide_, 3), round(high_, 3))

if what == 'bomber':
    for m_ in bpy.data.materials:
        q = m_.node_tree and m_.node_tree.nodes.get('Principled BSDF')
        if q and m_.name.startswith('horn'): q.inputs['Coat Weight'].default_value = .15; q.inputs['Roughness'].default_value = .45
        if q and m_.name.startswith('steel'): q.inputs['Base Color'].default_value = srgb('#3a332f'); q.inputs['Roughness'].default_value = .45
# --- And what can be seen there, lit as it is on the page. What shines on the cloth changes with its folds, so that isn't in there
for m_ in bpy.data.materials:
    q = m_.node_tree and m_.node_tree.nodes.get('Principled BSDF')
    if q and m_.name.split('.')[0] in ('outside','inside','edge','flap','belt','panel','lapel'):
        for to in ('Specular IOR Level', 'Sheen Weight', 'Anisotropic'): q.inputs[to].default_value = 0
R_ = SIZE[0]; light = LIGHT*SIZE[2]; rim = SIZE[3]; c_ = (P.min(0)+P.max(0))/2
def area(p, wide, power, col):
    l = bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size=wide[0]*R_; l.size_y=wide[1]*R_; l.energy=power*R_*R_*light; l.color=col
    o_=bpy.data.objects.new('l',l); bpy.context.collection.objects.link(o_); o_.location=Vector(p)*R_+Vector(c_); o_.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
area((-1.0,-1.15,1.6),(1.1,.8),42,(1,.975,.94)); area((1.6,-.5,.6),(.35,1.6),13*rim,(1,.95,.89)); area((-1.7,.2,.5),(.3,1.4),6*rim,(.95,.96,1)); area((.4,1.5,1.0),(1.5,.4),7*rim,(1,.92,.83))
s = bpy.context.scene; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); s.camera = co; cam.type = 'ORTHO'; cam.ortho_scale = 2; co.location = (c_[0], c_[1]-9, c_[2]); co.rotation_euler = (math.pi/2, 0, 0)
W_ = PX; H_ = round(PX*high_/wide_/4)*4; image = bpy.data.images.new('skin', W_, H_, alpha=True, float_buffer=True); m = bpy.data.materials.new('skin'); m.use_nodes = True; t_ = m.node_tree.nodes.new('ShaderNodeTexImage'); t_.image = image; m.node_tree.nodes.active = t_; low.materials.append(m)
for p_ in low.polygons: p_.use_smooth = True
for o_ in bpy.context.scene.objects: o_.select_set(o_.type in ('MESH', 'CURVE') and o_ != skin)
skin.select_set(True); bpy.context.view_layer.objects.active = skin; s.cycles.samples = SPP; s.render.bake.view_from = 'ACTIVE_CAMERA'; import time; t0 = time.time()
bpy.ops.object.bake(type='COMBINED', use_selected_to_active=True, cage_extrusion=.045, max_ray_distance=.09, margin=10, margin_type='EXTEND', use_clear=True); print('BAKED', round(time.time()-t0), 's', W_, H_)
lit_ = np.array(image.pixels[:]).reshape(H_, W_, 4)[::-1]; np.savez_compressed(f"{OUT}/{what}_skin.npz", lit=lit_.astype('f4'), rest=rest, faces=f, uv=done_, front=front, apart=apart, sheet=(wide_, high_))
print('DONE')
