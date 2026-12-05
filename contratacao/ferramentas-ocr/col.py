import sys, numpy as np
from PIL import Image
img = Image.open(sys.argv[1]).convert('L'); a = np.array(img) < 128
h, w = a.shape
body = a[int(h*float(sys.argv[3]) if len(sys.argv)>3 else h*0.07):int(h*0.97)]
proj = body.sum(axis=0)
lo, hi = int(w*0.40), int(w*0.60)
seg = proj[lo:hi]
m = seg.min()
idx = np.where(seg <= m + 2)[0]
# maior corrida contígua de colunas vazias
runs, start = [], idx[0]
for i in range(1, len(idx)):
    if idx[i] != idx[i-1] + 1: runs.append((start, idx[i-1])); start = idx[i]
runs.append((start, idx[-1]))
s, e = max(runs, key=lambda r: r[1]-r[0])
cut = lo + (s+e)//2
ok = (e - s) >= 8 and m <= body.shape[0]*0.01
print(cut if ok else -1, e-s, m)
if ok:
    img.crop((0, 0, cut, h)).save(sys.argv[2] + '-L.png')
    img.crop((cut, 0, w, h)).save(sys.argv[2] + '-R.png')
