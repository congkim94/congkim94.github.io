"""The files that computers get of a model: what it is, as text, and then long rows of numbers, which solid/models.js in home-streaks reads."""
import gzip, json, os, struct
import numpy as np
def split(numbers):
    """as what is different from the one before, and all the low bytes first: so they take less room"""
    moved = np.diff(numbers, axis=0, prepend=numbers[:1]*0).T.ravel().astype('<i8') & 65535; return (moved & 255).astype('u1').tobytes()+(moved >> 8).astype('u1').tobytes()
def pack(path, head, *rows):
    text = json.dumps(head, separators=(',', ':')).encode(); text += b' '*(-len(text)%4)
    with open(path, 'wb') as file: file.write(gzip.compress(struct.pack('<I', len(text))+text+b''.join(split(np.asarray(one).astype('i8')) for one in rows), 9, mtime=0))
    return os.path.getsize(path)
