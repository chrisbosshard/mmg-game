# cropsbs.py out.png reference.jpg shot.png : the town band of the reference (around its waterline) and of a game
# screenshot (around the backdrop horizon, 0.6 of the height in landscape, 0.5 in portrait) side by side, same height
import sys
from PIL import Image
out, a, b = sys.argv[1:4]
A = Image.open(a).convert('RGB'); B = Image.open(b).convert('RGB')
def band(im, cy, fh=0.26, fw=0.62):
    h = int(im.height * fh); w = min(im.width, int(im.width * fw)); y0 = max(0, int(im.height * cy) - h // 2); x0 = (im.width - w) // 2
    return im.crop((x0, y0, x0 + w, y0 + h))
A = band(A, 0.56); B = band(B, 0.6 if B.width > B.height else 0.5, 0.26 if B.width > B.height else 0.16, 0.62 if B.width > B.height else 1.0)
h = 420; A = A.resize((int(A.width * h / A.height), h)); B = B.resize((int(B.width * h / B.height), h))
M = Image.new('RGB', (A.width + B.width + 12, h), (255, 255, 255)); M.paste(A, (0, 0)); M.paste(B, (A.width + 12, 0)); M.save(out)
