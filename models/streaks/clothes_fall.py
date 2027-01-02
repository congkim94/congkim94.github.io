"""How clothes fall, from the air to where they lie. OUT=<folder with hang.npz> python clothes_fall.py <what> <which of its falls, from 0>
Writes fall-<which>.npz there. In meters: x to the side, y up, z to the front."""
import sys, math, os, time, numpy as np
from kit import *
from clothes import CLOTHES, NECK
what, which = sys.argv[1], int(sys.argv[2]); it = CLOTHES[what]; w = {**it['cloth'], **it['lies']}; lean, roll, leans, rolls = [math.radians(a) for a in it['falls'][which][:4]]; lasts = it['falls'][which][4]
FLIES = .3 # seconds that it is in the air
start(); kept = np.load(f'{OUT}/hang.npz'); rest, f, at = kept['rest'], kept['faces'], kept['falls'][-1]; v = rest; mid = at.mean(0)
o = mesh('cloth', [tuple(p) for p in (at-mid).tolist()], [tuple(int(i) for i in q) for q in f], None)
turned = lambda t: Matrix.Rotation(lean+leans*t, 4, 'X')@Matrix.Rotation(roll+rolls*t, 4, 'Z')
low = min((turned(0)@p.co).y for p in o.data.vertices); s = bpy.context.scene; s.gravity = (0,-9.81,0); s.render.fps = 60; HELD = 5; last = HELD+round((FLIES+lasts)*60); s.frame_start, s.frame_end = 1, last
bpy.ops.mesh.primitive_plane_add(size=8, rotation=(math.radians(-90),0,0)); ground = bpy.context.object; ground.modifiers.new('c','COLLISION'); ground.collision.thickness_outer = .004; ground.collision.cloth_friction = 60; ground.hide_render = True
(end, thin), (before, _) = it['limb'][-1], it['limb'][-2]
def atCuff(p, far, wide=.02):
    p = np.array((abs(p[0]), p[1], p[2])); u = (np.array(end)-np.array(before))/math.dist(end, before); along = (p-np.array(end))@u; return -far < along < .05 and np.linalg.norm(p-np.array(end)-along*u) < thin+wide+max(-along, 0)*.3
firm = o.vertex_groups.new(name='firm'); low_, high_ = (min(y for y, s_ in it['open'] if s_ < 0) if any(s_ < 0 for _, s_ in it['open']) else -9), (max((y for y, s_ in it['open'] if s_ > 0), default=9))
for i, p in enumerate(v): firm.add([i], 1. if p[1] < low_+.055 or p[1] > high_-.045 or atCuff(p, .085) else 1. if it.get('collar') and p[1] > NECK+.03 else .25, 'REPLACE')
c = o.modifiers.new('cloth','CLOTH'); q = c.settings; q.quality = 12; q.mass = w['mass']; q.air_damping = 1; q.tension_stiffness = w['pull']; q.compression_stiffness = w['push']; q.shear_stiffness = w['shear']; q.bending_stiffness = w['bend']; q.bending_model = 'ANGULAR'
q.tension_damping = q.compression_damping = 12; q.shear_damping = 8; q.bending_damping = 1.2; q.vertex_group_bending = 'firm'; q.bending_stiffness_max = w['stiff']; q.use_pressure = True; q.uniform_pressure_force = w['air']
touch = HELD+round(FLIES*60)
for after, much in ((-9, 1), (.06, 1), (w.get('leaks', .6), w.get('keeps', .04))): q.uniform_pressure_force = w['air']*much; q.keyframe_insert('uniform_pressure_force', frame=max(touch+round(after*60), 1))
if 'bends' in w: # once it lies there it is softer, or it would want to be as round again as it was
    for after, much in ((-9, 0), (.05, 0), (.3, 1)):
        q.bending_stiffness = w['bend']+(w['bends']-w['bend'])*much; q.bending_stiffness_max = w['stiff']+(w['stiffs']-w['stiff'])*much
        for one in ('bending_stiffness', 'bending_stiffness_max'): q.keyframe_insert(one, frame=max(touch+round(after*60), 1))
