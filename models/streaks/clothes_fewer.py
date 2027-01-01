"""The same net with fewer points: those that are missed the least in all the shapes it gets go first. What is left are some of the same points."""
import heapq, numpy as np
def fewer(faces, sides, shapes, most):
    """sides: on which part of the picture each face is, as a point on the cut between them has to stay there. shapes: where the points are, for each of them, m.
    Gives which points are left, and the faces, with the numbers they had before, and their sides"""
    F = [list(map(int, q)) for q in faces]; side = list(map(int, sides)); P = np.asarray(shapes, float).transpose(1, 0, 2); N, K = P.shape[:2]; of = [set() for _ in range(N)]
    for n, q in enumerate(F):
        for v in q: of[v].add(n)
    def key(a, b): return (a, b) if a < b else (b, a)
    edges = {}
    for n, q in enumerate(F):
        for a, b in zip(q, q[1:]+q[:1]): edges.setdefault(key(a, b), []).append(n)
    rim = {e for e, n in edges.items() if len(n) == 1}; cut = {e for e, n in edges.items() if len(n) == 2 and side[n[0]] != side[n[1]]}; onRim, onCut = {v for e in rim for v in e}, {v for e in cut for v in e}
    Q = np.zeros((N, K, 4, 4))
    def plane(n, p, much): q = np.concatenate([n, -(n*p).sum(-1, keepdims=True)], -1); return q[:,:,None]*q[:,None,:]*much
    for q in F:
        a, b, c = P[q]; n = np.cross(b-a, c-a); size = np.linalg.norm(n, axis=1, keepdims=True); n = n/np.maximum(size, 1e-12); add = plane(n, a, (size/2)[:,:,None])
        for v in q: Q[v] += add
    for e in rim | cut: # the line of an edge stays where it is
        n = edges[e][0]; a, b = P[e[0]], P[e[1]]; q = F[n]; w = np.cross(P[q[1]]-P[q[0]], P[q[2]]-P[q[0]]); w /= np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-12); m = np.cross(b-a, w); far = np.linalg.norm(m, axis=1, keepdims=True); m /= np.maximum(far, 1e-12); add = plane(m, a, (far*far*(3 if e in rim else .6))[:,:,None]); Q[e[0]] += add; Q[e[1]] += add
    def around(v): return {u for n in of[v] for u in F[n]}-{v}
    def cost(v, u): p = np.c_[P[u], np.ones(K)]; return float(np.einsum('ki,kij,kj->', p, Q[v], p))+1e-6*float(((P[u]-P[v])**2).sum())
    def may(v, u):
        e = key(v, u)
        if v in onRim and e not in rim or v in onCut and e not in cut or v in onRim and v in onCut: return False
        return len(around(v) & around(u)) == (1 if e in rim else 2)
    def best(v):
        all_ = [(cost(v, u), u) for u in around(v) if may(v, u)]; return min(all_) if all_ else None
    heap = []; version = [0]*N
    def ask(v):
        version[v] += 1; b = best(v)
        if b: heapq.heappush(heap, (b[0], v, b[1], version[v]))
    for v in range(N): ask(v)
    left = {v for v in range(N) if of[v]}; refused = 0
    while len(left) > most and heap:
        c, v, u, k = heapq.heappop(heap)
        if k != version[v] or v not in left or u not in left: continue
        ok = True
        for n in of[v]:
            q = F[n]
            if u in q: continue
            a, b = (P[[u if w == v else w for w in q]], P[q]); na, nb = np.cross(a[1]-a[0], a[2]-a[0]), np.cross(b[1]-b[0], b[2]-b[0]); la, lb = np.linalg.norm(na, axis=1), np.linalg.norm(nb, axis=1)
            long = max(np.linalg.norm(a[0]-a[1], axis=1).max(), np.linalg.norm(a[1]-a[2], axis=1).max(), np.linalg.norm(a[2]-a[0], axis=1).max())
            if ((na*nb).sum(1) < .15*la*lb).any() or (la < .1*long*long).any(): ok = False; break
        if not ok:
            others = sorted((cost(v, w), w) for w in around(v) if w != u and may(v, w)); version[v] += 1; refused += 1
            if others and refused < 20000: heapq.heappush(heap, (others[0][0]*1.5+1e-6, v, others[0][1], version[v]))
            continue
        near = around(v)
        for n in list(of[v]):
            q = F[n]
            if u in q:
                for w in q: of[w].discard(n)
                F[n] = None
            else: F[n] = [u if w == v else w for w in q]; of[u].add(n); of[v].discard(n)
        for kind in (rim, cut):
            for e in [e for e in kind if v in e] if (v in onRim if kind is rim else v in onCut) else []:
                kind.discard(e); w = e[0] if e[1] == v else e[1]
                if w != u: kind.add(key(u, w))
        Q[u] += Q[v]; left.discard(v)
        for w in near:
            if w in left: ask(w)
    keep = [n for n, q in enumerate(F) if q is not None]; return np.array(sorted(left)), np.array([F[n] for n in keep]), np.array([side[n] for n in keep])
