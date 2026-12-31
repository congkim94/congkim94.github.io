"""The cat's body: python cat_body.py <folder with shape.npz>. Writes cat.bin for the page.
How round she is, how her bones hold her skin, which way her fur lies and how long it is, and how much light reaches it. Her bones
are in cat_bones.py."""
import bpy, sys, os, json, gzip, heapq, time, numpy as np, multiprocessing as mp
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cat_bones import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.sparse import identity
from scipy.optimize import nnls
OUT = sys.argv[-1]; DM, FLOOR = .71, -.152; t0 = time.time(); say = lambda *a: print(round(time.time() - t0), *a, flush=True)
d = np.load(f'{OUT}/shape.npz'); V, F, firm = d['V'], d['F'], d['firm']; n = len(V); net = Skin(V, F); N = net.out(V); near = [[] for _ in range(n)]
for (i, j), q in zip(net.both, net.far): near[i].append((j, q))

# --- The head, the feet and the ears stay firm. The chest and the belly are the trunk's: a leg only moves the skin that
# lies over it, on the outside, and the rest goes to the part of the trunk above it.
x, y, z = V.T; az = np.abs(z); W = warmth(V, F, B, 'ab'); W = net.smooth(W, 10, .5, lo(y, 1.2, 2.0)[:, None] * (1 - lo(x, 2.5, 3.0))[:, None])
ear = ramp(over_ear((y - 3.8) / S, az / S), -.012, .05) * ramp(az / S, .05, .085) * (x > 2.8); K = np.zeros_like(W); K[:, names.index('head')] = 1 - ear; K[:, names.index('earR')] = ear * (z > 0); K[:, names.index('earL')] = ear * (z <= 0); W = W * (1 - firm[:, None]) + K * firm[:, None]
mid = np.exp(-((x[:, None] - np.array([-1.5, -.8, -.1, .6, 1.27, 2.0])) / .42) ** 2); mid /= np.maximum(mid.sum(1, keepdims=True), 1e-12); trunk = ix('pelvis', 'loin1', 'loin2', 'back1', 'back2', 'chest')
for s in 'RL':
    side = ramp(az, .4, .7) * ramp(x, 1.15, 1.6) * (1 - ramp(x, 2.5, 2.9)); at_leg = ramp(x, .9, 1.4) # an elbow goes back under the skin of the ribs, and doesn't take that along
    arm = np.maximum(1 - ramp(y, 1.42, 1.62), side * (1 - .75 * ramp(y, 1.6, 1.9) * (1 - ramp(x, 1.95, 2.35)))) * at_leg; fore = np.maximum(1 - ramp(y, 1.4, 1.62), side * (1 - ramp(y, 1.5, 1.85))) * at_leg
    blade = ramp(az, .34, .66) * (1 - .8 * ramp(x, 2.6, 2.95)) * ramp(y, 1.9, 2.3) * ramp(x, 1.1, 1.6)
    thigh = np.maximum(1 - ramp(y, 1.35, 1.62), ramp(az, .3, .62) * (1 - ramp(x, -.62, -.2)))
    for ids, k in ((ix('arm' + s), arm), (ix('forearm' + s, 'hand' + s, 'fingers' + s), fore), (ix('blade' + s), blade), (ix('thigh' + s), thigh)):
        gone = (W[:, ids] * (1 - k[:, None])).sum(1); W[:, ids] *= k[:, None]; W[:, trunk] += mid * gone[:, None]
W = net.smooth(W, 6, .5, lo(y, 1.2, 1.8)[:, None] * (1 - lo(x, 2.55, 2.95))[:, None]); W /= W.sum(1, keepdims=True)

