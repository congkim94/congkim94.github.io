"""What the page has to know of how clothes fell, besides their pictures: where each bit of them is in each of those, so that one can turn into the next, and
what they take of the floor in the end. python clothes_moves.py <what clothes_drop.py kept>.npz <what>_<angle>.npz, next to the pictures. In meters."""
import sys, os, numpy as np
from scipy import ndimage as nd
from clothes import moments
TILT = .55; RISES = (1-TILT**2)**.5 # see floor.js
kept = np.load(sys.argv[1]); f = kept['faces']; all_ = [kept['falls'][k] for k in (*moments(os.path.basename(sys.argv[2]).split('_')[0])[0], -1)]; places, seen = [], []
for at in all_:
    x, y, z = at.T; up, near = z*TILT-y*RISES, z*RISES+y*TILT; places.append(np.c_[x, up]) # where it is in the picture, and how near
    cell = .012; grid = lambda p: tuple(((p-(x.min(), up.min()))/cell).astype(int).T+1); p = np.c_[x, up]; most = np.full((int(np.ptp(x)/cell)+4, int(np.ptp(up)/cell)+4), -9.)
    for q in ((1,0,0), (0,1,0), (0,0,1), (.5,.5,0), (0,.5,.5), (.5,0,.5), (.34,.33,.33)): w = np.array(q); np.maximum.at(most, grid((p[f]*w[:,None]).sum(1)), (near[f]*w).sum(1))
    seen.append(near > most[grid(p)]-.02) # what nothing else is in front of
# The circles that it covers on the floor, as in shapes.py: seen from right above, from the middle of its front
x, _, z = all_[-1].T; cell = .005; low = (x.min()-.03, z.min()-.03); there = np.zeros((int(np.ptp(x)/cell)+14, int(np.ptp(z)/cell)+14), bool)
for q in ((1,0,0), (0,1,0), (0,0,1), (.5,.5,0), (0,.5,.5), (.5,0,.5), (.34,.33,.33), (.7,.15,.15), (.15,.7,.15), (.15,.15,.7)): w = np.array(q); there[(((x[f]*w).sum(1)-low[0])/cell).astype(int), (((z[f]*w).sum(1)-low[1])/cell).astype(int)] = True
there = nd.binary_fill_holes(nd.binary_closing(there, iterations=3)); left = there.copy(); far = nd.distance_transform_edt(there); I, J = np.mgrid[:there.shape[0], :there.shape[1]]; feet = []
while len(feet) < 9 and left.sum() > there.sum()*.05:
    spots = np.argwhere((far > 5) & (I % 3 == 0) & (J % 3 == 0)); gains = [(left & ((I-i)**2+(J-j)**2 <= far[i, j]**2)).sum() for i, j in spots]; i, j = spots[int(np.argmax(gains))]; r = far[i, j]; left &= (I-i)**2+(J-j)**2 > r*r; feet.append([i*cell+low[0]-(x.min()+x.max())/2, z.max()-(j*cell+low[1]), r*cell])
np.savez(sys.argv[2], places=np.array(places), seen=np.array(seen), feet=np.array(feet))
print("FEET", len(feet), "cover", round(1-left.sum()/there.sum(), 2), "size", np.ptp(x).round(2), np.ptp(z).round(2), "seen", [round(float(s.mean()), 2) for s in seen])
