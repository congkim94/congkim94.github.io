"""How clothes hang, held at the neck or the waist: a net with a front, a back and sleeves or legs, that moves as cloth does.
OUT=<folder> python clothes_hang.py <what>. Writes hang.npz there. In meters: x to the side, y up, z to the front."""
import sys, math, os, time, numpy as np
from kit import *
from clothes import CLOTHES, NECK, funnel, rim as edge_of

what = sys.argv[1]; it = CLOTHES[what]; LIMB = it['limb']; w = {**it['cloth'], **it.get('front', {})}
start()
(end, thin), (before, _) = LIMB[-1], LIMB[-2]
def atCuff(p, far, wide=.02): # is it on a sleeve or a leg, that near to where that ends? wide: how far it may be off it
    p = np.array((abs(p[0]), p[1], p[2])); w = (np.array(end)-np.array(before))/math.dist(end, before); along = (p-np.array(end))@w; return -far < along < .05 and np.linalg.norm(p-np.array(end)-along*w) < thin+wide+max(-along, 0)*.3

def within(p, shape): # is a place in an outline?
    x, y = p; r = False
    for (a, b), (c, d) in zip(shape, shape[1:]+shape[:1]):
        if (b > y) != (d > y) and x < (c-a)*(y-b)/(d-b)+a: r = not r
    return r

def made(EDGE):
    """the net of its shape: where its points are, and the three of each triangle. EDGE: how long their sides are"""
    from skimage import measure
    import pymeshlab, bmesh
    # --- its shape: how far each place in space is from it
    BODY = np.array(it['body']); wide, low, top, deep = it['box']; V = .0085; X, Y, Z = np.meshgrid(np.arange(-wide, wide, V), np.arange(low, top, V), np.arange(-deep, deep, V), indexing='ij')
    a = np.interp(Y, BODY[:,0], BODY[:,1]); b = np.interp(Y, BODY[:,0], BODY[:,2]); k = it.get('square', 2); body = ((np.abs(X/a)**k+np.abs(Z/b)**k)**(1/k)-1)*np.minimum(a,b); body = np.maximum(body, np.maximum(it['ends'][0]-Y, Y-it['ends'][1]))
    def limb(s):
        d = np.full(X.shape, 9.)
        for (p,r),(q,t) in zip(LIMB, LIMB[1:]):
            p,q = np.array(p)*(s,1,1), np.array(q)*(s,1,1); w = q-p; k = np.clip(((X-p[0])*w[0]+(Y-p[1])*w[1]+(Z-p[2])*w[2])/(w@w),0,1)
            d = np.minimum(d, np.sqrt((X-p[0]-k*w[0])**2+(Y-p[1]-k*w[1])**2+(Z-p[2]-k*w[2])**2)-(r+(t-r)*k))
        return d
    smin = lambda p,q,k: np.minimum(p,q)-np.maximum(k-np.abs(p-q),0)**2/(4*k)
    join = it.get('join', .03); whole = smin(smin(body, limb(1), join), limb(-1), join)
    if it.get('collar'): whole = smin(whole, funnel(X, Y, Z)[0], .02)
    v, f, _, _ = measure.marching_cubes(whole, 0); v = v*V+np.array([-wide, low, -deep])
    def remeshed(v, f, size): m = pymeshlab.MeshSet(); m.add_mesh(pymeshlab.Mesh(v, f)); m.meshing_isotropic_explicit_remeshing(targetlen=pymeshlab.PureValue(size), iterations=8); return m.current_mesh().vertex_matrix(), m.current_mesh().face_matrix()
    axis = lambda s: (np.array(end)-np.array(before))*(s,1,1)/math.dist(end, before); tip = lambda s: np.array(end)*(s,1,1)-axis(s)*.012; widest = BODY[:,1].max()*1.02
    # Where it is open, it is cut along straight lines first. Then it is made anew from triangles that are all about as large.
    net = bmesh.new(); all_ = [net.verts.new(p) for p in v]; [net.faces.new([all_[i] for i in q]) for q in f.tolist()]; net.normal_update()
    def cut(p, w, there):
        faces = [q for q in net.faces if there(q.calc_center_median())]; lines = {e for q in faces for e in q.edges}; bmesh.ops.bisect_plane(net, geom=faces+list(lines)+list({x for e in lines for x in e.verts}), plane_co=p, plane_no=w, dist=1e-6)
    for y, _ in it['open']: cut((0,y,0), (0,1,0), lambda c: abs(c.y-y) < .05 and abs(c.x) < widest)
    for s in (1, -1): cut(tip(s), axis(s), lambda c: atCuff(c, .05, .008) and c.x*s > 0)
    neck = it.get('neck', []); shut = min((y for _, y in neck), default=9); far = lambda c, a, b: np.hypot(*(np.array((c.x, c.y))-a-(np.array(b)-a)*np.clip((np.array((c.x, c.y))-a)@(np.array(b)-a)/((np.array(b)-a)@(np.array(b)-a)), 0, 1)))
    if neck: # open in front: the outline of that
        cut((0,0,0), (0,0,1), lambda c: c.y > shut-.05 and abs(c.z) < .05)
        for a, b in zip(neck, neck[1:]+neck[:1]): cut((*a, 0), (b[1]-a[1], a[0]-b[0], 0), lambda c: c.z > 0 and c.y > shut-.05 and far(c, np.array(a), b) < .02)
    def gone(c):
        if any((c.y-y)*side > 0 for y, side in it['open']) and abs(c.x) < widest: return True
        if any(atCuff(c, .05, .008) and c.x*s > 0 and (np.array(c)-tip(s))@axis(s) > 0 for s in (1, -1)): return True
        if neck and c.z > 0 and within((c.x, c.y), neck): return True
        if it.get('collar') and c.y > NECK+.02: _, turn, out = funnel(*c); return c.y > edge_of(turn)-.014 or out < .75 or c.z > 0 and abs(c.x) < .012+(c.y-NECK)*.34 # open at its edge, and in front
        return False
    bmesh.ops.delete(net, geom=[q for q in net.faces if gone(q.calc_center_median())], context='FACES'); bmesh.ops.triangulate(net, faces=net.faces[:]); net.verts.index_update(); v, f = np.array([p.co[:] for p in net.verts]), np.array([[p.index for p in q.verts] for q in net.faces]); net.free()
    v, f = remeshed(v, f, EDGE)
    edges = np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1); one, many = np.unique(edges, axis=0, return_counts=True)
    if it.get('collar'): # the edge of its collar is a soft wave
        loop = one[many == 1]; loop = loop[(v[loop][:,:,1] > NECK-.012).all(1)]; v = v.copy()
        for _ in range(36):
            sum_, count = np.zeros_like(v), np.zeros(len(v))
            for a_, b_ in ((0, 1), (1, 0)): np.add.at(sum_, loop[:,a_], v[loop[:,b_]]); np.add.at(count, loop[:,a_], 1)
            on = count == 2; v[on] += (sum_[on]/2-v[on])*.5
    if np.einsum('ij,ij->', v[f[:,0]]-v.mean(0), np.cross(v[f[:,1]]-v[f[:,0]], v[f[:,2]]-v[f[:,0]])) < 0: f = f[:, ::-1] # its outside is out
    used = np.unique(f); again = -np.ones(len(v), int); again[used] = np.arange(len(used))
    return v[used], again[f]