# --- Cong's cat is rounder than the model. So each part gets thicker around its bone, by this much. Not under her chest, where
# her front legs are when she sits.
THICK = dict(pelvis=1.19, loin1=1.19, loin2=1.18, back1=1.16, back2=1.13, chest=1.11, neck1=1.17, neck2=1.15, thigh=1.27, shin=1.17, foot=1.05, blade=1.14, arm=1.2, forearm=1.12, hand=1.05)
THICK.update({f'tail{i}': g for i, g in enumerate((1.2, 1.17, 1.14, 1.12, 1.1, 1.1, 1.1, 1.09, 1.07))}); more = np.zeros_like(V)
for k, b in enumerate(B):
    e = b['b'] - b['a']; q = V - b['a'] - np.clip((V - b['a']) @ e / (e @ e), 0, 1)[:, None] * e
    if b['name'] in ('back1', 'back2', 'chest', 'neck1'): q[:, 1] *= 1 - .85 * (q[:, 1] < 0) * ramp(x, .45, 1.15)
    more += W[:, k:k + 1] * q * (THICK.get(b['name'], THICK.get(b['name'][:-1], 1)) - 1)
V = V + net.smooth(more, 20, .5) * (1 - firm[:, None]); lift = np.array([0, FLOOR * DM, 0]); V = (round_eyes(V * DM - lift) + lift) / DM; net = Skin(V, F); N = net.out(V); x, y, z = V.T; near = [[] for _ in range(n)]
for (i, j), q in zip(net.both, net.far): near[i].append((j, q))

# --- Skin glides over a joint, and doesn't follow a bone on its own. So it is seen in many poses what it would do if it
# stayed as smooth as it is at rest, and the parts that four bones have in each point are chosen to come closest to that.
Near = net.near(.03); half = identity(n) * .5 + Near * .5; rng = np.random.default_rng(5); u, g = rng.uniform, rng.normal; one = np.c_[V, np.ones(n)]
def calm(X):
    for _ in range(22): X = half @ X
    return X
c0 = calm(V); own = np.einsum('vji,vj->vi', net.ways(c0), V - c0)
def rot(lift, turn, tilt): (a, b, c), (d, e, f) = np.cos(np.radians([lift, turn, tilt])), np.sin(np.radians([lift, turn, tilt])); return np.array([[b, 0, -e], [0, 1, 0], [e, 0, b]]) @ np.array([[a, -d, 0], [d, a, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, c, f], [0, -f, c]])
def pose(): # any pose, as far as her joints go when she moves (cat-body.js)
    r = {k: (0, 0, 0) for k in names}; bend, side = u(-20, 5), u(-9, 9); up, way = u(-26, 22), u(-18, 18); glides = {}
    for k, m in zip(('loin1', 'loin2', 'back1', 'back2', 'chest'), (1, 1.1, .65, .35, .2)): r[k] = (bend * m, side * m, 0)
    r['neck1'] = r['neck2'] = (up, way, u(-8, 8)); r['head'] = (u(-80, 40), u(-40, 40), u(-25, 25)); r['tail0'] = (u(-90, 28), u(-20, 20), 0); curl, wag = u(-16, 12), u(-26, 26)
    for k in range(1, 9): r[f'tail{k}'] = (curl + u(-6, 6), wag * u(.4, 1.2), 0)
    for s, q in (('R', 1), ('L', -1)):
        back = u(0, 44) if rng.random() < .2 else 0; r['ear' + s] = (back, q * back * .9, 0); glides['blade' + s] = np.array([u(-.17, .2), u(0, .34), 0])
        a, f = g(10, 24), g(-28, 24); r['thigh' + s] = (a, -q * u(-1, 10), -q * u(-2, 20)); r['shin' + s] = (f, q * u(-2, 20), q * u(0, 13)); r['foot' + s] = (-f + u(-14, 14), q * u(-8, 11), -q * u(-8, 18)); r['toes' + s] = (u(-100, 40), 0, 0)
        a, f = np.clip(g(14, 16), -30, 32), g(-38, 34); r['blade' + s] = (a, -q * u(-10, 24), -q * u(-10, 32)); r['arm' + s] = (f, q * u(-20, 46), q * u(-15, 15)); r['forearm' + s] = (-f + u(-16, 16), q * u(-25, 20), q * u(-20, 25)); r['hand' + s] = (u(-110, 8) if rng.random() < .4 else u(-12, 5), 0, 0); r['fingers' + s] = (u(-90, 40), 0, 0)
    M = np.zeros((len(B), 3, 4))
    for k, b in enumerate(B):
        R, o = rot(*r[b['name']]), b['a']
        if b['parent']: q = M[names.index(b['parent'])]; o = q[:, :3] @ (o + glides.get(b['name'], 0)) + q[:, 3]; R = q[:, :3] @ R
        M[k] = np.c_[R, o - R @ b['a']]
    return M
