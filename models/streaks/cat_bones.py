"""The cat's bones: where they are when she stands still, and where the same ones are in the model she is made from, which stands
aslant, looks aside and holds its tail up. In here 1 is 7.1 cm, x goes forward, y up, and z to her right. In the file of the
model y is up as well, and 1 is S times as much."""
import numpy as np
S, UP, SLANT = 2.95, 2.636, np.radians(34)
ramp = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lo = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)

def body(P): # from its file to along its body
    x, y, z = np.asarray(P, float).T; return np.stack([x * np.cos(SLANT) + z * np.sin(SLANT), y, z * np.cos(SLANT) - x * np.sin(SLANT) + .13], -1)

# --- Its head in the file: where the skull sits on the neck, and which way is ahead, up and to its right.
SKULL, MID = np.array([.567, .405, .335]), np.array([.5665, .42, .45]); a, b = np.radians(-.68), np.radians(-5.62)
RIGHT = -np.array([np.cos(a) * np.cos(b), np.sin(b), -np.sin(a) * np.cos(b)]); AHEAD = np.array([np.sin(a), 0, np.cos(a)]); AHEAD -= AHEAD @ RIGHT * RIGHT; AHEAD /= np.linalg.norm(AHEAD); ABOVE = np.cross(RIGHT, AHEAD)
def in_head(P): P = np.asarray(P); return np.stack([(P - SKULL) @ AHEAD, (P - SKULL) @ ABOVE, (P - MID) @ RIGHT], -1)
def mirror(P): P = np.asarray(P); return P - 2 * ((P - MID) @ RIGHT)[..., None] * RIGHT
def over_ear(up, out): return up - (.2 - .82 * (out - .06)) # how far it is above the line that an ear grows from

# --- Here, and there.
TRUNK = [('pelvis', (-1.85, 3.18), (-1.15, 3.28)), ('loin1', (-1.15, 3.28), (-.45, 3.3)), ('loin2', (-.45, 3.3), (.25, 3.27)), ('back1', (.25, 3.27), (.95, 3.24)), ('back2', (.95, 3.24), (1.6, 3.24)), ('chest', (1.6, 3.24), (2.3, 3.28)), ('neck1', (2.3, 3.28), (2.72, 3.5)), ('neck2', (2.72, 3.5), (3.08, 3.8)), ('head', (3.08, 3.8), (4.12, 3.6))]
TAIL = [(-1.95, 3.12), (-2.3, 2.95), (-2.64, 2.79), (-2.95, 2.64), (-3.24, 2.43), (-3.5, 2.18), (-3.77, 1.94), (-4.04, 1.7), (-4.36, 1.47), (-4.93, 1.14)]
HIND = [('thigh', 'pelvis'), ('shin', 'thigh'), ('foot', 'shin'), ('toes', 'foot')], [(-1.42, 2.95, .5), (-.88, 1.78, .56), (-2.08, 1.06, .38), (-1.98, .14, .34), (-1.5, -.03, .34)] # hip, knee, hock, ball, toe
FORE = [('blade', 'chest'), ('arm', 'blade'), ('forearm', 'arm'), ('hand', 'forearm'), ('fingers', 'hand')], [(1.9, 3.4, .34), (2.55, 2.62, .52), (1.92, 1.82, .5), (2.06, .6, .4), (2.2, .12, .37), (2.56, -.03, .37)] # top of the blade, shoulder, elbow, wrist, ball, toe
THERE = dict(
    trunk=[(.2569 * a[0] - .1152, (a[1] - UP) / S, 0) for _, a, _ in TRUNK[:7]] + [(.545, .315, .035), (.657, .405, .091), tuple(body(np.array([[.558, .342, .682]]))[0])],
    tail=[(-.655, .10, .012), (-.735, .225, .026), (-.8, .305, .042), (-.852, .395, .068), (-.893, .475, .097), (-.925, .562, .121), (-.941, .66, .132), (-.927, .76, .118), (-.862, .85, .06), (-.69, .874, -.05)],
    thighR=[(-.48, .106, .17), (-.345, -.32, .2), (-.675, -.58, .232), (-.635, -.85, .29), (-.49, -.905, .316)], thighL=[(-.48, .106, -.17), (-.335, -.32, -.2), (-.63, -.58, -.221), (-.575, -.85, -.265), (-.43, -.905, -.302)],
    bladeR=[(.33, .26, .115), (.54, -.01, .18), (.285, -.3, .163), (.368, -.7, .137), (.405, -.855, .141), (.51, -.905, .144)], bladeL=[(.335, .26, -.115), (.55, -.01, -.2), (.3, -.3, -.222), (.407, -.7, -.205), (.465, -.855, -.188), (.575, -.905, -.185)])
