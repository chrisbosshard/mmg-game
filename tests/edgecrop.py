# edgecrop.py out.png shot.png : the round-9 edge comparison: the user's "before" crop, a crop of the new drawing
# around a drop (middle of the frame, where the drop is when the shot is taken), and the user's "wanted" reference
import sys, os
from PIL import Image
out, shot = sys.argv[1:3]
ref = os.environ.get('EDGE_REF', '/tmp/claude-0/-home-user/74b50361-9b7f-58fe-bd33-ddcdee6a23d9/scratchpad/edge_ref')
B = Image.open(os.path.join(ref, 'current-edges.png')).convert('RGB'); Wn = Image.open(os.path.join(ref, 'wanted-perspective.png')).convert('RGB')
S = Image.open(shot).convert('RGB'); w, h = S.size
A = S.crop((int(w * 0.22), int(h * 0.3), int(w * 0.72), int(h * 0.95))) if w > h else S.crop((0, int(h * 0.3), w, int(h * 0.8)))
H = 420; ims = [im.resize((int(im.width * H / im.height), H)) for im in (B, A, Wn)]
M = Image.new('RGB', (sum(im.width for im in ims) + 24, H), (255, 255, 255)); x = 0
for im in ims: M.paste(im, (x, 0)); x += im.width + 12
M.save(out)
