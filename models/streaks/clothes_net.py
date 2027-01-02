"""What the steps between the simulation and the page share: the net of a piece of clothing, made even, and the moments of its fall that the page gets."""
import numpy as np
RISES, TILT = (1-.55**2)**.5, .55 # how the floor of the page is seen, see floor.js
SLOWER = (9.81/(1900/(320*RISES)))**.5 # as all falls slower on the page: 1900 px/s², and there are 320 px to a meter

class Net:
    def __init__(s, faces, points):
        e = np.sort(np.r_[faces[:,[0,1]], faces[:,[1,2]], faces[:,[2,0]]], 1); s.edges, many = np.unique(e, axis=0, return_counts=True); s.points = points; s.faces = faces
        rim = s.edges[many == 1]; s.ends = s.sums(rim); s.all = s.sums(s.edges); s.isRim = s.ends[1][:,0] == 2
    def sums(s, e): return e, np.bincount(e.ravel(), minlength=s.points)[:,None].astype(float)
    def mean(s, a, of):
        e, many = of; r = np.zeros(a.shape); np.add.at(r, e[:,0], a[e[:,1]]); np.add.at(r, e[:,1], a[e[:,0]]); return r/np.maximum(many, 1)
    def even(s, a, much, times=1):
        """each point goes towards the middle of those around it, and the ones on an edge go along that"""
        a = np.asarray(a, float); a = a if a.ndim == 2 else a[:,None]
        for _ in range(times): a = np.where(s.isRim[:,None], a+(s.mean(a, s.ends)-a)*much, a+(s.mean(a, s.all)-a)*much)
        return a
    def calm(s, p, rim=3, all_=2):
        """without what is smaller than a fold, and as large as before"""
        for _ in range(all_): p = s.even(s.even(p, .5), -.52)
        for _ in range(rim): on = s.isRim[:,None]; q = np.where(on, p+(s.mean(p, s.ends)-p)*.5, p); p = np.where(on, q-(s.mean(q, s.ends)-q)*.5, q)
        return p

def shown(c): # as Blender shows it: AgX, punchy. The same is in stage.js
    c = c@np.array([[.842479,.042328,.042376],[.078434,.878469,.078434],[.079224,.079166,.879143]]); c = np.clip((np.log2(np.maximum(c, 1e-6))+12.47393)/16.5, 0, 1); s, q = c*c, c**4
    c = np.maximum(15.5*q*s-40.14*q*c+31.96*q-6.868*s*c+.4298*s+.1191*c-.00232, 0)**1.35; l = (c@(.2126,.7152,.0722))[...,None]; return np.clip((l+1.4*(c-l))@np.array([[1.196879,-.052897,-.052972],[-.098021,1.151903,-.098043],[-.09903,-.098961,1.151074]]), 0, 1)
def linear(color):
    """how much light there is where it is shown in this color, 0 to 255"""
    from scipy.optimize import least_squares
    return np.exp(least_squares(lambda t: shown(np.exp(t))-np.array(color)/255, np.log(np.full(3, .05))).x)

def between(times, keys, t, touch):
    """as the page does it: a smooth way through the moments. When it touches the floor it changes its way at once"""
    k = int(np.clip(np.searchsorted(times, t, 'right')-1, 0, len(times)-2)); h = times[k+1]-times[k]; u = np.clip((t-times[k])/h, 0, 1); a, b = keys[k], keys[k+1]; on = (b-a)/h
    def way(i, side): # how fast it goes there
        if i == 0 or i == len(times)-1: return on*0 if i else on
        if i == touch: return on
        p, q = times[i]-times[i-1], times[i+1]-times[i]; return ((keys[i]-keys[i-1])/p*q+(keys[i+1]-keys[i])/q*p)/(p+q)
    va, vb = way(k, 1), way(k+1, -1); return a*(1+2*u)*(1-u)**2+b*u*u*(3-2*u)+h*(va*u*(1-u)**2-vb*u*u*(1-u))
def chosen(times, all_, touch, most, good):
    """which of its moments are enough"""
    keys = sorted({0, touch, len(all_)-1})
    while len(keys) < most:
        t = times[keys]; off = np.array([np.sqrt(((between(t, all_[keys], x, keys.index(touch))-p)**2).sum(1).mean()) for x, p in zip(times, all_)]); off[keys] = 0
        if off.max() < good: break
        keys = sorted([*keys, int(off.argmax())])
    return keys
