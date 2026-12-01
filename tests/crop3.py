# crop3.py out.png shot.png '{"x":..,"y":..,"drop":..,"dpr":..}' : a 3x crop around a drop's lip (CSS px coordinates); with "x1", around a hole's two lips
import sys, json
from PIL import Image
out, shot, info = sys.argv[1], sys.argv[2], json.loads(sys.argv[3] or 'null')
S = Image.open(shot).convert('RGB'); k = S.width / max(1, S.width)  # screenshots are CSS px at deviceScaleFactor 1
if not info: S.save(out); sys.exit(0)
w, h = 220, 160; x, y = int(info['x']), int(info['y'] + min(info.get('drop', 0), 200) * 0.35)
box = (max(0, x - w // 2), max(0, y - h // 2), min(S.width, x + w // 2), min(S.height, y + h // 2))
if 'x1' in info:  # a hole: both lips, from 50 px left of the take-off lip to 50 px right of the landing lip
    x1 = int(info['x1']); box = (max(0, x - 50), max(0, y - 70), min(S.width, x1 + 50), min(S.height, y + 150))
C = S.crop(box); C = C.resize((C.width * 3, C.height * 3), Image.NEAREST); C.save(out)
