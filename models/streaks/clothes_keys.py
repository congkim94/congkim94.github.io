"""The moments of a fall that the page gets, 11 at most. OUT=<folder> python clothes_keys.py <what> <which>. From fall-<which>.npz to keys-<which>.npz"""
import sys, os, numpy as np
from clothes import CLOTHES
from clothes_net import *
what, which = sys.argv[1:3]; OUT = os.environ['OUT']
z = np.load(f'{OUT}/fall-{which}.npz'); f = z['faces']; net = Net(f, len(z['rest'])); falls = np.array([net.calm(p, CLOTHES[what]['looks']['rim']) for p in z['falls']]); hit = int(z['touch']); falls[...,1] = np.maximum(falls[...,1], .001)
mid = falls[:hit+1].mean(1); own = falls.copy()
own[:hit+1] -= mid[:,None]; own[hit+1:] -= mid[hit]; times = (np.arange(len(falls))-hit)/60
keys = chosen(times, own, hit, 11, .004); off = [np.sqrt(((between(times[keys], own[keys], t, keys.index(hit))-p)**2).sum(1)) for t, p in zip(times, own)]
np.savez(f'{OUT}/keys-{which}.npz', rest=z['rest'], faces=f, falls=falls[keys], own=own[keys], times=times[keys], touch=keys.index(hit), low=mid[hit][1], how=z['how']); print('KEYS', len(keys), times[keys].round(2).tolist(), 'off by mm', round(float(np.mean(off))*1000, 1), 'at most', round(float(max(o.mean() for o in off))*1000, 1), 'low', mid[hit][1].round(3))
