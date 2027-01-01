"""quick look: python view.py file.exr [more] out.png  (linear EXR to a picture on white)"""
import sys
import numpy as np
import kit as K
from PIL import Image
ims = []
for f in sys.argv[1:-1]:
    a = K.load(f); c = K.cut_out(a); ims.append(K.over(np.full(a.shape[:2] + (3,), .992), c))
w = max(i.shape[1] for i in ims); ims = [np.pad(i, ((0, 0), (0, w - i.shape[1]), (0, 0)), constant_values=1) for i in ims]
Image.fromarray((np.clip(np.vstack(ims), 0, 1) * 255 + .5).astype(np.uint8)).save(sys.argv[-1])
