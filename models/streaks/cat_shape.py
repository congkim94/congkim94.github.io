"""The cat's shape: python cat_shape.py <model.glb> <folder>. Writes shape.npz and fur.npy for cat_body.py and cat_coat.py.
The model is "Orange Tabby Cat: Textured Pet" by itzKiiro (CC BY 4.0, see README.md). Here it loses its whiskers and its loose
spikes of fur, gets fewer and more even triangles, stands straight, and its picture is laid out anew, with most room for the face."""
import bpy, sys, os, io, json, struct, time, numpy as np, multiprocessing as mp
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cat_bones import *
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.sparse import identity
from skimage.measure import marching_cubes
import pymeshlab, xatlas
SRC, OUT = sys.argv[-2:]; t0 = time.time(); N = 2048
say = lambda *a: print(round(time.time() - t0), *a, flush=True)
tree_of = lambda V, F: BVHTree.FromPolygons([tuple(v) for v in V], F.tolist())
turned = lambda V, F: np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

# --- The file. What the seams of its picture cut apart is one again in V and F.
b = open(SRC, 'rb').read(); k = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + k]); start = 28 + k
def read(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; w = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    return np.frombuffer(b, {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], a['count'] * w, start + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, w)
part = J['meshes'][0]['primitives'][0]; P, UV = read(part['attributes']['POSITION']).astype(float), read(part['attributes']['TEXCOORD_0']).astype(float); T = read(part['indices']).reshape(-1, 3).astype(int)
v = J['bufferViews'][J['images'][J['textures'][J['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]; picture = np.asarray(Image.open(io.BytesIO(b[start + v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB')).astype(np.float32) / 255
picture = np.where(picture <= .04045, picture / 12.92, ((picture + .055) / 1.055) ** 2.4).astype(np.float32)
V, inv = np.unique(np.round(P, 6), axis=0, return_inverse=True); F = inv.ravel()[T]; tree = tree_of(V, F)

# --- Its skin without whiskers and spikes: what is thinner than 2r goes, as everything is made thinner by r and thicker again.
# Only its ears stay as they are. Its right one is bent at the tip, so it is made like the left one.
h, r = .0058, .0125; low = V.min(0) - .05; dim = np.ceil((V.max(0) + .05 - low) / h).astype(int); side = [low[k] + h * np.arange(dim[k], dtype=np.float32) for k in range(3)]
def dots(V, F, step): # points all over it
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; i = np.repeat(np.arange(len(F)), np.maximum(np.ceil(np.linalg.norm(turned(V, F), axis=1) / 2 / step ** 2 * 1.6).astype(int), 1)); g = np.random.default_rng(1); u, v = g.random(len(i)), g.random(len(i)); m = u + v > 1; u[m], v[m] = 1 - u[m], 1 - v[m]
    return np.r_[V, a[i] + (b[i] - a[i]) * u[:, None] + (c[i] - a[i]) * v[:, None]]
def distance(V, F, inside, exact): # from everywhere to this skin, less than 0 inside. exact: where it has to be, not only about
    P = dots(V, F, h * 1.2); i = tuple(np.clip(np.round((P - low) / h).astype(int), 0, dim - 1).T); off = np.ones(dim, bool); at = np.zeros((*dim, 3), np.float32); off[i] = False; at[i] = P; j = distance_transform_edt(off, return_distances=False, return_indices=True); d = np.zeros(dim, np.float32)
    for k in range(3): d += (at[j[0], j[1], j[2], k] - side[k].reshape([-1 if q == k else 1 for q in range(3)])) ** 2
    d = np.sqrt(d); d[inside] *= -1; t = tree_of(V, F)
    for mid in exact:
        for q in zip(*np.where(np.abs(np.abs(d) - mid) < .0095)): d[q] = np.sign(d[q]) * t.find_nearest(Vector((side[0][q[0]], side[1][q[1]], side[2][q[2]])))[3]
    return d
inside = np.zeros(dim, bool)
for i in range(dim[0]):
    for k in range(dim[2]):
        o, hits = Vector((side[0][i] + 3.1e-5, low[1] - .01, side[2][k] + 1.7e-5)), []
        while (q := tree.ray_cast(o, Vector((0, 1, 0))))[0] is not None: hits.append(q[0][1]); o = Vector((o[0], q[0][1] + 1e-6, o[2]))
        for a, c in zip(hits[::2], hits[1::2]): inside[i, (side[1] > a) & (side[1] < c), k] = True
d = distance(V, F, inside, (r, 0)); E, Ef, _, _ = marching_cubes(d, -r); bare = distance(E * h + low, Ef, d <= -r, (r,)) - r
X, Y, Z = np.meshgrid(*side, indexing='ij', sparse=True); ear = np.maximum(np.maximum(ramp(Y, .555, .6) * (1 - ramp(X, .41, .46)), ramp(Y, .485, .515) * (1 - ramp(X, .365, .385))), np.maximum(ramp(Y, .555, .6) * ramp(X, .63, .68), ramp(Y, .425, .455) * ramp(X, .785, .81))) * ramp(Z, -.1, 0)
d = gaussian_filter(np.minimum(bare, (d - .0035) * ear + (1 - ear) * .05), .8)
box = tuple(slice(*np.clip(((np.array(q) - low[k]) / h).astype(int), 0, dim[k])) for k, q in enumerate(((.2, .62), (.42, .8), (0, .62)))); Q = np.stack(np.meshgrid(*[np.arange(q.start, q.stop) for q in box], indexing='ij'), -1) * h + low
bent = lambda P: (lambda q: ramp(over_ear(q[..., 1], q[..., 2]), -.02, .03) * ramp(q[..., 2], .045, .075))(in_head(P))
m = bent(Q); d[box] = d[box] * (1 - m) + m * map_coordinates(d, np.moveaxis((mirror(Q) - low) / h, -1, 0), order=1, mode='nearest')
D, Df, _, _ = marching_cubes(d, 0); D = D * h + low
if np.einsum('ij,ij->i', D[Df[:, 0]], turned(D, Df)).sum() < 0: Df = Df[:, ::-1]
say('its skin', len(D), 'points')

# --- Fewer triangles: of one size on the body, where it bends, and in the face as many as its shape needs.
s = pymeshlab.MeshSet(verbose=False); s.add_mesh(pymeshlab.Mesh(D, Df)); size = pymeshlab.PureValue; head = '(y0>.2 && x0>.2 && z0>.02 && (z0>.3 || y0>.5))'
def even(where, edge, times=8): s.compute_selection_by_condition_per_face(condselect=where); s.meshing_isotropic_explicit_remeshing(iterations=times, targetlen=size(edge), selectedonly=True, checksurfdist=False, featuredeg=70)
even(f'({head}==0) && ((y0<-.8)==0)', .043); even('(y0<-.4 && y0>-.8)', .036, 4); even('(y0<-.8)', .0215)
s.compute_selection_by_condition_per_face(condselect=head); s.meshing_decimation_quadric_edge_collapse(targetfacenum=7000, selected=True, preserveboundary=True, preservenormal=True, optimalplacement=True, qualitythr=.45, planarquadric=True, planarweight=.0004); s.meshing_remove_duplicate_vertices(); s.meshing_remove_null_faces()
V0, F0 = s.current_mesh().vertex_matrix(), s.current_mesh().face_matrix().astype(int); n = len(V0); say(n, 'points', len(F0), 'triangles')

# --- It is put the way she stands. Each bone goes to its place and takes the skin along, and then the small shapes are put back.
V1 = body(V0); H = in_head(V0); use = [q for q in B if not q['name'].startswith('ear')]; W = warmth(V1, F0, use, 'cd'); net = Skin(V1, F0); hd = names.index('head')
def least(a, b): a, b = unit(a), unit(b); v = np.cross(a, b); K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + a @ b) # the shortest turn from a to b
ahead = np.stack([AHEAD, ABOVE, RIGHT]) @ (body(np.eye(3)) - body(np.zeros((1, 3)))); q = Matrix(ahead.tolist()).to_quaternion(); some = lambda t: np.array(q.__class__((1, 0, 0, 0)).slerp(q, t).to_matrix())
M, turns = np.zeros((len(B), 3, 4)), {}
for o in use:
    k, there, here = o['name'], o['d'] - o['c'], o['b'] - o['a']; longer = 1 if k in ('head', 'neck1', 'neck2') else np.linalg.norm(here) / np.linalg.norm(there) / S; before = turns.get(o['parent'], np.eye(3)) if o['parent'] not in ('pelvis', 'chest') and k not in ('loin1', 'loin2', 'back1', 'back2', 'chest') else np.eye(3)
    R = {'head': ahead, 'neck1': some(.27), 'neck2': some(.66)}[k] if k in ('head', 'neck1', 'neck2') else least(before @ there, here) @ before; turns[k] = R; e = unit(there); L = R @ (np.eye(3) + (longer - 1) * np.outer(e, e)) * S
    M[names.index(k)] = np.c_[L, (o['a'] + o['b']) / 2 - L @ ((o['c'] + o['d']) / 2) if k in ('neck1', 'neck2') else o['a'] - L @ o['c']]
firm = ramp(H[:, 0] + .55 * H[:, 1], -.02, .1) * ramp(H[:, 1], -.33, -.2) * np.maximum(ramp(H[:, 0], -.02, .08), ramp(H[:, 1], .02, .09)) # its head keeps its shape
W = net.smooth(W, 14, .5, ((1 - firm) * ramp(V1[:, 0], .3, .45) * ramp(V1[:, 1], -.05, .1))[:, None]); W = net.smooth(W, 5, .5, ramp(V1[:, 1], -.6, -.4)[:, None]); W *= 1 - firm[:, None]; W[:, hd] += firm; W /= W.sum(1, keepdims=True)
V2 = np.einsum('vb,bij,vj->vi', W, M, np.c_[V1, np.ones(n)]); half = identity(n) * .5 + net.near(.008) * .5
def calm(X):
    for _ in range(14): X = half @ X
    return X
c0, c1 = calm(V1), calm(V2); V2 = V2 * firm[:, None] + (1 - firm[:, None]) * (c1 + np.einsum('vij,vj->vi', net.ways(c1), np.einsum('vji,vj->vi', net.ways(c0), V1 - c0) * S))
for q in (V2[:, 0] < 0, V2[:, 0] > 0): # each paw stands on the floor
    for s in (V2[:, 2] < 0, V2[:, 2] > 0): q_ = q & s & (V2[:, 1] < 1.2) & (V2[:, 0] > -2.6); V2[q_, 1] += (-.152 - V2[q_, 1].min()) * (1 - ramp(V2[q_, 1], .25, 1.1))
say('stands straight')

# --- Where each part of the skin lies in the picture. The face is one piece, spread out around the middle of the head.
Nr = net.out(V2); c = H[F0].mean(1); f = unit(turned(V2, F0)); ears = (c[:, 1] > .135) & (np.abs(c[:, 2]) > .085); face = (c[:, 0] > .05) & (c[:, 1] > -.21) & (c[:, 1] < .19) & ~ears & (np.abs(c[:, 2]) < .2) & (f[:, 0] > .02)
beside, edges = [[] for _ in F0], {}
for i, t in enumerate(F0):
    for x, y in ((0, 1), (1, 2), (2, 0)): edges.setdefault((min(t[x], t[y]), max(t[x], t[y])), []).append(i)
for q in edges.values():
    if len(q) == 2: beside[q[0]].append(q[1]); beside[q[1]].append(q[0])
def whole(ok, i): # what hangs together with this one
    on, todo = np.zeros(len(F0), bool), [i]; on[i] = True
    while todo:
        for j in beside[todo.pop()]:
            if ok[j] and not on[j]: on[j] = True; todo.append(j)
    return on
nose = lambda ok: int(np.argmax(np.where(ok, c[:, 0], -9)))
face = whole(face, nose(face)); face |= ~whole(~face, int(np.argmin(np.where(face, 9, c[:, 0])))) # without holes in it
a, e = np.arctan2(H[:, 2], H[:, 0] + .03), np.arctan2(H[:, 1] + .02, np.hypot(H[:, 0] + .03, H[:, 2])); flat = np.stack([a * np.cos(e * .8), -e], 1) * .27 * S; q = flat[F0]; area = (q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 2, 0] - q[:, 0, 0]) * (q[:, 1, 1] - q[:, 0, 1]); face &= area * np.sign(np.median(area[face])) > 1e-7; face = whole(face, nose(face)); ears &= ~face
def pieces(on, cost, room):
    ids, i = np.unique(F0[on], return_inverse=True); a = xatlas.Atlas(); a.add_mesh(V2[ids].astype(np.float32), i.reshape(-1, 3).astype(np.uint32), Nr[ids].astype(np.float32)); o = xatlas.ChartOptions(); o.max_cost, o.normal_deviation_weight, o.roundness_weight, o.straightness_weight, o.max_iterations = cost, .9, .01, 5., 5; w = xatlas.PackOptions(); w.texels_per_unit, w.padding = 100, 4; a.generate(o, w); m, i, u = a[0]
    return ids[m], i.astype(np.uint32), (u * np.array([a.width, a.height]) / 100 * room).astype(np.float32)
ids, i = np.unique(F0[face], return_inverse=True); all_ = [(ids, i.reshape(-1, 3).astype(np.uint32), (flat[ids] * 2.3).astype(np.float32)), pieces(ears, 12., 1.7), pieces(~face & ~ears, 9., 1.)]; small, large = 50., 140.
for _ in range(9): # as large as fits
    a, w = xatlas.Atlas(), xatlas.PackOptions(); [a.add_uv_mesh(u, i) for _, i, u in all_]; w.resolution, w.padding, w.bilinear, w.texels_per_unit = N // 2, 5, True, (small + large) / 2; a.generate(xatlas.ChartOptions(), w)
    if a.atlas_count == 1 and max(a.height, a.width) <= N // 2: small, best = w.texels_per_unit, a
    else: large = w.texels_per_unit
ids, uv, tri = [], [], []
for k in range(3): m, i, u = best[k]; tri.append(i.astype(int) + sum(map(len, ids))); ids.append(all_[k][0][m]); uv.append(u * np.array([best.width, best.height]) / (N // 2))
ids, uv, tri = map(np.concatenate, (ids, uv, tri)); say('picture:', best.chart_count, 'pieces,', len(ids), 'points')

# --- Every dot of the new picture: in which triangle it is, and where in that.
of, bary = -np.ones((N, N), np.int32), np.zeros((N, N, 3), np.float32)
for t, (a, b, c) in enumerate((uv * N - .5)[tri]):
    x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1, N - 1); den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(den) < 1e-9: continue
    X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); l0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den; l1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den; least_ = np.minimum(np.minimum(l0, l1), 1 - l0 - l1); m = least_ >= -.6 / np.sqrt(abs(den)); q = Y[m], X[m]; ok = (of[q] < 0) | (least_[m] >= 0); q = q[0][ok], q[1][ok]; of[q] = t; bary[q] = np.stack([l0[m], l1[m], 1 - l0[m] - l1[m]], 1)[ok]

# --- Its fur, from the old picture: from the nearest place that is no spike, and in the face from what is seen from the front.
thick = np.array([(lambda q: 9 if q[0] is None else q[3])(tree.ray_cast(Vector(p - m * 1e-4), Vector(-m), 2.)) for p, m in zip(V, unit(Skin(V, F).out(V)))]); mid = P[T].mean(1); fine = np.where((thick[F].min(1) > .022) | ((mid[:, 1] > .6) & (mid[:, 2] > 0) & (mid[:, 0] > .2)))[0]; smooth_ = tree_of(P, T[fine]); g = unit(turned(P, T)); size_ = picture.shape[0]
yy, xx = np.where(of >= 0); corners = V0[ids][tri[of[yy, xx]]]; at = (bary[yy, xx][:, :, None] * corners).sum(1); way = unit(np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])); q = (bent(at) > .5) & (np.abs(at - (.41, .61, .31)) < (.21, .19, .31)).all(1); at[q] = mirror(at[q]); way[q] -= 2 * (way[q] @ RIGHT)[:, None] * RIGHT; q = in_head(at); front = (q[:, 0] > .12) & (np.abs(q[:, 1]) < .17) & (way @ AHEAD > .3)
def fur(i):
    p = Vector(at[i]); q = smooth_.ray_cast(Vector(at[i] + AHEAD * .02), Vector(-AHEAD), .045) if front[i] else (None,)
    if q[0] is None or g[fine[q[2]]] @ AHEAD < .05:
        q = smooth_.find_nearest(p)
        if g[fine[q[2]]] @ way[i] < .1: # that is the other side of an ear, or of a fold
            others = [o for o in smooth_.find_nearest_range(p, min(max(q[3] * 3, .03), .05)) if g[fine[o[2]]] @ way[i] > .3]; q = min(others, key=lambda o: o[3]) if others else q
    t = T[fine[q[2]]]; a, b, c = P[t]; u, v, w = b - a, c - a, np.array(q[0]) - a; uu, uv_, vv, wu, wv = u @ u, u @ v, v @ v, w @ u, w @ v; den = max(uu * vv - uv_ ** 2, 1e-18); y, z = (vv * wu - uv_ * wv) / den, (uu * wv - uv_ * wu) / den; w = np.clip([1 - y - z, y, z], 0, 1); x, y = (w / w.sum() @ UV[t]) * size_ - .5
    x0, y0 = int(np.floor(x)), int(np.floor(y)); fx, fy = x - x0, y - y0; x0, x1, y0, y1 = np.clip([x0, x0 + 1, y0, y0 + 1], 0, size_ - 1); return (picture[y0, x0] * (1 - fx) + picture[y0, x1] * fx) * (1 - fy) + (picture[y1, x0] * (1 - fx) + picture[y1, x1] * fx) * fy
