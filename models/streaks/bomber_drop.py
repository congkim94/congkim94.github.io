# The bomber (bomber.py) as it lies on the floor. That one is only its front, so for this it is made anew with a back, sleeves and a
# hood, as a net that falls down as cloth does, and crumples. The front of it has the colors of bomber.py.
# OUT=<folder> python bomber_drop.py <name> <how it is turned before it falls: yaw,lean,roll> <seconds>
# Keeps all of it, 60 pictures a second, from when it touches the floor.
# In meters: x to the side, y up, z to the front.
import sys, math, os, numpy as np
from kit import *
from skimage import measure
import pymeshlab
name, how, lasts = sys.argv[1], [float(a) for a in sys.argv[2].split(",")], float(sys.argv[3])
EDGE, HIGH = float(os.environ.get("EDGE", ".024")), .45 # how fine the net is, and from how high it falls
start()

# --- its shape: how far each place in space is from it
BODY = np.array([(-.01,.215,.118),(.0,.215,.118),(.05,.22,.122),(.085,.272,.162),(.2,.29,.17),(.35,.285,.16),(.46,.262,.138),(.54,.205,.112),(.59,.125,.092),(.63,.098,.085),(.7,.09,.08)])
ARMS = [((.2,.5,-.01),.1),((.315,.375,.0),.094),((.385,.25,.02),.09),((.43,.13,.04),.086),((.452,.07,.05),.066),((.462,.045,.054),.047),((.48,-.01,.06),.046)]
V = .0085; X, Y, Z = np.meshgrid(np.arange(-.62,.62,V), np.arange(-.06,.95,V), np.arange(-.27,.27,V), indexing='ij')
a = np.interp(Y, BODY[:,0], BODY[:,1]); b = np.interp(Y, BODY[:,0], BODY[:,2]); body = (np.sqrt((X/a)**2+(Z/b)**2)-1)*np.minimum(a,b); body = np.maximum(body, np.maximum(-.012-Y, Y-.66))
def limb(s):
    d = np.full(X.shape, 9.)
    for (p,r),(q,t) in zip(ARMS, ARMS[1:]):
        p,q = np.array(p)*(s,1,1), np.array(q)*(s,1,1); w = q-p; k = np.clip(((X-p[0])*w[0]+(Y-p[1])*w[1]+(Z-p[2])*w[2])/(w@w),0,1)
        d = np.minimum(d, np.sqrt((X-p[0]-k*w[0])**2+(Y-p[1]-k*w[1])**2+(Z-p[2]-k*w[2])**2)-(r+(t-r)*k))
    return d
smin = lambda p,q,k: np.minimum(p,q)-np.maximum(k-np.abs(p-q),0)**2/(4*k)
hood = (np.sqrt((X/.15)**2+((Y-.74)/.16)**2+((Z+.03)/.135)**2)-1)*.135
whole = smin(smin(smin(body, limb(1), .03), limb(-1), .03), hood, .03)
v, f, _, _ = measure.marching_cubes(whole, 0); v = v*V+np.array([-.62,-.06,-.27])
m = pymeshlab.MeshSet(); m.add_mesh(pymeshlab.Mesh(v, f)); m.meshing_isotropic_explicit_remeshing(targetlen=pymeshlab.PureValue(EDGE), iterations=8); v, f = m.current_mesh().vertex_matrix(), m.current_mesh().face_matrix()
mid = v[f].mean(1); wrist = lambda s: ((mid-np.array(ARMS[-1][0])*(s,1,1))@(np.array(ARMS[-1][0])*(s,1,1)-np.array(ARMS[-2][0])*(s,1,1)))/.057
gone = (mid[:,1] < .0) | ((wrist(1) > -.012) & (mid[:,0] > .3)) | ((wrist(-1) > -.012) & (mid[:,0] < -.3)) | ((mid[:,2] > .035-(mid[:,1]-.66)*.35) & (mid[:,1] > .645))
f = f[~gone]; used = np.unique(f); again = -np.ones(len(v), int); again[used] = np.arange(len(used)); v, f = v[used], again[f]
print("NET", len(v), len(f))
o = mesh('jacket', [tuple(p) for p in v], [tuple(int(i) for i in q) for q in f], None)
v = np.array([p.co[:] for p in o.data.vertices])
rest = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); rest.data.foreach_set('vector', v.astype('f').ravel())

# --- it falls. The floor is y = 0 until it lies
yaw, lean, roll = [math.radians(q) for q in how]
o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Matrix.Rotation(yaw,4,'Y')@Matrix.Rotation(lean,4,'X')@Matrix.Rotation(roll,4,'Z')).to_quaternion(); bpy.context.view_layer.update(); o.location.y = HIGH-min((o.matrix_world@p.co).y for p in o.data.vertices); bpy.context.view_layer.update()
o.data.transform(o.matrix_world); o.matrix_world = Matrix()
s = bpy.context.scene; s.gravity = (0,-9.81,0); s.render.fps = 60; last = round(lasts*60); s.frame_start, s.frame_end = 1, last
bpy.ops.mesh.primitive_plane_add(size=8, rotation=(math.radians(-90),0,0)); ground = bpy.context.object; ground.modifiers.new('c','COLLISION'); ground.collision.thickness_outer = .004; ground.collision.cloth_friction = 40; ground.hide_render = True
firm = o.vertex_groups.new(name='firm')
for i,p in enumerate(v):
    arm = abs(p[0]) > .3 and p[1] < .075; firm.add([i], 1. if p[1] < .055 or arm else .25 if p[1] < .64 else .4, 'REPLACE')
c = o.modifiers.new('cloth','CLOTH'); q = c.settings; q.quality = 9; q.mass = .12; q.air_damping = 2; q.tension_stiffness = 22; q.compression_stiffness = 14; q.shear_stiffness = 9; q.bending_stiffness = float(os.environ.get("BEND",".9")); q.bending_model = 'ANGULAR'
q.tension_damping = q.compression_damping = 12; q.shear_damping = 8; q.bending_damping = 1.2; q.vertex_group_bending = 'firm'; q.bending_stiffness_max = 14; q.use_pressure = True; q.uniform_pressure_force = float(os.environ.get("AIR",".35"))
k = c.collision_settings; k.collision_quality = 3; k.distance_min = .005; k.use_self_collision = True; k.self_distance_min = .009; k.self_friction = 8
c.point_cache.frame_start, c.point_cache.frame_end = 1, last
import time; t0 = time.time(); kept = []
for n in range(1, last+1):
    s.frame_set(n)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); at = np.empty(len(v)*3,'f'); e.data.vertices.foreach_get('co', at); at = at.reshape(-1,3)
    if kept or at[:,1].min() < .008: kept.append(at)
    if n % 20 == 0: print("FALL", n, "high", round(float(at[:,1].max()),3), "wide", round(float(np.ptp(at[:,0])),2), round(float(np.ptp(at[:,2])),2), round(time.time()-t0), "s", flush=True)
np.savez(f"{OUT}/{name}.npz", rest=v, faces=np.array([list(p.vertices) for p in o.data.polygons]), falls=np.array(kept))
print("KEPT", len(kept))
