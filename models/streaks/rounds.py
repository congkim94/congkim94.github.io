"""The circles that something is made of when it bumps into something else."""
import numpy as np
from scipy import ndimage as nd
def rounds(full, size, most=21):
    """full: where it is, in a picture of which the longer side has so many px. Gives what shapes.js has of it, and its middle, px"""
    full = np.pad(nd.binary_fill_holes(full), 2); ys, xs = np.nonzero(full); mx, my = xs.mean(), ys.mean(); turn = float(((xs-mx)**2+(ys-my)**2).mean())/size**2
    far = nd.distance_transform_edt(full); rim = full & ~nd.binary_erosion(full, iterations=2); left = full.copy(); circles = []; Y, X = np.mgrid[:full.shape[0], :full.shape[1]]
    for _ in range(most):
        best = None
        for y, x in zip(*np.nonzero(far > 2.6)):
            if (y+x) % 2 or (y % 2): continue
            r = far[y, x]; y0, y1, x0, x1 = int(max(y-r, 0)), int(y+r+2), int(max(x-r, 0)), int(x+r+2); inside = (X[y0:y1, x0:x1]-x)**2+(Y[y0:y1, x0:x1]-y)**2 <= r*r
            gain = (left[y0:y1, x0:x1] & inside).sum()/(24 if len(circles) < 5 else 90)+(left & rim)[y0:y1, x0:x1][inside].sum()
            if best is None or gain > best[0]: best = (gain, x, y, r, (slice(y0, y1), slice(x0, x1)), inside)
        if best is None or best[0] < 6: break
        _, x, y, r, where, inside = best; left[where] &= ~inside; circles.append([round(float(x-mx)/size, 3), round(float(y-my)/size, 3), round(float(r)/size, 3)])
    w, h = np.ptp(xs)+1, np.ptp(ys)+1
    return dict(box=[round(float(w)/size, 3), round(float(h)/size, 3)], middle=[round(float(mx-xs.min())/size, 3), round(float(my-ys.min())/size, 3)], body=round(float(full.sum())/size**2, 3), turn=round(turn, 4), circles=circles), (mx-2, my-2)
