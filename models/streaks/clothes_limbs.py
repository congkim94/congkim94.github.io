"""Where the sleeves and the legs of clothes are, and how they are turned out of the way."""
import numpy as np
from clothes import CLOTHES
AWAY = dict(blazer=24, bomber=20, shirt=24, pants=9) # degrees that a sleeve or a leg is held away from the rest, so that nothing is in the way of anything

def onLimb(what, v, s):
    """how far a place is from a sleeve or a leg, and how far along that it is"""
    limb = [(np.array(p), r) for p, r in CLOTHES[what]['limb']]; best, down, passed = np.full(len(v), 9.), np.zeros(len(v)), 0
    for (p, r), (q, t) in zip(limb, limb[1:]):
        p, q = p*(s,1,1), q*(s,1,1); w = q-p; far = np.linalg.norm(w); w = w/far; k = (v-p)@w; c = np.clip(k, 0, far); dist = np.linalg.norm(v-p-c[:,None]*w, axis=1)-(r+(t-r)*c/far); on = dist < best; best = np.where(on, dist, best); down = np.where(on, passed+(k if passed == 0 else c), down); passed += far
    return best, down
def isLimb(what, rest, s):
    """which points are on it, and how far along"""
    it = CLOTHES[what]; B = np.array(it['body']); far, down = onLimb(what, rest, s); x, y, z = rest.T; a, b = np.interp(y, B[:,0], B[:,1]), np.interp(y, B[:,0], B[:,2]); k = it.get('square', 2); body = ((np.abs(x/a)**k+np.abs(z/b)**k)**(1/k)-1)*np.minimum(a, b); return (far < np.abs(body)+.004) & (x*s > 0), down
def spread(what, rest, at, away=None):
    """away: so many degrees instead"""
    at = at.copy(); limb = CLOTHES[what]['limb']
    for s in (1, -1):
        on, down = isLimb(what, rest, s); much = np.clip((down+.01)/.11, 0, 1); much = much*much*(3-2*much)*on
        if what == 'pants': much = np.clip((limb[0][0][1]-rest[:,1])/.25+.15, 0, 1)*(rest[:,0]*s > 0)
        pivot = np.array(limb[0][0])*(s,1,1); turn = np.radians(away or AWAY[what])*s*much; d = at-pivot; c, q = np.cos(turn), np.sin(turn); at = np.c_[d[:,0]*c-d[:,1]*q, d[:,0]*q+d[:,1]*c, d[:,2]]+pivot
    return at