poses = np.stack([pose() for _ in range(150)]); go = lambda W, p: np.einsum('vb,bij,vj->vi', W, poses[p], one)
def goal(p): c = calm(go(W, p)); return c + np.einsum('vij,vj->vi', net.ways(c), own)
Y = np.stack([goal(p) for p in range(len(poses))], 1); off = lambda W: (np.mean([np.linalg.norm(go(W, p) - Y[:, p], axis=1).mean() for p in range(0, len(poses), 4)]) * 71).round(2); say('the skin is off by', off(W), 'mm')
def fit(job):
    ids, like, much = job; new = np.zeros((len(ids), len(B))); X = np.einsum('pbij,vj->vpib', poses, one[ids]); A = np.einsum('vpib,vpic->vbc', X, X) + 3600; Q = np.einsum('vpib,vpi->vb', X, Y[ids]) + 3600; much = much * much * len(poses)
    for q in range(len(ids)):
        def parts(keep): C = np.linalg.cholesky(A[q][np.ix_(keep, keep)] + much * np.eye(len(keep))); return nnls(C.T, np.linalg.solve(C, Q[q][keep] + much * like[q][keep]), maxiter=600)[0]
        some = np.argsort(-like[q])[:14]; keep = some[np.argsort(-parts(some))[:4]]; k = parts(keep); new[q, keep] = k / k.sum()
    return new
loose = np.where(firm < .999)[0]
for much in (.12, .18): # then once more, also to be like what is next to it
    like = W if much < .15 else .5 * W + .5 * (Near @ W)
    with mp.get_context('fork').Pool(4) as pool: new = pool.map(fit, [(q, like[q], much) for q in np.array_split(loose, 24)])
    W = np.where(firm[:, None] < .999, 0, W); W[loose] = np.concatenate(new)
say('and after that by', off(W), 'mm'); top = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, top, 1); w4 /= w4.sum(1, keepdims=True)

# --- Which way the fur lies: away from the nose, along the skin.
D, q = np.full(n, 1e9), []
for i in np.argsort(np.linalg.norm(V - (4.1, 3.62, 0), axis=1))[:6]: D[i] = 0; heapq.heappush(q, (0, int(i)))
while q:
    c, i = heapq.heappop(q)
    if c > D[i]: continue
    for j, l in near[i]:
        if c + l < D[j]: D[j] = c + l; heapq.heappush(q, (c + l, int(j)))
a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; m = np.cross(b - a, c - a); m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12); e = D[F[:, 0:1]] * np.cross(m, c - b) + D[F[:, 1:2]] * np.cross(m, a - c) + D[F[:, 2:3]] * np.cross(m, b - a); G = np.stack([np.bincount(F.ravel(), np.repeat(e[:, k], 3), n) for k in range(3)], 1); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
for _ in range(12): G = net.smooth(unit(G), 1, .6); G -= N * (G * N).sum(1, keepdims=True)
G = unit(G)
# How long it is: 1 is 10 mm. Longer on her belly, behind her cheeks and on her tail, short on her feet, and none on her face, where it is drawn.
L = .78 + .25 * (1 - lo(y, 1.6, 2.6)) * lo(y, 1.2, 1.5); L *= 1 - .5 * (1 - lo(y, .7, 1.7)); L = np.where(y < .25, L * .6, L); L += .3 * np.exp(-((x - 2.6) / .42) ** 2 - ((y - 2.95) / .5) ** 2); tail = W[:, ix(*[f'tail{i}' for i in range(9)])].sum(1); L = L * (1 - tail) + tail * .95; L *= (1 - ramp(x, 3.05, 3.5) * ramp(y, 2.8, 3.15)) * (1 - .4 * ramp(x, 2.8, 3.3) * ramp(y, 2.9, 3.2)) * (1 - ear); L = net.smooth(L[:, None], 4, .5)[:, 0]

