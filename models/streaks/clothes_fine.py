"""The net of a garment that computers get: an even one of few points, and the finer, round one that they draw over it (solid/dress.js in home-streaks does the same, in the same order)."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix

def even(points, faces, size, times=12):
    """the same surface, of triangles whose sides are all about as long as that"""
    import pymeshlab
    m = pymeshlab.MeshSet(); m.add_mesh(pymeshlab.Mesh(points, faces)); m.meshing_isotropic_explicit_remeshing(targetlen=pymeshlab.PureValue(size), iterations=times); one = m.current_mesh(); return one.vertex_matrix().copy(), one.face_matrix().astype(int)
def edges_of(faces):
    e = np.sort(np.r_[faces[:,[0,1]], faces[:,[1,2]], faces[:,[2,0]]], 1); return np.unique(e, axis=0, return_counts=True)
def ways(points, faces):
    """which way the cloth faces at each of its points"""
    t = points[faces]; n = np.cross(t[:,1]-t[:,0], t[:,2]-t[:,0]); out = np.zeros_like(points); [np.add.at(out, faces[:,k], n) for k in range(3)]; return out/np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-15)

def finer(faces, points):
    """One time finer: each triangle is cut in four, and all of it gets round on the way (Loop). Gives the triangles, and what each of the new points is made of, as a matrix: first the ones that there were, and then
    one in the middle of each side, in the order in which these come."""
    sides, ends, over, middle = {}, [], [], []
    for a, b, c in faces.tolist():
        row = []
        for p, q, r in ((a, b, c), (b, c, a), (c, a, b)):
            k = (min(p, q), max(p, q))
            if k not in sides: sides[k] = len(ends); ends.append(k); over.append([])
            over[sides[k]].append(r); row.append(points+sides[k])
        middle.append(row)
    f, m = np.asarray(faces), np.array(middle); out = np.empty((len(f)*4, 3), int); out[0::4] = np.c_[f[:,0], m[:,0], m[:,2]]; out[1::4] = np.c_[f[:,1], m[:,1], m[:,0]]; out[2::4] = np.c_[f[:,2], m[:,2], m[:,1]]; out[3::4] = m
    among, rim, I, J, W = [[] for _ in range(points)], [[] for _ in range(points)], [], [], []
    for (a, b), o in zip(ends, over):
        among[a].append(b); among[b].append(a)
        if len(o) == 1: rim[a].append(b); rim[b].append(a)
    for v in range(points):
        some, much = (among[v], .1875 if len(among[v]) == 3 else .375/max(len(among[v]), 1)) if not rim[v] else (rim[v] if len(rim[v]) == 2 else [], .125); I += [v]*(len(some)+1); J += [v, *some]; W += [1-much*len(some)]+[much]*len(some)
    for n, ((a, b), o) in enumerate(zip(ends, over)): c, d = o[:2] if len(o) > 1 else (a, b); I += [points+n]*4; J += [a, b, c, d]; W += [.375, .375, .125, .125]
    return out, csr_matrix((W, (I, J)), shape=(points+len(ends), points))
class Round:
    """the finest net over an even one, two times finer. S: what each of its points is made of"""
    def __init__(s, faces, points): one, a = finer(faces, points); s.faces, b = finer(one, a.shape[0]); s.S = b@a
    def __call__(s, points): at = s.S@points; return at, ways(at, s.faces)

def closest(p, a, b, c):
    """how much each corner of a triangle counts at the place on it that is the nearest (Christer Ericson)"""
    dot = lambda x, y: (x*y).sum(1); part = lambda x, y: x/np.where(np.abs(y) < 1e-30, 1, y); ab, ac = b-a, c-a; d1, d2, d3, d4, d5, d6 = dot(ab, p-a), dot(ac, p-a), dot(ab, p-b), dot(ac, p-b), dot(ab, p-c), dot(ac, p-c)
    va, vb, vc = d3*d6-d5*d4, d5*d2-d1*d6, d1*d4-d3*d2; v, w = part(vb, va+vb+vc), part(vc, va+vb+vc); out = np.c_[1-v-w, v, w]; zero = v*0
    for on, where in (((va <= 0) & (d4 >= d3) & (d5 >= d6), lambda: (t := part(d4-d3, d4-d3+d5-d6), np.c_[zero, 1-t, t])[1]), ((vb <= 0) & (d2 >= 0) & (d6 <= 0), lambda: (t := part(d2, d2-d6), np.c_[1-t, zero, t])[1]), ((vc <= 0) & (d1 >= 0) & (d3 <= 0), lambda: (t := part(d1, d1-d3), np.c_[1-t, t, zero])[1]),
        ((d6 >= 0) & (d5 <= d6), lambda: np.c_[zero, zero, zero+1]), ((d3 >= 0) & (d4 <= d3), lambda: np.c_[zero, zero+1, zero]), ((d1 <= 0) & (d2 <= 0), lambda: np.c_[zero+1, zero, zero])): out[on] = where()[on]
    return out
class Nearest:
    """the nearest place on a net: on which of its triangles that is, and how much each corner of it counts there"""
    def __init__(s, points, faces): s.at, s.faces = np.asarray(points, float)[faces], faces; s.tree = cKDTree(s.at.mean(1)); s.out = np.cross(s.at[:,1]-s.at[:,0], s.at[:,2]-s.at[:,0])
    def __call__(s, p, way=None):
        """way: how each of the places faces. Then it isn't on what faces the other way, as a sleeve does that hangs next to it"""
        _, near = s.tree.query(p, k=min(40 if way is None else 200, len(s.at))); least, on, much = np.full(len(p), np.inf), np.zeros(len(p), int), np.zeros((len(p), 3))
        for t in near.T: w = closest(p, *s.at[t].transpose(1, 0, 2)); far = ((p-(s.at[t]*w[:,:,None]).sum(1))**2).sum(1)+(0 if way is None else (s.out[t]*way).sum(1) < 0); better = far < least; least[better], on[better], much[better] = far[better], t[better], w[better]
        return on, much
def taken(values, faces, on, much): return (np.asarray(values, float)[faces[on]]*much[:,:,None]).sum(1)

def frames(points, out, faces, on, much):
    """places on a net, and three ways there: along the first side of its triangle, across that, and up"""
    t = points[faces[on]]; up = taken(out, faces, on, much); up /= np.linalg.norm(up, axis=1, keepdims=True); one = t[:,1]-t[:,0]; one = one-up*(one*up).sum(1, keepdims=True); one /= np.linalg.norm(one, axis=1, keepdims=True); return (t*much[:,:,None]).sum(1), np.stack([one, np.cross(up, one), up], 1)
