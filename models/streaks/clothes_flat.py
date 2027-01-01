"""Clothes as they lie when somebody laid them down: ironed, with the front on the back, and then with their sleeves or legs a little this way or that. Nothing of it is stretched. In meters, as they are in
clothes.py: x to the side, y up along them, and z to the front."""
import numpy as np
from scipy.optimize import minimize
from clothes import CLOTHES
from clothes_fine import edges_of, ways
from clothes_limbs import isLimb
from clothes_net import Net
soft = lambda k: (lambda k: k*k*(3-2*k))(np.clip(k, 0, 1))

def settled(faces, long, at, side, front, steps, near=None):
    """Moves the points of a net until its sides are as long as they should be, and its front and its back are as far to the front as that. side: 1 on its front, -1 on its back, and 0 between them. steps: how much that counts, and how smooth all of it is
    seen from in front, one after the other. near: where the points would rather be, and how much"""
    sides, many = edges_of(faces); over = {}
    for t in faces.tolist():
        for k in range(3): over.setdefault(tuple(sorted((t[k], t[(k+1)%3]))), []).append(t[(k+2)%3])
    folds = np.array([(*side, *o) for side, o in over.items() if len(o) == 2])
    def cost(x, press, smooth):
        p = x.reshape(-1, 3); d = p[sides[:,0]]-p[sides[:,1]]; far = np.linalg.norm(d, axis=1)+1e-12; off = far-long; all_ = (off*off).sum(); pull = np.zeros_like(p); one = (2*off/far)[:,None]*d; np.add.at(pull, sides[:,0], one); np.add.at(pull, sides[:,1], -one)
        z = p[:,2]-front; all_ += press*(z*z).sum(); pull[:,2] += 2*press*z
        q = p[folds[:,0]]+p[folds[:,1]]-p[folds[:,2]]-p[folds[:,3]]; q[:,2] = 0; all_ += smooth*(q*q).sum()
        for k, sign in enumerate((1, 1, -1, -1)): np.add.at(pull, folds[:,k], 2*smooth*sign*q)
        if near is not None: d = (p-near[0])*(1, 1, 0); all_ += near[1]*(d*d).sum(); pull += 2*near[1]*d
        return all_, pull.ravel()
    for press, smooth in steps: at = minimize(cost, at.ravel(), args=(press, smooth), jac=True, method='L-BFGS-B', options=dict(maxiter=400, maxcor=20)).x.reshape(-1, 3)
    net = Net(faces, len(at)); at = net.calm(at, 3, 4) # its sides are even lines
    face = side[faces].mean(1); face = np.where(np.abs(face) > .5, np.sign(face), 0)
    for _ in range(200): # and what is turned over in a corner, as under an arm, is pulled out
        t = at[faces]; n = np.cross(t[:,1]-t[:,0], t[:,2]-t[:,0])[:,2]; over = face*n < np.median(np.abs(n))*.04
        if not (over & (face != 0)).any(): break
        on = np.zeros(len(at), bool); on[faces[over & (face != 0)]] = True; at = np.where(on[:,None], net.even(at, .6), at)
    return at

def ironed(what, faces, rest, apart):
    """with its sleeves or legs as far from the rest as in apart"""
    its = CLOTHES[what]['solid']; sides, _ = edges_of(faces); long = np.linalg.norm(rest[sides[:,0]]-rest[sides[:,1]], axis=1); side = np.clip(Net(faces, len(rest)).even(ways(apart, faces)[:,2]*1.5, .5, 3)[:,0], -1, 1); front = side*np.interp(rest[:,1], *np.transpose(its['loft']))
    for s in (1, -1): on, along = isLimb(what, rest, s); front += its['lower']*soft((along-.03)/.14)*on # its sleeves are a little under the rest, as what is at the same height would go through each other
    return settled(faces, long, apart, side, front, ((.001, .02), (.01, .02), (.1, .01), (1, .005))), (long, side, front)

def laid(what, faces, rest, flat, its, how):
    """how: for the left and the right sleeve or leg how far it is turned to the side, and bent, degrees. And how far all of it is bent"""
    long, side, front = its; at = flat.copy(); limb = CLOTHES[what]['limb']; whole = sum(np.linalg.norm(np.subtract(q, p)) for (p, _), (q, _) in zip(limb, limb[1:])); turns, bends, bow = (how[0], how[2]), (how[1], how[3]), how[4]
    def turn(at, pivot, angle): c, s = np.cos(angle), np.sin(angle); d = at-pivot; return np.c_[pivot[0]+d[:,0]*c-d[:,1]*s, pivot[1]+d[:,0]*s+d[:,1]*c, at[:,2]]
    for s, first, second in ((1, turns[0], bends[0]), (-1, turns[1], bends[1])):
        on, down = isLimb(what, rest, s)
        for place, angle, wide in ((.07, first, .14), (whole*.5, second, .16)):
            there = on & (np.abs(down-place) < .03); at = turn(at, at[there].mean(0), np.radians(angle)*s*soft((down-place)/wide+.5)*on)
    middle = (at.min(0)+at.max(0))/2; at = turn(at, middle, np.radians(bow)*(at[:,1]-middle[1])/np.ptp(at[:,1]))
    return settled(faces, long, at, side, front, ((.3, .004),), (at, .002))

def down(at):
    """the same on the floor: x to the side, y up, and z to the front, where its lower end is"""
    p = np.c_[at[:,0], at[:,2]-at[:,2].min(), -at[:,1]]; return p-np.array([(p[:,0].min()+p[:,0].max())/2, 0, (p[:,2].min()+p[:,2].max())/2])