# --- How much of the light around it reaches the skin. A leg is not always in the way, so it counts for less.
leg = W[F][:, :, [k for k, q in enumerate(names) if q[:-1] in ('thigh', 'shin', 'foot', 'toes', 'arm', 'forearm', 'hand', 'fingers')]].sum(2).mean(1); tree = BVHTree.FromPolygons([tuple(v) for v in V], F.tolist()); m = 110; k = np.arange(m) + .5; a = np.pi * (1 + 5 ** .5) * k; r = np.sqrt(k / m); dome = np.c_[r * np.cos(a), r * np.sin(a), np.sqrt(1 - k / m)]; open_ = np.zeros(n)
for i in range(n):
    e = np.array([1, 0, 0]) if abs(N[i][0]) < .8 else np.array([0, 1, 0]); a = np.cross(e, N[i]); a /= np.linalg.norm(a); o = Vector(V[i] + N[i] * .03)
    for v in dome @ np.stack([a, np.cross(N[i], a), N[i]]): q = tree.ray_cast(o, Vector(v), 1.6); open_[i] += 1 if q[0] is None else 1 - (1 - q[3] / 1.6) * (1 - .9 * leg[q[2]])
open_ = net.smooth(open_[:, None] / m, 2, .5)[:, 0]

# --- The file. The triangles with fur come first. Neighbors follow each other, and of most numbers there is only how much they
# differ from the one before, so that it gets small when it is packed. cat-draw.js undoes that.
def row(tri): # from triangle to triangle, over their edges
    edges, beside, done, out = {}, [[] for _ in tri], np.zeros(len(tri), bool), []
    for i, t in enumerate(tri):
        for a, b in ((0, 1), (1, 2), (2, 0)): edges.setdefault((min(t[a], t[b]), max(t[a], t[b])), []).append(i)
    for q in edges.values():
        for i in q: beside[i] += [j for j in q if j != i]
    for i in range(len(tri)):
        todo = [] if done[i] else [i]; done[i] = True
        while todo:
            i = todo.pop(); out.append(i)
            for j in beside[i]:
                if not done[j]: done[j] = True; todo.append(j)
    return tri[out]
of, uv, tri = d['ids'], d['uv'], d['tri']; bald = L[of][tri].max(1) < .06; tri = np.r_[row(tri[~bald]), row(tri[bald])]; k, first = np.unique(tri.ravel(), return_index=True); old = k[np.argsort(first)]; new = np.zeros(len(of), int); new[old] = np.arange(len(old)); of, uv, tri = of[old], uv[old], new[tri]
reach = 4.0; place = lambda p: p * DM - np.array([0, FLOOR * DM, 0]); w = np.round(w4[of] * 255).astype(int); w[:, 0] += 255 - w.sum(1); differ = lambda a: np.r_[a[:1], a[1:] - a[:-1]]
lists = [differ(np.round(np.c_[place(V) / reach, V[:, 0] * 0][of] * 32767).astype('<i2')), differ(np.round(np.c_[N, open_][of] * 127).astype('i1')), differ(np.round(np.clip(uv, 0, 1) * 65535).astype('<u2')), top[of].astype('u1'), w.astype('u1'), differ(np.round(np.c_[G, np.clip(L / 1.2, 0, 1)][of] * 127).astype('i1')), differ(tri.ravel().astype('<u2'))]
head = json.dumps(dict(points=len(of), triangles=len(tri), furred=int((~bald).sum()), reach=reach, bones=[dict(n=b['name'], p=names.index(b['parent']) if b['parent'] else -1, a=np.round(place(b['a']), 4).tolist(), b=np.round(place(b['b']), 4).tolist()) for b in B]), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
data = np.uint32(len(head)).tobytes() + head + b''.join(a.tobytes() for a in lists); packed = gzip.compress(data, 9, mtime=0); open(f'{OUT}/cat.bin', 'wb').write(packed); say(len(of), 'points,', len(tri), 'triangles,', int((~bald).sum()), 'with fur,', len(data), 'bytes, packed', len(packed))