def furs(part): return np.array([fur(i) for i in part], np.float32)
with mp.get_context('fork').Pool(4) as pool: colors = np.concatenate(pool.map(furs, np.array_split(np.arange(len(at)), 64)))
j = distance_transform_edt(of < 0, return_distances=False, return_indices=True); new = np.zeros((N, N, 3), np.float32); new[yy, xx] = colors; new = new[j[0], j[1]]; say('its fur')
# What is left of its whiskers on its cheeks goes: (to its right, up), how large, and how far it is turned.
Q = np.full((N, N, 3), 9.); Q[yy, xx] = (bary[yy, xx][:, :, None] * H[ids][tri[of[yy, xx]]]).sum(1)
for (x, y), a, c, k in (((.1423, -.1618), .013, .027, 0), ((-.127, -.1153), .019, .026, -.66), ((.1024, -.1347), .035, .0125, .27), ((-.1058, -.1384), .035, .0125, -.27)):
    dx, dy = Q[..., 2] - x, Q[..., 1] - y; q = ((dx * np.cos(k) + dy * np.sin(k)) / a) ** 2 + ((dy * np.cos(k) - dx * np.sin(k)) / c) ** 2 + 9 * (Q[..., 0] < .05); i, k = np.where(q < 1); box = np.s_[i.min() - 60:i.max() + 60, k.min() - 60:k.max() + 60]; w = (q[box] >= 1).astype(np.float32); fill = np.stack([gaussian_filter(new[box][..., m] * w, 11) / np.maximum(gaussian_filter(w, 11), 1e-3) for m in range(3)], 2); w = ramp(-q[box], -1.3, -.7)[..., None]; new[box] = new[box] * (1 - w) + fill * w
np.save(f'{OUT}/fur.npy', new.astype(np.float16)); np.savez(f'{OUT}/shape.npz', V=V2, F=F0, N=Nr, H=H, firm=firm, ids=ids, uv=uv, tri=tri, of=of, bary=bary); say('done')
