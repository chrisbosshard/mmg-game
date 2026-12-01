# sidebyside.py out.png reference.jpg shot.png : the reference and a game screenshot side by side, same height
import sys
from PIL import Image
out, a, b = sys.argv[1:4]
A = Image.open(a).convert('RGB'); B = Image.open(b).convert('RGB'); h = 540
A = A.resize((int(A.width * h / A.height), h)); B = B.resize((int(B.width * h / B.height), h))
M = Image.new('RGB', (A.width + B.width + 12, h), (255, 255, 255)); M.paste(A, (0, 0)); M.paste(B, (A.width + 12, 0)); M.save(out)
