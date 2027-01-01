"""Clothes for the page: their net, how they fall, and a picture of their cloth.
OUT=<folder with all that the other steps made> python clothes_pack.py <what> <folder for the pictures>. Writes cloth-<what>.bin and cloth-<what>.webp"""
import sys, os, json, gzip, struct, math, numpy as np
from PIL import Image
from clothes import CLOTHES
from clothes_net import *
from rounds import rounds
what, out = sys.argv[1:3]; src = os.environ['OUT']; it = CLOTHES[what]; falls = range(len(it['falls'])); color, lining, MOST, RIM = (it['looks'][k] for k in ('color', 'lining', 'points', 'rim')); STEP = .0025; LIGHT = 64 # m, and how the light is kept: the square root of it times that
z = np.load(f'{src}/{what}_skin.npz'); f, uv, sheet = z['faces'], z['uv'], z['lit']; kept = np.load(f'{src}/hang.npz'); hang = Net(f, len(kept['rest'])).calm(kept['falls'][-1].astype(float), RIM); N = len(hang); net = Net(f, N); H, W = sheet.shape[:2]

# --- The picture of its cloth: what Blender saw there, without the light that fell on it
def over(uv, values):
    """a value of each corner, over the picture"""
    full = np.full((H, W), np.nan)
    for q, v in zip(uv*(W, H), values):
        q = np.c_[q[:,0], H-q[:,1]]; lo, hi = np.maximum(np.floor(q.min(0)).astype(int), 0), np.ceil(q.max(0)).astype(int)+1; X, Y = np.meshgrid(np.arange(lo[0], min(hi[0], W))+.5, np.arange(lo[1], min(hi[1], H))+.5); a, b, c = q; d = (b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d) < 1e-9: continue
        k = ((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d; l = ((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d; m = 1-k-l; on = (k > -.05) & (l > -.05) & (m > -.05); full[(Y[on]-.5).astype(int), (X[on]-.5).astype(int)] = (k*v[0]+l*v[1]+m*v[2])[on]
    return full
from scipy import ndimage as nd; from scipy.optimize import least_squares
lit = lambda name: net.even(np.load(f'{src}/{name}.npz')['lit'][0], .5, 2)[:,0]
apart, inside = lit('lit_apart'), lit('lit_inside'); hangs = lit('lit_hang'); lies = [net.even(np.load(f'{src}/lit_{one}.npz')['lit'][-1], .5, 2)[:,0] for one in falls]; ref = float(np.mean([np.percentile(q, 62) for q in lies])); # how much light it gets as it lies there, where it is seen from above
even = lambda q: q*np.clip(.95*ref/np.percentile(q, 62), 1, 2.4); hangs = even(hangs) # upright it gets less, but it shouldn't change its color on its way down
L = over(uv, apart[f]); hole = np.isnan(L); near = nd.distance_transform_edt(hole, return_distances=False, return_indices=True); L = L[tuple(near)]
cloth = sheet[...,:3]/np.maximum(L, np.median(apart)*.25)[...,None]*ref; far = nd.distance_transform_edt(hole); cloth = np.where((far > 9)[...,None], np.median(cloth[~hole], 0), cloth)
def shown(c): # as Blender shows it: AgX, punchy. The same is in stage.js
    c = c@np.array([[.842479,.042328,.042376],[.078434,.878469,.078434],[.079224,.079166,.879143]]); c = np.clip((np.log2(np.maximum(c, 1e-6))+12.47393)/16.5, 0, 1); s, q = c*c, c**4
    c = np.maximum(15.5*q*s-40.14*q*c+31.96*q-6.868*s*c+.4298*s+.1191*c-.00232, 0)**1.35; l = (c@(.2126,.7152,.0722))[...,None]; return np.clip((l+1.4*(c-l))@np.array([[1.196879,-.052897,-.052972],[-.098021,1.151903,-.098043],[-.09903,-.098961,1.151074]]), 0, 1)
rgb = lambda color: np.array(color)/255
mid = np.median(cloth[~hole], 0); LUM = np.array([.2126,.7152,.0722]); less = lambda c, t: (c@LUM)[...,None]+(c-(c@LUM)[...,None])*t # so that it has the color that it should have: more or less of it, and brighter or darker
tone = least_squares(lambda t: shown(less(mid, t[0])*np.exp(t[1]))-rgb(color), np.array([1., 0])).x; cloth = np.maximum(less(cloth, tone[0]), 0)*np.exp(tone[1]); print('color', (shown(less(mid, tone[0])*np.exp(tone[1]))*255).round(), 'of it', tone[0].round(2), 'brighter', np.exp(tone[1]).round(2)); inner = np.exp(least_squares(lambda t: shown(np.exp(t))-rgb(lining), np.log(np.full(3, .05))).x)
top = np.percentile(cloth[~hole], 99.9, axis=0); im = Image.fromarray((np.clip(cloth/top, 0, 1)**.5*255).round().astype('uint8')); im.save(f'{out}/cloth-{what}.webp', quality=78, method=6)

# --- Fewer points, which are enough at the size that it has on the page
from clothes_fewer import fewer
keys_ = [np.load(f'{src}/keys-{one}.npz') for one in falls]; front = z['front']; of_ = {}
for n in range(len(f)):
    for v, q in zip(f[n].tolist(), uv[n]): of_[v, bool(front[n])] = q
left, f, side = fewer(f, front, [hang, *[k['own'][i] for k in keys_ for i in (k['touch'], (int(k['touch'])+len(k['own']))//2, -1)]], MOST); uv = np.array([[of_[v, bool(s)] for v in q] for q, s in zip(f.tolist(), side)])
full = net; now = np.full(N, -1); now[left] = np.arange(len(left)); f = now[f]; N = len(left); net = Net(f, N); hang = hang[left]; hangs = hangs[left]; inside = inside[left]
# --- Its points, each after one that is next to it, so that only how much they differ has to be kept
order, parent, seen = [0], [0], {0}; beside = [[] for _ in range(N)]
for a, b in net.edges.tolist(): beside[a].append(b); beside[b].append(a)
for start in range(N):
    if start and start not in seen: order.append(start); parent.append(len(order)-2); seen.add(start)
    k = len(order)-1 if start else 0
    while k < len(order):
        for b in sorted(beside[order[k]]):
            if b not in seen: seen.add(b); order.append(b); parent.append(k)
        k += 1
order, parent = np.array(order), np.array(parent); place = np.empty(N, int); place[order] = np.arange(N)
corners = {}; tri = np.empty(len(f)*3, int); flat = np.round(uv.reshape(-1,2)*(4095, -4095)+(0, 4095)).astype(int)
for n, (v, q) in enumerate(zip(place[f.ravel()].tolist(), map(tuple, flat.tolist()))): corners.setdefault(v, {}).setdefault(q, []).append(n)
first, more = [], []
for v in range(N): one, *others = sorted(corners[v].items(), key=lambda c: -len(c[1])); first.append((v, *one)); more += [(v, *o) for o in others]
both = first+more; M = len(both)
for n, (_, _, where) in enumerate(both): tri[where] = n
tri = tri.reshape(-1,3); tri = np.array([np.roll(t, -int(np.argmin(t))) for t in tri]); tri = tri[np.lexsort((tri[:,2], tri[:,1], tri[:,0]))]; uvs = np.array([q for _, q, _ in both])
parts = []
def put(a, size=2): # numbers of that many bytes: all their low bytes first, then the high ones
    a = np.asarray(a).astype('<i2' if size == 2 else 'i1').ravel().view('u1').reshape(-1, size); parts.append(a.T.tobytes())
def differ(a): a = np.asarray(a); d = a-a[parent]; d[0] = a[0]; return d
def light(e): return np.clip(np.round(np.sqrt(np.maximum(e, 0)/ref)*LIGHT), 0, 255).astype(int)
put(np.arange(N)-parent); put([v for v, _, _ in more]); d = uvs.copy(); d[1:N] = uvs[1:N]-uvs[parent[1:N]]; put(d); t = tri.copy(); t[:,1:] -= tri[:,:1]; t[1:,0] -= tri[:-1,0]; put(t)
q = np.round(hang[order]/STEP).astype(int); put(differ(q)); put(differ(light(hangs)[order]), 1); put(differ(light(.07*ref+.5*inside)[order]), 1)
heads = []
for one in falls:
    keys, lights = np.load(f'{src}/keys-{one}.npz'), np.load(f'{src}/lit_{one}.npz'); own, l = keys['own'][:, left][:, order], [light(even(full.even(e, .5, 2)[:,0])[left])[order] for e in lights['lit']]; was, lwas = q*STEP, light(hangs)[order]; turns = []
    for p, e in zip(own, l): # first as if it only had turned
        a, b = was-was.mean(0), p-p.mean(0); u, s_, vt = np.linalg.svd(a.T@b); flip = np.diag([1, 1, np.sign(np.linalg.det(u@vt))]); R = (u@flip@vt).round(5); move = (p.mean(0)-was.mean(0)@R).round(5); goes = was@R+move; d = np.round((p-goes)/STEP).astype(int); put(differ(d)); put(differ(e-lwas), 1); was, lwas = goes+d*STEP, e; turns.append([*R.ravel().tolist(), *move.tolist()])
    # the circles that it covers on the floor in the end, seen from right above: from the middle of it as it touched that, to the side and to the front
    x, _, zz = keys['own'][-1][left].T; cell = .005; low = (x.min()-.03, zz.min()-.03); there = np.zeros((int(np.ptp(x)/cell)+14, int(np.ptp(zz)/cell)+14), bool)
    for w in ((1,0,0), (0,1,0), (0,0,1), (.5,.5,0), (0,.5,.5), (.5,0,.5), (.34,.33,.33), (.7,.15,.15), (.15,.7,.15), (.15,.15,.7)): w = np.array(w); there[(((x[f]*w).sum(1)-low[0])/cell).astype(int), (((zz[f]*w).sum(1)-low[1])/cell).astype(int)] = True
    there = nd.binary_fill_holes(nd.binary_closing(there, iterations=3)); rest_ = there.copy(); far_ = nd.distance_transform_edt(there); I, J = np.mgrid[:there.shape[0], :there.shape[1]]; feet = []
    while len(feet) < 9 and rest_.sum() > there.sum()*.05:
        spots = np.argwhere((far_ > 5) & (I % 3 == 0) & (J % 3 == 0)); gains = [(rest_ & ((I-i)**2+(J-j)**2 <= far_[i, j]**2)).sum() for i, j in spots]; i, j = spots[int(np.argmax(gains))]; r = far_[i, j]; rest_ &= (I-i)**2+(J-j)**2 > r*r; feet.append([round(float(v), 3) for v in (i*cell+low[0], j*cell+low[1], r*cell)])
    lean, roll, leans, rolls = keys['how']; heads.append(dict(times=[round(float(t)*SLOWER, 3) for t in keys['times']], touch=int(keys['touch']), low=round(float(keys['low']), 4), turns=turns, turned=[round(float(v), 4) for v in (lean, roll, leans/SLOWER, rolls/SLOWER)], feet=feet)); worst = max(np.abs(d).max(), 0)
# --- And its shape for when it bumps into something in the hand: as it hangs, seen like the floor
up = hang[:,1]*RISES-hang[:,2]*TILT; x = hang[:,0]; long = max(np.ptp(x), np.ptp(up)); k = 200/long; from PIL import ImageDraw; mask = Image.new('L', (int(np.ptp(x)*k)+5, int(np.ptp(up)*k)+5)); pen = ImageDraw.Draw(mask)
at = np.c_[(x-x.min())*k+2, (up.max()-up)*k+2]
for t_ in f: pen.polygon([tuple(p) for p in at[t_]], fill=255)
shape, (mx, my) = rounds(np.array(mask) > 110, 200); some = [0]; d = np.linalg.norm(hang[order]-hang[order][0], axis=1)
while len(some) < 26: n = int(d.argmax()); some.append(n); d = np.minimum(d, np.linalg.norm(hang[order]-hang[order][n], axis=1))
middle = [round(float(x.min()+(mx-2)/k), 4), round(float(up.max()-(my-2)/k), 4)]
head = json.dumps(dict(points=N, corners=M, triangles=len(f), step=STEP, light=LIGHT, long=round(float(long), 4), tone=[round(float(v), 5) for v in top], inside=[round(float(v), 5) for v in inner], middle=middle, some=some, shape=shape, falls=heads), separators=(',', ':')).encode()
raw = struct.pack('<I', len(head))+head+b''.join(parts); packed = gzip.compress(raw, 9, mtime=0); open(f'{out}/cloth-{what}.bin', 'wb').write(packed)
print(what, 'points', N, 'corners', M, 'triangles', len(f), 'KB', len(raw)//1024, '->', len(packed)//1024, 'picture', im.size, os.path.getsize(f'{out}/cloth-{what}.webp')//1024, 'KB', 'feet', [len(h['feet']) for h in heads])
