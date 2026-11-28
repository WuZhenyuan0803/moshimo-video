#!/usr/bin/env python3
"""確認用：複数の静止画を1枚に並べる  python3 scripts/sheet.py out/sheet.jpg a.jpg b.jpg ..."""
import sys
from PIL import Image
out, fs = sys.argv[1], sys.argv[2:]
W, H, N = 432, 768, 5
im = Image.new('RGB', (W * min(len(fs), N), H * ((len(fs) + N - 1) // N)))
for i, f in enumerate(fs):
    im.paste(Image.open(f).resize((W, H)), ((i % N) * W, (i // N) * H))
im.save(out, quality=85)