B = []
def add(n, p, a, b, there=((0, 0, 0), (0, 0, 1))): B.append(dict(name=n, parent=p, a=np.array(a, float), b=np.array(b, float), c=np.array(there[0], float), d=np.array(there[1], float)))
for i, (n, a, b) in enumerate(TRUNK): add(n, TRUNK[i - 1][0] if i else None, (*a, 0), (*b, 0), THERE['trunk'][i:i + 2])
for s, q in (('R', 1), ('L', -1)): add('ear' + s, 'head', (3.2, 4.2, .5 * q), (3.32, 4.74, .71 * q)) # of one piece with the head there
for i in range(9): add(f'tail{i}', f'tail{i - 1}' if i else 'pelvis', (*TAIL[i], 0), (*TAIL[i + 1], 0), THERE['tail'][i:i + 2])
for parts, joints in (HIND, FORE):
    for s, q in (('R', 1), ('L', -1)):
        for k, (n, p) in enumerate(parts): a, b = joints[k], joints[k + 1]; add(n + s, p if p in ('pelvis', 'chest') else p + s, (a[0], a[1], a[2] * q), (b[0], b[1], b[2] * q), THERE[parts[0][0] + s][k:k + 2])
names = [b['name'] for b in B]
ix = lambda *q: [names.index(k) for k in q]

def warmth(V, F, use, ends): # how bones hold a skin: as warmth goes from them into the body, which Blender can work out
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); up = lambda p: (p[0], -p[2], p[1]); link = bpy.context.scene.collection.objects.link
    me = bpy.data.meshes.new('cat'); me.from_pydata([up(p) for p in V], [], F.tolist()); me.update(); o = bpy.data.objects.new('cat', me); A = bpy.data.armatures.new('bones'); a = bpy.data.objects.new('bones', A); link(o); link(a)
    bpy.context.view_layer.objects.active = a; bpy.ops.object.mode_set(mode='EDIT')
    for b in use: e = A.edit_bones.new(b['name']); e.head, e.tail = up(b[ends[0]]), up(b[ends[1]])
    for b in use:
        if b['parent']: A.edit_bones[b['name']].parent = A.edit_bones[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    W = np.zeros((len(V), len(B)))
    for v in me.vertices:
        for k in v.groups:
            q = o.vertex_groups[k.group].name
            if q in names: W[v.index, names.index(q)] = k.weight
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)

class Skin: # what is next to what
    def __init__(s, V, F):
        s.F, s.n = F, len(V); E = np.unique(np.sort(np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1), axis=0); s.both = np.r_[E, E[:, ::-1]]; s.many = np.bincount(s.both[:, 0], minlength=s.n)[:, None]
        s.far = np.linalg.norm(V[s.both[:, 0]] - V[s.both[:, 1]], axis=1); s.ref = np.zeros(s.n, int); most = np.zeros(s.n)
        for (i, j), q in zip(s.both, s.far):
            if q > most[i]: most[i] = q; s.ref[i] = j
    def smooth(s, X, times, much, where=1): # what is next to each other gets alike
        for _ in range(times): Q = np.stack([np.bincount(s.both[:, 0], X[s.both[:, 1], k], s.n) for k in range(X.shape[1])], 1); X = X + (Q / s.many - X) * much * where
        return X
    def near(s, least): # each point as the mean of those around it
        from scipy.sparse import csr_matrix
        k = 1 / np.maximum(s.far, least); k /= np.bincount(s.both[:, 0], k, s.n)[s.both[:, 0]]; return csr_matrix((k, (s.both[:, 0], s.both[:, 1])), (s.n, s.n))
    def out(s, V): # which way it faces
        f = np.cross(V[s.F[:, 1]] - V[s.F[:, 0]], V[s.F[:, 2]] - V[s.F[:, 0]]); m = np.stack([np.bincount(s.F.ravel(), np.repeat(f[:, k], 3), s.n) for k in range(3)], 1); return m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12)
    def ways(s, V): # how it is turned in each point
        m = s.out(V); t = V[s.ref] - V; t -= m * (t * m).sum(1, keepdims=True); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12); return np.stack([t, m, np.cross(t, m)], 2)

# --- Cong's cat has large, round eyes. In the model they lie deep in their sockets, so what is between the lids is moved out, to a dome that
# begins where the lids are. `at` in dm, as on the page, where EYE is the middle of one and HALF half as wide as it is (cat-draw.js).
EYE, HALF, DOME = np.array([2.6457, 2.8612, .2013]), .083, .16
def round_eyes(at):
    at = at.copy()
    for s in (1, -1):
        ahead, side = np.array([.9901, .0436, .1339 * s]), np.array([-.134, 0, .991 * s]); up = np.array([0, 1, 0]) - ahead * ahead[1]; up /= np.linalg.norm(up)
        q = at - EYE * [1, 1, s]; x, y, deep = q @ side / HALF, q @ up / HALF, q @ ahead / HALF; r = np.hypot(x, y); face = (at[:, 0] > 2.4) & (deep > -1) & (r < 1.6)
        rim = face & (r > 1.05) & (r < 1.35); a, b, c = np.linalg.lstsq(np.c_[x, y, np.ones(len(x))][rim], deep[rim], rcond=None)[0] # the plane that the lids lie in
        t = np.clip((r - .95) / .45, 0, 1); w = np.where(face, 1 - t * t * (3 - 2 * t), 0); at += (w * (a * x + b * y + c + DOME * np.maximum(1 - r * r, 0) - deep) * HALF)[:, None] * ahead
    return at
