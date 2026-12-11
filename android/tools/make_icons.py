#!/usr/bin/env python3
"""speed-test.ico (فایل خود کاربر) -> mipmap-*/ic_launcher.png"""
import os, sys
from PIL import Image
ico = sys.argv[1]; res = sys.argv[2]
im = Image.open(ico); im.size = (256, 256); big = im.convert('RGBA').copy()
for d, px in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
    os.makedirs(f'{res}/mipmap-{d}', exist_ok=True)
    big.resize((px, px), Image.LANCZOS).save(f'{res}/mipmap-{d}/ic_launcher.png')
print('icons ok')
