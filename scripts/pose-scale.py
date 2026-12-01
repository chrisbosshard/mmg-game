# Pose scale (dev tool; needs numpy and Pillow): the extra rider poses (grind, grab, crash, crash-body, crash-board) were
# drawn at a smaller scale than the first three. This measures, per rider, how large the head is in each pose compared
# with the neutral pose (the neutral head, matched at many sizes and a few angles), takes the median of the three new
# poses and writes its inverse as `scale` into art/riders/manifest.json; the game draws those poses that much larger.
# The first three poses are the control: they must measure about 1.0 (printed).
# usage: python3 -I scripts/pose-scale.py [rider id ...]     (run it after scripts/make-sprites.js made new sprites)
import sys, os, json, math
import numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = os.path.join(ROOT, 'art', 'riders'); only = sys.argv[1:]
POSES = ['jump', 'race', 'grind', 'grab', 'crash', 'crash-body']
N = 256
def load(path):
    im = Image.open(path).convert('RGBA').resize((N, N), Image.LANCZOS); a = np.asarray(im).astype(np.float32) / 255
    g = (a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11) * a[..., 3] + 0.5 * (1 - a[..., 3]); return g, a[..., 3]
def head_box(alpha):
    ys, xs = np.where(alpha > 0.3); y0 = ys.min(); h = ys.max() - y0; side = int(0.30 * h)
    top = alpha[y0:y0 + max(2, int(0.1 * h))]; cx = int(np.average(np.arange(N), weights=top.sum(0) + 1e-6))
    x0 = max(0, min(N - side, cx - side // 2)); return x0, y0, side
def ncc(img, tpl):
    th, tw = tpl.shape; t = tpl - tpl.mean(); tn = math.sqrt((t * t).sum()) + 1e-6
    F = np.fft.rfft2(img, (N * 2, N * 2)); T = np.fft.rfft2(t[::-1, ::-1], (N * 2, N * 2)); cc = np.fft.irfft2(F * T, (N * 2, N * 2))[th - 1:N, tw - 1:N]
    ii = np.pad(img, ((1, 0), (1, 0))).cumsum(0).cumsum(1); i2 = np.pad(img * img, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    def box(I): return I[th:, tw:] - I[:-th, tw:] - I[th:, :-tw] + I[:-th, :-tw]
    s = box(ii); s2 = box(i2); var = np.maximum(s2 - s * s / (th * tw), 1e-6)
    r = cc / (np.sqrt(var) * tn); r[var < (0.08 ** 2) * th * tw] = -1; return r  # flat background: no match
out = {}
for r in sorted(os.listdir(D)):
    if not os.path.isdir(os.path.join(D, r)) or (only and r not in only): continue
    g0, a0 = load(os.path.join(D, r, 'neutral.webp')); x0, y0, side = head_box(a0); tpl0 = Image.fromarray((g0[y0:y0 + side, x0:x0 + side] * 255).astype(np.uint8))
    res = {}
    for p in POSES:
        f = os.path.join(D, r, p + '.webp')
        if not os.path.isfile(f): continue
        g, a = load(f); best = (-1, 1, 0)
        for sc in np.arange(0.56, 1.161, 0.03):
            for rot in (-24, -12, 0, 12, 24):
                sd = max(8, int(round(side * sc))); t = tpl0.rotate(rot, resample=Image.BILINEAR, fillcolor=128).resize((sd, sd), Image.LANCZOS)
                m = float(ncc(g, np.asarray(t).astype(np.float32) / 255).max())
                if m > best[0]: best = (m, float(sc), rot)
        res[p] = (round(best[1], 2), round(best[0], 2), best[2])
    out[r] = res; print(r.ljust(20), ' '.join(f"{p}:{v[0]:.2f}({v[1]:.2f},{v[2]:+d})" for p, v in res.items()), flush=True)
NEW = ['grind', 'grab', 'crash']; MF = os.path.join(D, 'manifest.json'); man = json.load(open(MF))
for r, res in out.items():
    vals = sorted(res[p][0] for p in NEW if p in res)
    if not vals or r not in man['riders']: continue
    sc = round(min(1.5, max(1.0, 1 / vals[len(vals) // 2])), 2)
    for p in NEW + ['crash-body', 'crash-board']:
        if p in man['riders'][r]: man['riders'][r][p]['scale'] = sc
    print(r.ljust(20), 'new poses drawn', vals[len(vals) // 2], 'of the neutral size -> scale', sc)
json.dump(man, open(MF, 'w'), indent=1)