held = o.vertex_groups.new(name='held'); q.vertex_group_mass = 'held'; held.add(range(len(v)), 1., 'REPLACE'); m = o.modifiers.new('until', 'VERTEX_WEIGHT_EDIT'); m.vertex_group = 'held'; m.default_weight = 1.; m.use_remove = False; m.mask_constant = 1.; o.modifiers.move(1, 0)
m.use_add = False; m.falloff_type = 'CURVE'; curve = m.map_curve.curves[0]; curve.points[0].location = (0, 0); curve.points[-1].location = (1, 0); m.map_curve.update()
o.rotation_mode = 'QUATERNION'; was = None
for n in range(1, last+1):
    m.mask_constant = 0. if n <= HELD else 1.; m.keyframe_insert('mask_constant', frame=n)
    if n > HELD: continue
    t = (n-HELD)/60-FLIES; turn = turned(t).to_quaternion()
    if was: turn.make_compatible(was)
    was = turn.copy(); o.rotation_quaternion = turn; o.location = (0, -low+.006-it['comes']*t-9.81*t*t/2, 0); o.keyframe_insert('rotation_quaternion', frame=n); o.keyframe_insert('location', frame=n)
# What it meets on its way down blows from below.
bpy.ops.object.effector_add(type='WIND', location=(0,-1,0), rotation=(math.radians(-90),0,0)); wind = bpy.context.object.field
for n in range(1, last+1): t = (n-HELD)/60-FLIES; wind.strength = w['wind']*max(it['comes']+9.81*t, 0)**2*(1 if t < 0 else max(1-t/.15, 0)); wind.keyframe_insert('strength', frame=n)
k = c.collision_settings; k.collision_quality = 3; k.distance_min = .005; k.use_self_collision = True; k.self_distance_min = .009; k.self_friction = 8
c.point_cache.frame_start, c.point_cache.frame_end = 1, last
t0 = time.time(); kept = []
for n in range(1, last+1):
    s.frame_set(n); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); a = np.empty(len(v)*3,'f'); e.data.vertices.foreach_get('co', a); M = np.array(o.matrix_world); a = a.reshape(-1,3)@M[:3,:3].T+M[:3,3]
    if n >= HELD: kept.append(a)
    if n % 6 == 0: print("FALL", n-HELD, round((n-HELD)/60-FLIES, 2), "low", round(float(a[:,1].min()),3), "high", round(float(a[:,1].max()),3), "wide", round(float(np.ptp(a[:,0])),2), round(float(np.ptp(a[:,2])),2), round(time.time()-t0), "s", flush=True)
falls = np.array(kept); hit = int(np.argmax(falls[:,:,1].min(1) < .012)); print("TOUCH", hit, "of", len(falls))
# The floor that it is simulated on is as good as slick, and it would glide away on it. So all of it is moved back by as much as what lies on the floor did.
done, gone = [falls[0]], np.zeros(3)
for before, now in zip(falls, falls[1:]):
    on = (before[:,1] < .014) & (now[:,1] < .014)
    if on.sum() > 8: gone = gone-np.median((now-before)[on], 0)*(.92, 0, .92)
    done.append((now+gone).astype('f'))
# It comes to rest, and lies a little flatter than the cloth of the simulation does, which is as thick as its shape.
a, b = [hit+round(one*60) for one in w['rests']]; done = np.array(done); out = list(done[:a+1]); more = len(done)-1-a
for n in range(1, b-a+1): k = a+(1-(1-n/(b-a))**2)*min(8, more); i = int(k); u = k-i; out.append((done[i]*(1-u)+done[min(i+1, len(done)-1)]*u).astype('f'))
done = np.array(out); k = np.clip((np.arange(len(done))-hit-2)/(len(done)-1-hit-2), 0, 1); done[:,:,1] *= (1-(1-w['flat'])*k*k*(3-2*k))[:,None]
np.savez(f"{OUT}/fall-{which}.npz", rest=rest, faces=f, falls=done, touch=hit, how=[lean, roll, leans, rolls]); print("KEPT", len(done), round(time.time()-t0), "s")