v, f = made(it['edge']); print("NET", len(v), len(f))
o = mesh('cloth', [tuple(p) for p in v.tolist()], [tuple(int(i) for i in q) for q in f], None)

s = bpy.context.scene; s.gravity = (0,-9.81,0); s.render.fps = 60; last = round(it['hangs']*60)+1; s.frame_start, s.frame_end = 1, last
firm = o.vertex_groups.new(name='firm') # its hem, its cuffs and what is around the neck or the waist
low_, high_ = (min(y for y, s_ in it['open'] if s_ < 0) if any(s_ < 0 for _, s_ in it['open']) else -9), (max((y for y, s_ in it['open'] if s_ > 0), default=9))
for i, p in enumerate(v):
    cuff = atCuff(p, .085); firm.add([i], 1. if p[1] < low_+.055 or p[1] > high_-.045 or cuff else 1. if it.get('collar') and p[1] > NECK+.03 else .25, 'REPLACE')
c = o.modifiers.new('cloth','CLOTH'); q = c.settings; q.quality = 9; q.mass = w['mass']; q.air_damping = 2; q.tension_stiffness = w['pull']; q.compression_stiffness = w['push']; q.shear_stiffness = w['shear']; q.bending_stiffness = w['bend']; q.bending_model = 'ANGULAR'
q.tension_damping = q.compression_damping = 12; q.shear_damping = 8; q.bending_damping = 1.2; q.vertex_group_bending = 'firm'; q.bending_stiffness_max = w['stiff']; q.use_pressure = True; q.uniform_pressure_force = w['air']
if w.get('grows'):
    more = o.vertex_groups.new(name='more'); [more.add([i], 0. if p[1] < low_+.055 or it.get('collar') and p[1] > NECK+.03 or atCuff(p, .085) else 1., 'REPLACE') for i, p in enumerate(v)]; q.vertex_group_shrink = 'more'; q.shrink_min = .0; q.shrink_max = -w['grows']
held = o.vertex_groups.new(name='held'); q.vertex_group_mass = 'held'
[held.add([i], 1., 'REPLACE') for i, p in enumerate(v) if it['hold'](p) or it.get('collar') and p[1] > NECK+.05 and edge_of(funnel(*p)[1])-p[1] < .022] # the edge of its collar is stiff, and stands by itself
k = c.collision_settings; k.collision_quality = 3; k.distance_min = .005; k.use_self_collision = True; k.self_distance_min = .009; k.self_friction = 8
c.point_cache.frame_start, c.point_cache.frame_end = 1, last
t0 = time.time()
for n in range(1, last+1): s.frame_set(n)
e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); at = np.empty(len(v)*3,'f'); e.data.vertices.foreach_get('co', at)
np.savez(f"{OUT}/hang.npz", rest=v, faces=np.array(f), falls=np.array([at.reshape(-1,3)])); print("HANGS", round(time.time()-t0), "s")
